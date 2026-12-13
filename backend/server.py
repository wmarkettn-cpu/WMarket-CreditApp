from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import asyncio
import os
import logging
import re
import unicodedata
from contextlib import suppress
from datetime import datetime, timezone, timedelta, date as date_cls
from typing import Annotated, Optional, List

import bcrypt
import jwt
from bson import ObjectId
from io import BytesIO

from fastapi import FastAPI, APIRouter, Depends, HTTPException, Request, Query
from fastapi.responses import Response
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, BeforeValidator, ConfigDict, Field, field_validator
from pymongo import ASCENDING, DESCENDING, IndexModel
from starlette.middleware.cors import CORSMiddleware

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

JWT_ALGORITHM = "HS256"
OWNER_ID = "owner"
MAX_ATTEMPTS = 5
LOCK_MINUTES = 5

INDEXES: dict[str, list[IndexModel]] = {
    "clients": [IndexModel([("name", ASCENDING)], name="name")],
    "credits": [
        IndexModel([("client_id", ASCENDING), ("date", ASCENDING), ("created_at", ASCENDING)], name="client_date"),
    ],
    "advances": [
        IndexModel([("credit_id", ASCENDING)], name="credit_id"),
        IndexModel([("client_id", ASCENDING)], name="client_id"),
    ],
    "events": [
        IndexModel([("created_at", DESCENDING)], name="created_desc"),
        IndexModel([("client_id", ASCENDING), ("created_at", DESCENDING)], name="client_created"),
    ],
}


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:
                logging.getLogger(__name__).error("ensure_indexes(%s.%s): %s", collection, model.document["name"], exc)


# ---------------------------------------------------------------- helpers
def to_m(amount: float) -> int:
    """DT -> millimes (int)."""
    return int(round(float(amount) * 1000))


def to_dt(m: int) -> float:
    return round(m / 1000, 3)


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def today() -> str:
    return date_cls.today().isoformat()


def oid(value: str) -> ObjectId:
    if not ObjectId.is_valid(value):
        raise HTTPException(status_code=404, detail="Introuvable")
    return ObjectId(value)


def fmt_dt(m: int) -> str:
    v = to_dt(m)
    s = f"{v:,.3f}".rstrip("0").rstrip(".")
    ip, _, dp = s.partition(".")
    ip = ip.replace(",", " ")
    return f"{ip},{dp} DT" if dp else f"{ip} DT"


PyObjectId = Annotated[str, BeforeValidator(lambda v: str(v) if isinstance(v, ObjectId) else v)]


class BaseDocument(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="ignore")
    id: Optional[PyObjectId] = Field(default=None, alias="_id")

    @classmethod
    def from_mongo(cls, doc: dict):
        return cls.model_validate(doc)

    def to_mongo(self) -> dict:
        data = self.model_dump(by_alias=True, exclude={"id"})
        if self.id:
            data["_id"] = ObjectId(self.id)
        return data


class Client(BaseDocument):
    name: str
    phone: str = ""
    note: str = ""
    last_reminder_at: Optional[str] = None
    created_at: str = Field(default_factory=now_iso)


class Credit(BaseDocument):
    client_id: str
    article: str
    price_m: int
    date: str
    created_at: str = Field(default_factory=now_iso)


class Advance(BaseDocument):
    credit_id: str
    client_id: str
    amount_m: int
    date: str
    note: str = ""
    global_payment: bool = False
    created_at: str = Field(default_factory=now_iso)


class Event(BaseDocument):
    client_id: str
    client_name: str
    type: str  # client_created, client_edited, client_deleted, credit_added, credit_edited, credit_deleted, advance_added, advance_deleted
    article: str = ""
    credit_id: str = ""
    amount_m: int = 0
    details: str = ""
    date: str = Field(default_factory=today)
    created_at: str = Field(default_factory=now_iso)


def event_out(e: Event) -> dict:
    return {
        "id": e.id, "client_id": e.client_id, "client_name": e.client_name, "type": e.type,
        "article": e.article, "credit_id": e.credit_id, "amount": to_dt(e.amount_m),
        "details": e.details, "date": e.date, "created_at": e.created_at,
    }


async def log_event(**kwargs) -> None:
    await db.events.insert_one(Event(**kwargs).to_mongo())


# ---------------------------------------------------------------- input schemas
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def _check_date(v: Optional[str]) -> Optional[str]:
    if v is None or v == "":
        return None
    if not DATE_RE.match(v):
        raise ValueError("Date invalide (AAAA-MM-JJ)")
    date_cls.fromisoformat(v)
    return v


class PinIn(BaseModel):
    pin: str

    @field_validator("pin")
    @classmethod
    def valid_pin(cls, v):
        if not re.fullmatch(r"\d{4}", v):
            raise ValueError("Le PIN doit contenir 4 chiffres")
        return v


class ClientIn(BaseModel):
    name: str
    phone: str = ""
    note: str = ""

    @field_validator("name")
    @classmethod
    def name_required(cls, v):
        v = v.strip()
        if not v:
            raise ValueError("Le nom est obligatoire")
        return v


class CreditIn(BaseModel):
    article: str
    price: float = Field(gt=0)
    date: Optional[str] = None
    initial_advance: float = Field(default=0, ge=0)

    _d = field_validator("date")(classmethod(lambda cls, v: _check_date(v)))

    @field_validator("article")
    @classmethod
    def article_required(cls, v):
        v = v.strip()
        if not v:
            raise ValueError("L'article est obligatoire")
        return v


class CreditUpdate(BaseModel):
    article: str
    price: float = Field(gt=0)
    date: Optional[str] = None

    _d = field_validator("date")(classmethod(lambda cls, v: _check_date(v)))

    @field_validator("article")
    @classmethod
    def article_required(cls, v):
        v = v.strip()
        if not v:
            raise ValueError("L'article est obligatoire")
        return v


class AdvanceIn(BaseModel):
    amount: float = Field(gt=0)
    date: Optional[str] = None
    note: str = ""

    _d = field_validator("date")(classmethod(lambda cls, v: _check_date(v)))


class ShopSettingsIn(BaseModel):
    shop_name: str
    d17_number: str = ""

    @field_validator("shop_name")
    @classmethod
    def shop_required(cls, v):
        v = v.strip()
        if not v:
            raise ValueError("Le nom de la boutique est obligatoire")
        return v

    @field_validator("d17_number")
    @classmethod
    def d17_digits(cls, v):
        v = re.sub(r"\s", "", v)
        if v and not re.fullmatch(r"\d{8}", v):
            raise ValueError("Le numéro D17 doit contenir 8 chiffres")
        return v


SHOP_ID = "shop"
DEFAULT_SHOP = {"shop_name": "WMarket", "d17_number": "29845999"}


# ---------------------------------------------------------------- auth
def get_jwt_secret() -> str:
    return os.environ["JWT_SECRET"]


def create_token() -> str:
    payload = {"sub": OWNER_ID, "exp": datetime.now(timezone.utc) + timedelta(days=30), "type": "access"}
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)


async def require_owner(request: Request) -> None:
    header = request.headers.get("Authorization", "")
    if not header.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Non authentifié")
    try:
        payload = jwt.decode(header[7:], get_jwt_secret(), algorithms=[JWT_ALGORITHM])
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Session expirée")
    if payload.get("sub") != OWNER_ID or payload.get("type") != "access":
        raise HTTPException(status_code=401, detail="Jeton invalide")


app = FastAPI()
api = APIRouter(prefix="/api")
auth = Depends(require_owner)


@api.get("/")
async def root():
    return {"message": "WMarket Crédits API"}


@api.get("/auth/status")
async def auth_status():
    owner = await db.settings.find_one({"_id": OWNER_ID})
    return {"pin_set": bool(owner and owner.get("pin_hash"))}


@api.post("/auth/setup")
async def auth_setup(body: PinIn):
    owner = await db.settings.find_one({"_id": OWNER_ID})
    if owner and owner.get("pin_hash"):
        raise HTTPException(status_code=409, detail="Le PIN est déjà configuré")
    pin_hash = bcrypt.hashpw(body.pin.encode(), bcrypt.gensalt()).decode()
    await db.settings.update_one(
        {"_id": OWNER_ID},
        {"$set": {"pin_hash": pin_hash, "failed": 0, "locked_until": None, "created_at": now_iso()}},
        upsert=True,
    )
    return {"token": create_token()}


@api.post("/auth/login")
async def auth_login(body: PinIn):
    owner = await db.settings.find_one({"_id": OWNER_ID})
    if not owner or not owner.get("pin_hash"):
        raise HTTPException(status_code=400, detail="Aucun PIN configuré")
    locked_until = owner.get("locked_until")
    if locked_until and datetime.fromisoformat(locked_until) > datetime.now(timezone.utc):
        raise HTTPException(status_code=429, detail="Trop de tentatives. Réessayez dans quelques minutes.")
    if not bcrypt.checkpw(body.pin.encode(), owner["pin_hash"].encode()):
        failed = owner.get("failed", 0) + 1
        update = {"failed": failed}
        if failed >= MAX_ATTEMPTS:
            update = {"failed": 0, "locked_until": (datetime.now(timezone.utc) + timedelta(minutes=LOCK_MINUTES)).isoformat()}
        await db.settings.update_one({"_id": OWNER_ID}, {"$set": update})
        raise HTTPException(status_code=401, detail="PIN incorrect")
    await db.settings.update_one({"_id": OWNER_ID}, {"$set": {"failed": 0, "locked_until": None}})
    return {"token": create_token()}


class ChangePinIn(BaseModel):
    current_pin: str
    new_pin: str

    @field_validator("current_pin", "new_pin")
    @classmethod
    def valid_pin(cls, v):
        if not re.fullmatch(r"\d{4}", v):
            raise ValueError("Le PIN doit contenir 4 chiffres")
        return v


@api.post("/auth/change-pin", dependencies=[auth])
async def change_pin(body: ChangePinIn):
    owner = await db.settings.find_one({"_id": OWNER_ID})
    locked_until = owner.get("locked_until") if owner else None
    if locked_until and datetime.fromisoformat(locked_until) > datetime.now(timezone.utc):
        raise HTTPException(status_code=429, detail="Trop de tentatives. Réessayez dans quelques minutes.")
    if not owner or not bcrypt.checkpw(body.current_pin.encode(), owner["pin_hash"].encode()):
        failed = (owner or {}).get("failed", 0) + 1
        update = {"failed": failed}
        if failed >= MAX_ATTEMPTS:
            update = {"failed": 0, "locked_until": (datetime.now(timezone.utc) + timedelta(minutes=LOCK_MINUTES)).isoformat()}
        await db.settings.update_one({"_id": OWNER_ID}, {"$set": update})
        raise HTTPException(status_code=400, detail="PIN actuel incorrect")
    if body.new_pin == body.current_pin:
        raise HTTPException(status_code=400, detail="Le nouveau PIN doit être différent de l'actuel")
    pin_hash = bcrypt.hashpw(body.new_pin.encode(), bcrypt.gensalt()).decode()
    await db.settings.update_one({"_id": OWNER_ID}, {"$set": {"pin_hash": pin_hash, "failed": 0, "locked_until": None}})
    return {"ok": True}


@api.get("/auth/me", dependencies=[auth])
async def auth_me():
    return {"ok": True}


# ---------------------------------------------------------------- aggregates
async def sums_by(collection: str, field: str, key: str, match: Optional[dict] = None) -> dict:
    pipeline = []
    if match:
        pipeline.append({"$match": match})
    pipeline.append({"$group": {"_id": f"${key}", "total": {"$sum": f"${field}"}}})
    rows = await db[collection].aggregate(pipeline).to_list(None)
    return {r["_id"]: r["total"] for r in rows}


def client_out(c: Client, achats_m: int, avance_m: int, credits_count: int = 0) -> dict:
    return {
        "id": c.id, "name": c.name, "phone": c.phone, "note": c.note, "created_at": c.created_at,
        "total_achats": to_dt(achats_m), "total_avance": to_dt(avance_m),
        "reste": to_dt(achats_m - avance_m), "credits_count": credits_count,
        "last_reminder_at": c.last_reminder_at,
    }


async def get_client_or_404(client_id: str) -> Client:
    doc = await db.clients.find_one({"_id": oid(client_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Client introuvable")
    return Client.from_mongo(doc)


async def get_credit_or_404(credit_id: str) -> Credit:
    doc = await db.credits.find_one({"_id": oid(credit_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Crédit introuvable")
    return Credit.from_mongo(doc)


async def credit_paid_m(credit_id: str) -> int:
    sums = await sums_by("advances", "amount_m", "credit_id", {"credit_id": credit_id})
    return sums.get(credit_id, 0)


# ---------------------------------------------------------------- settings
@api.get("/settings", dependencies=[auth])
async def get_settings():
    doc = await db.settings.find_one({"_id": SHOP_ID}) or {}
    return {k: doc.get(k, v) for k, v in DEFAULT_SHOP.items()}


@api.put("/settings", dependencies=[auth])
async def update_settings(body: ShopSettingsIn):
    await db.settings.update_one({"_id": SHOP_ID}, {"$set": body.model_dump()}, upsert=True)
    return body.model_dump()


# ---------------------------------------------------------------- dashboard
def parse_ref_date(today_str: Optional[str]) -> date_cls:
    if not today_str:
        return date_cls.today()
    try:
        if not DATE_RE.match(today_str):
            raise ValueError
        return date_cls.fromisoformat(today_str)
    except ValueError:
        raise HTTPException(status_code=400, detail="Date invalide (AAAA-MM-JJ)")


REMINDER_DAYS = 30


def valid_wa_phone(phone: str) -> bool:
    d = re.sub(r"\D", "", phone)
    if d.startswith("00"):
        d = d[2:]
    return len(d) == 8 or len(d) >= 10


async def reminder_lists(ref: date_cls) -> dict:
    """Clients with unpaid credit whose oldest unpaid credit is older than REMINDER_DAYS."""
    credit_docs = await db.credits.find({}).to_list(None)
    paid = await sums_by("advances", "amount_m", "credit_id")
    oldest: dict[str, str] = {}
    reste: dict[str, int] = {}
    for d in credit_docs:
        cr = Credit.from_mongo(d)
        r = cr.price_m - paid.get(cr.id, 0)
        if r > 0:
            reste[cr.client_id] = reste.get(cr.client_id, 0) + r
            if cr.client_id not in oldest or cr.date < oldest[cr.client_id]:
                oldest[cr.client_id] = cr.date
    ages = {cid: (ref - date_cls.fromisoformat(dt)).days for cid, dt in oldest.items()}
    due_ids = [cid for cid, age in ages.items() if age > REMINDER_DAYS]
    docs = await db.clients.find({"_id": {"$in": [ObjectId(i) for i in due_ids]}}).to_list(None)
    with_phone, no_phone = [], []
    for doc in docs:
        c = Client.from_mongo(doc)
        item = {
            "id": c.id, "name": c.name, "phone": c.phone, "reste": to_dt(reste[c.id]),
            "oldest_date": oldest[c.id], "age_days": ages[c.id], "last_reminder_at": c.last_reminder_at,
        }
        (with_phone if valid_wa_phone(c.phone) else no_phone).append(item)
    key = lambda x: (-x["age_days"], -x["reste"])
    return {"min_days": REMINDER_DAYS, "due": sorted(with_phone, key=key), "no_phone": sorted(no_phone, key=key)}


@api.get("/reminders", dependencies=[auth])
async def reminders(today_str: Optional[str] = Query(None, alias="today")):
    return await reminder_lists(parse_ref_date(today_str))


@api.post("/clients/{client_id}/reminded", dependencies=[auth])
async def mark_reminded(client_id: str):
    c = await get_client_or_404(client_id)
    ts = now_iso()
    await db.clients.update_one({"_id": ObjectId(c.id)}, {"$set": {"last_reminder_at": ts}})
    await log_event(client_id=c.id, client_name=c.name, type="reminder_sent")
    return {"last_reminder_at": ts}


def last_months(n: int, ref: date_cls) -> list[str]:
    out = []
    y, m = ref.year, ref.month
    for _ in range(n):
        out.append(f"{y:04d}-{m:02d}")
        m -= 1
        if m == 0:
            m, y = 12, y - 1
    return list(reversed(out))


@api.get("/dashboard", dependencies=[auth])
async def dashboard(today_str: Optional[str] = Query(None, alias="today")):
    ref = parse_ref_date(today_str)
    achats = await sums_by("credits", "price_m", "client_id")
    avances = await sums_by("advances", "amount_m", "client_id")
    clients_count = await db.clients.count_documents({})
    restes = {cid: achats.get(cid, 0) - avances.get(cid, 0) for cid in achats}
    total_reste = sum(r for r in restes.values() if r > 0)
    debtors = sum(1 for r in restes.values() if r > 0)

    top_ids = [cid for cid, r in sorted(restes.items(), key=lambda x: -x[1]) if r > 0][:5]
    top_docs = await db.clients.find({"_id": {"$in": [ObjectId(i) for i in top_ids]}}).to_list(5)
    names = {str(d["_id"]): Client.from_mongo(d) for d in top_docs}
    top = [
        {"id": cid, "name": names[cid].name, "phone": names[cid].phone, "reste": to_dt(restes[cid])}
        for cid in top_ids if cid in names
    ]

    months = last_months(6, ref)
    rows = await db.advances.aggregate([
        {"$match": {"date": {"$gte": months[0] + "-01"}}},
        {"$group": {"_id": {"$substrBytes": ["$date", 0, 7]}, "total": {"$sum": "$amount_m"}}},
    ]).to_list(None)
    by_month = {r["_id"]: r["total"] for r in rows}
    monthly = [{"month": mo, "total": to_dt(by_month.get(mo, 0))} for mo in months]

    recent = await db.events.find({}).sort("created_at", -1).limit(5).to_list(5)
    rl = await reminder_lists(ref)
    return {
        "reminders_due": len(rl["due"]),
        "reminders_no_phone": len(rl["no_phone"]),
        "total_reste": to_dt(total_reste),
        "clients_with_debt": debtors,
        "clients_count": clients_count,
        "month_collections": monthly[-1]["total"],
        "monthly": monthly,
        "top_debtors": top,
        "recent_events": [event_out(Event.from_mongo(e)) for e in recent],
    }


# ---------------------------------------------------------------- clients
@api.get("/clients", dependencies=[auth])
async def list_clients(q: str = ""):
    query = {}
    if q.strip():
        rx = {"$regex": re.escape(q.strip()), "$options": "i"}
        query = {"$or": [{"name": rx}, {"phone": rx}]}
    docs = await db.clients.find(query).to_list(None)
    achats = await sums_by("credits", "price_m", "client_id")
    avances = await sums_by("advances", "amount_m", "client_id")
    out = []
    for d in docs:
        c = Client.from_mongo(d)
        out.append(client_out(c, achats.get(c.id, 0), avances.get(c.id, 0)))
    out.sort(key=lambda x: (-x["reste"], x["name"].lower()))
    return out


@api.post("/clients", dependencies=[auth])
async def create_client(body: ClientIn):
    c = Client(name=body.name, phone=body.phone.strip(), note=body.note.strip())
    res = await db.clients.insert_one(c.to_mongo())
    c.id = str(res.inserted_id)
    await log_event(client_id=c.id, client_name=c.name, type="client_created")
    return client_out(c, 0, 0)


@api.get("/clients/{client_id}", dependencies=[auth])
async def get_client(client_id: str):
    c = await get_client_or_404(client_id)
    credit_docs = await db.credits.find({"client_id": c.id}).sort([("date", -1), ("created_at", -1)]).to_list(None)
    adv_docs = await db.advances.find({"client_id": c.id}).sort([("date", -1), ("created_at", -1)]).to_list(None)
    by_credit: dict[str, list] = {}
    for a in adv_docs:
        adv = Advance.from_mongo(a)
        by_credit.setdefault(adv.credit_id, []).append(adv)
    credits = []
    achats_m = avance_m = 0
    for d in credit_docs:
        cr = Credit.from_mongo(d)
        advs = by_credit.get(cr.id, [])
        paid = sum(a.amount_m for a in advs)
        achats_m += cr.price_m
        avance_m += paid
        credits.append({
            "id": cr.id, "article": cr.article, "price": to_dt(cr.price_m), "date": cr.date,
            "total_avance": to_dt(paid), "reste": to_dt(cr.price_m - paid), "paid": cr.price_m - paid <= 0,
            "advances": [
                {"id": a.id, "amount": to_dt(a.amount_m), "date": a.date, "note": a.note, "global_payment": a.global_payment}
                for a in advs
            ],
        })
    return {**client_out(c, achats_m, avance_m, len(credits)), "credits": credits}


@api.put("/clients/{client_id}", dependencies=[auth])
async def update_client(client_id: str, body: ClientIn):
    c = await get_client_or_404(client_id)
    await db.clients.update_one(
        {"_id": ObjectId(c.id)}, {"$set": {"name": body.name, "phone": body.phone.strip(), "note": body.note.strip()}}
    )
    if body.name != c.name:
        await db.events.update_many({"client_id": c.id}, {"$set": {"client_name": body.name}})
    await log_event(client_id=c.id, client_name=body.name, type="client_edited")
    return await get_client(client_id)


@api.delete("/clients/{client_id}", dependencies=[auth])
async def delete_client(client_id: str):
    c = await get_client_or_404(client_id)
    await db.advances.delete_many({"client_id": c.id})
    await db.credits.delete_many({"client_id": c.id})
    await db.clients.delete_one({"_id": ObjectId(c.id)})
    await log_event(client_id=c.id, client_name=c.name, type="client_deleted")
    return {"ok": True}


@api.get("/clients/{client_id}/events", dependencies=[auth])
async def client_events(client_id: str):
    c = await get_client_or_404(client_id)
    docs = await db.events.find({"client_id": c.id}).sort("created_at", -1).to_list(None)
    return [event_out(Event.from_mongo(d)) for d in docs]


# ---------------------------------------------------------------- credits
@api.post("/clients/{client_id}/credits", dependencies=[auth])
async def create_credit(client_id: str, body: CreditIn):
    c = await get_client_or_404(client_id)
    price_m, adv_m = to_m(body.price), to_m(body.initial_advance)
    if price_m <= 0:
        raise HTTPException(status_code=400, detail="Le prix doit être supérieur à 0")
    if adv_m > price_m:
        raise HTTPException(status_code=400, detail="L'avance ne peut pas dépasser le prix")
    d = body.date or today()
    cr = Credit(client_id=c.id, article=body.article, price_m=price_m, date=d)
    res = await db.credits.insert_one(cr.to_mongo())
    cr.id = str(res.inserted_id)
    await log_event(client_id=c.id, client_name=c.name, type="credit_added", article=cr.article,
                    credit_id=cr.id, amount_m=price_m, date=d)
    if adv_m > 0:
        await db.advances.insert_one(Advance(credit_id=cr.id, client_id=c.id, amount_m=adv_m, date=d, note="Avance initiale").to_mongo())
        await log_event(client_id=c.id, client_name=c.name, type="advance_added", article=cr.article,
                        credit_id=cr.id, amount_m=adv_m, date=d, details="Avance initiale")
    return {"id": cr.id, "price": to_dt(price_m), "total_avance": to_dt(adv_m), "reste": to_dt(price_m - adv_m)}


@api.put("/credits/{credit_id}", dependencies=[auth])
async def update_credit(credit_id: str, body: CreditUpdate):
    cr = await get_credit_or_404(credit_id)
    c = await get_client_or_404(cr.client_id)
    price_m = to_m(body.price)
    if price_m <= 0:
        raise HTTPException(status_code=400, detail="Le prix doit être supérieur à 0")
    paid = await credit_paid_m(cr.id)
    if price_m < paid:
        raise HTTPException(status_code=400, detail=f"Le prix ne peut pas être inférieur au total avancé ({fmt_dt(paid)})")
    article = body.article
    d = body.date or cr.date
    await db.credits.update_one({"_id": ObjectId(cr.id)}, {"$set": {"article": article, "price_m": price_m, "date": d}})
    changes = []
    if article != cr.article:
        changes.append(f"Article : {cr.article} → {article}")
    if price_m != cr.price_m:
        changes.append(f"Prix : {fmt_dt(cr.price_m)} → {fmt_dt(price_m)}")
    if d != cr.date:
        changes.append(f"Date : {cr.date} → {d}")
    await log_event(client_id=c.id, client_name=c.name, type="credit_edited", article=article, credit_id=cr.id,
                    amount_m=price_m, details=" · ".join(changes) or "Aucun changement")
    return {"id": cr.id, "price": to_dt(price_m), "total_avance": to_dt(paid), "reste": to_dt(price_m - paid)}


@api.delete("/credits/{credit_id}", dependencies=[auth])
async def delete_credit(credit_id: str):
    cr = await get_credit_or_404(credit_id)
    c = await get_client_or_404(cr.client_id)
    paid = await credit_paid_m(cr.id)
    await db.advances.delete_many({"credit_id": cr.id})
    await db.credits.delete_one({"_id": ObjectId(cr.id)})
    await log_event(client_id=c.id, client_name=c.name, type="credit_deleted", article=cr.article, credit_id=cr.id,
                    amount_m=cr.price_m, details=f"Avances supprimées : {fmt_dt(paid)}" if paid else "")
    return {"ok": True}


# ---------------------------------------------------------------- advances
@api.post("/credits/{credit_id}/advances", dependencies=[auth])
async def add_advance(credit_id: str, body: AdvanceIn):
    cr = await get_credit_or_404(credit_id)
    c = await get_client_or_404(cr.client_id)
    amount_m = to_m(body.amount)
    if amount_m <= 0:
        raise HTTPException(status_code=400, detail="Le montant doit être supérieur à 0")
    reste = cr.price_m - await credit_paid_m(cr.id)
    if reste <= 0:
        raise HTTPException(status_code=400, detail="Ce crédit est déjà payé")
    if amount_m > reste:
        raise HTTPException(status_code=400, detail=f"Montant supérieur au reste à payer ({fmt_dt(reste)})")
    d = body.date or today()
    await db.advances.insert_one(Advance(credit_id=cr.id, client_id=c.id, amount_m=amount_m, date=d, note=body.note.strip()).to_mongo())
    await log_event(client_id=c.id, client_name=c.name, type="advance_added", article=cr.article, credit_id=cr.id,
                    amount_m=amount_m, date=d, details=body.note.strip())
    return {"reste": to_dt(reste - amount_m)}


@api.delete("/advances/{advance_id}", dependencies=[auth])
async def delete_advance(advance_id: str):
    doc = await db.advances.find_one({"_id": oid(advance_id)})
    if not doc:
        raise HTTPException(status_code=404, detail="Avance introuvable")
    a = Advance.from_mongo(doc)
    c = await get_client_or_404(a.client_id)
    cr = await get_credit_or_404(a.credit_id)
    await db.advances.delete_one({"_id": ObjectId(a.id)})
    await log_event(client_id=c.id, client_name=c.name, type="advance_deleted", article=cr.article, credit_id=cr.id,
                    amount_m=a.amount_m, date=a.date)
    return {"ok": True}


@api.post("/clients/{client_id}/global-payment", dependencies=[auth])
async def global_payment(client_id: str, body: AdvanceIn):
    c = await get_client_or_404(client_id)
    amount_m = to_m(body.amount)
    if amount_m <= 0:
        raise HTTPException(status_code=400, detail="Le montant doit être supérieur à 0")
    credit_docs = await db.credits.find({"client_id": c.id}).sort([("date", 1), ("created_at", 1)]).to_list(None)
    paid = await sums_by("advances", "amount_m", "credit_id", {"client_id": c.id})
    unpaid = []
    for d in credit_docs:
        cr = Credit.from_mongo(d)
        r = cr.price_m - paid.get(cr.id, 0)
        if r > 0:
            unpaid.append((cr, r))
    total_reste = sum(r for _, r in unpaid)
    if total_reste <= 0:
        raise HTTPException(status_code=400, detail="Ce client n'a aucun crédit à payer")
    if amount_m > total_reste:
        raise HTTPException(status_code=400, detail=f"Montant supérieur au reste total ({fmt_dt(total_reste)})")
    d = body.date or today()
    note = body.note.strip() or "Paiement global"
    remaining = amount_m
    allocations = []
    for cr, r in unpaid:
        if remaining <= 0:
            break
        part = min(r, remaining)
        remaining -= part
        await db.advances.insert_one(Advance(credit_id=cr.id, client_id=c.id, amount_m=part, date=d, note=note, global_payment=True).to_mongo())
        await log_event(client_id=c.id, client_name=c.name, type="advance_added", article=cr.article, credit_id=cr.id,
                        amount_m=part, date=d, details=f"Paiement global{' · ' + body.note.strip() if body.note.strip() else ''}")
        allocations.append({"credit_id": cr.id, "article": cr.article, "amount": to_dt(part), "reste": to_dt(r - part)})
    return {"allocations": allocations, "reste_total": to_dt(total_reste - amount_m)}


# ---------------------------------------------------------------- history
@api.get("/events", dependencies=[auth])
async def list_events(limit: int = Query(200, ge=1, le=1000)):
    docs = await db.events.find({}).sort("created_at", -1).limit(limit).to_list(limit)
    return [event_out(Event.from_mongo(d)) for d in docs]


# ---------------------------------------------------------------- export
HEADER_FILL = PatternFill("solid", fgColor="1C1C1E")
HEADER_FONT = Font(bold=True, color="FFFFFF")
TOTAL_FILL = PatternFill("solid", fgColor="FFF1E0")
MONEY = '#,##0.000 "DT"'


def write_sheet(ws, headers: list[str], rows: list[list], money_cols: set[int], total_cols: set[int], widths: list[int]):
    ws.append(headers)
    for cell in ws[1]:
        cell.fill, cell.font = HEADER_FILL, HEADER_FONT
        cell.alignment = Alignment(vertical="center")
    for r in rows:
        ws.append(r)
    total = ["TOTAL"] + [""] * (len(headers) - 1)
    for col in total_cols:
        total[col] = round(sum((r[col] or 0) for r in rows), 3)
    ws.append(total)
    for cell in ws[ws.max_row]:
        cell.font, cell.fill = Font(bold=True), TOTAL_FILL
    for row in ws.iter_rows(min_row=2):
        for col in money_cols:
            row[col].number_format = MONEY
    for i, w in enumerate(widths):
        ws.column_dimensions[chr(65 + i)].width = w
    ws.freeze_panes = "A2"


def fmt_date_fr(iso: str) -> str:
    y, m, d = iso.split("-")
    return f"{d}/{m}/{y}"


@api.get("/export.xlsx", dependencies=[auth])
async def export_xlsx(today_str: Optional[str] = Query(None, alias="today")):
    ref = parse_ref_date(today_str)
    clients = {str(d["_id"]): Client.from_mongo(d) for d in await db.clients.find({}).to_list(None)}
    credits = [Credit.from_mongo(d) for d in await db.credits.find({}).to_list(None)]
    advances = [Advance.from_mongo(d) for d in await db.advances.find({}).to_list(None)]
    paid = {}
    for a in advances:
        paid[a.credit_id] = paid.get(a.credit_id, 0) + a.amount_m
    credit_by_id = {cr.id: cr for cr in credits}
    name = lambda cid: clients[cid].name if cid in clients else "?"

    credits.sort(key=lambda cr: (name(cr.client_id).lower(), cr.date, cr.created_at))
    credit_rows = []
    for cr in credits:
        p = paid.get(cr.id, 0)
        c = clients.get(cr.client_id)
        credit_rows.append([
            name(cr.client_id), c.phone if c else "", cr.article, fmt_date_fr(cr.date),
            to_dt(cr.price_m), to_dt(p), to_dt(cr.price_m - p), "Payé" if cr.price_m - p <= 0 else "Non payé",
        ])

    advances.sort(key=lambda a: (name(a.client_id).lower(), a.date, a.created_at))
    adv_rows = [
        [name(a.client_id), credit_by_id[a.credit_id].article if a.credit_id in credit_by_id else "?",
         fmt_date_fr(a.date), to_dt(a.amount_m), a.note]
        for a in advances
    ]

    per_client: dict[str, list[int]] = {}
    for cr in credits:
        t = per_client.setdefault(cr.client_id, [0, 0])
        t[0] += cr.price_m
        t[1] += paid.get(cr.id, 0)
    client_rows = []
    for c in sorted(clients.values(), key=lambda c: c.name.lower()):
        a, v = per_client.get(c.id, [0, 0])
        client_rows.append([c.name, c.phone, to_dt(a), to_dt(v), to_dt(a - v)])

    wb = Workbook()
    ws = wb.active
    ws.title = "Crédits"
    write_sheet(ws, ["Client", "Téléphone", "Article", "Date", "Prix", "Avance", "Reste", "Statut"],
                credit_rows, {4, 5, 6}, {4, 5, 6}, [24, 14, 30, 12, 16, 16, 16, 12])
    write_sheet(wb.create_sheet("Avances"), ["Client", "Article", "Date", "Montant", "Note"],
                adv_rows, {3}, {3}, [24, 30, 12, 16, 30])
    write_sheet(wb.create_sheet("Clients"), ["Client", "Téléphone", "Total achats", "Total avancé", "Reste total"],
                client_rows, {2, 3, 4}, {2, 3, 4}, [24, 14, 18, 18, 18])

    buf = BytesIO()
    wb.save(buf)
    fname = f"WMarket_Credits_{ref.isoformat()}.xlsx"
    return Response(
        content=buf.getvalue(),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{fname}"'},
    )


# ---------------------------------------------------------------- import
IMPORT_MAX_BYTES = 5 * 1024 * 1024
IMPORT_NOTE = "Import Excel"


def _norm(v) -> str:
    """Lowercase, accents removed, single spaces: used to match headers and names."""
    s = unicodedata.normalize("NFKD", str(v or "")).encode("ascii", "ignore").decode()
    return " ".join(s.lower().split())


def _cell_str(v) -> str:
    if v is None:
        return ""
    if isinstance(v, float) and v.is_integer():
        v = int(v)
    return str(v).strip()


def _cell_amount(v) -> Optional[int]:
    """Cell -> millimes. None when empty, raises ValueError when not a number."""
    if v is None or (isinstance(v, str) and not v.strip()):
        return None
    if isinstance(v, (int, float)):
        return to_m(v)
    s = re.sub(r"(?i)\s|dt|tnd", "", str(v)).replace(",", ".")
    return to_m(float(s))


def _cell_date(v) -> Optional[str]:
    """Cell -> ISO date. None when empty, raises ValueError when unreadable."""
    if v is None or (isinstance(v, str) and not v.strip()):
        return None
    if isinstance(v, datetime):
        return v.date().isoformat()
    if isinstance(v, date_cls):
        return v.isoformat()
    s = str(v).strip()
    m = re.fullmatch(r"(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})", s)
    if m:
        return date_cls(int(m[3]), int(m[2]), int(m[1])).isoformat()
    return date_cls.fromisoformat(s).isoformat()


def _read_sheet(ws, columns: dict[str, tuple[str, ...]], required: set[str]) -> Optional[list[tuple[int, dict]]]:
    """Rows of a sheet as {key: value}, columns matched by header name. None if the headers don't match."""
    rows = ws.iter_rows(values_only=True)
    header = next(rows, None)
    if not header:
        return None
    names = [_norm(h) for h in header]
    idx = {}
    for key, aliases in columns.items():
        for i, n in enumerate(names):
            if n in aliases:
                idx[key] = i
                break
    if not required <= idx.keys():
        return None
    out = []
    for n, row in enumerate(rows, start=2):
        rec = {k: (row[i] if i < len(row) else None) for k, i in idx.items()}
        first = _norm(rec.get("client"))
        if first == "total":
            continue
        if all(v is None or (isinstance(v, str) and not v.strip()) for v in rec.values()):
            continue
        out.append((n, rec))
    return out


CREDIT_COLS = {
    "client": ("client", "nom", "nom client"), "phone": ("telephone", "tel", "phone"),
    "article": ("article", "produit"), "date": ("date",), "price": ("prix", "prix total", "montant"),
    "avance": ("avance", "total avance", "avances"),
}
ADVANCE_COLS = {
    "client": ("client", "nom"), "article": ("article", "produit"), "date": ("date",),
    "amount": ("montant", "avance"), "note": ("note",),
}
CLIENT_COLS = {"client": ("client", "nom"), "phone": ("telephone", "tel", "phone")}


@api.post("/import.xlsx", dependencies=[auth])
async def import_xlsx(request: Request, dry_run: bool = Query(False)):
    """Imports the export format (sheets Crédits / Avances / Clients).

    Matching is by header name, so columns may be reordered. Existing clients are matched by name;
    a credit already present (same client, article, date and price) is skipped, so re-importing an
    export does not create duplicates. Any invalid row rejects the whole file: nothing is written.
    """
    data = await request.body()
    if not data:
        raise HTTPException(status_code=400, detail="Fichier vide")
    if len(data) > IMPORT_MAX_BYTES:
        raise HTTPException(status_code=400, detail="Fichier trop volumineux (5 Mo maximum)")
    try:
        wb = load_workbook(BytesIO(data), data_only=True, read_only=True)
    except Exception:
        raise HTTPException(status_code=400, detail="Fichier Excel illisible (.xlsx attendu)")

    credit_rows = adv_rows = client_rows = None
    credit_sheet = ""
    for ws in wb.worksheets:
        t = _norm(ws.title)
        if credit_rows is None and t.startswith("credit"):
            credit_rows, credit_sheet = _read_sheet(ws, CREDIT_COLS, {"client", "article", "price"}), ws.title
        elif adv_rows is None and t.startswith("avance"):
            adv_rows = _read_sheet(ws, ADVANCE_COLS, {"client", "article", "amount"})
        elif client_rows is None and t.startswith("client"):
            client_rows = _read_sheet(ws, CLIENT_COLS, {"client"})
    if credit_rows is None:
        # Not our export: take the first sheet that has Client / Article / Prix columns.
        for ws in wb.worksheets:
            credit_rows = _read_sheet(ws, CREDIT_COLS, {"client", "article", "price"})
            if credit_rows is not None:
                credit_sheet = ws.title
                break
    if credit_rows is None:
        raise HTTPException(status_code=400, detail="Feuille « Crédits » introuvable (colonnes Client, Article, Prix requises)")

    errors: list[str] = []
    ref_today = today()

    # Clients: existing ones by name, new ones from every sheet.
    existing = {_norm(d["name"]): Client.from_mongo(d) for d in await db.clients.find({}).to_list(None)}
    new_clients: dict[str, Client] = {}
    phone_updates: dict[str, str] = {}

    def client_for(name: str, phone: str = "") -> Client:
        key = _norm(name)
        c = existing.get(key) or new_clients.get(key)
        if c is None:
            c = Client(id=str(ObjectId()), name=" ".join(name.split()), phone=phone)
            new_clients[key] = c
        elif phone and not c.phone:
            c.phone = phone
            if key in existing:
                phone_updates[c.id] = phone
        return c

    for n, r in client_rows or []:
        name = _cell_str(r.get("client"))
        if not name:
            errors.append(f"Clients, ligne {n} : nom du client manquant")
            continue
        client_for(name, _cell_str(r.get("phone")))

    # Credits.
    existing_credits = {
        (d["client_id"], _norm(d["article"]), d["date"], d["price_m"])
        for d in await db.credits.find({}, {"client_id": 1, "article": 1, "date": 1, "price_m": 1}).to_list(None)
    }
    credits: list[tuple[Credit, int, Client]] = []  # (credit, avance_m from the Avance column, client)
    skipped = 0
    skipped_avances: list[tuple[Client, str, int]] = []
    for n, r in credit_rows:
        where = f"{credit_sheet}, ligne {n}"
        name, article = _cell_str(r.get("client")), _cell_str(r.get("article"))
        if not name:
            errors.append(f"{where} : nom du client manquant")
            continue
        if not article:
            errors.append(f"{where} : article manquant")
            continue
        try:
            price_m = _cell_amount(r.get("price"))
        except ValueError:
            errors.append(f"{where} : prix invalide ({r.get('price')})")
            continue
        if not price_m or price_m <= 0:
            errors.append(f"{where} : le prix doit être supérieur à 0")
            continue
        try:
            avance_m = _cell_amount(r.get("avance")) or 0
        except ValueError:
            errors.append(f"{where} : avance invalide ({r.get('avance')})")
            continue
        if avance_m < 0 or avance_m > price_m:
            errors.append(f"{where} : l'avance doit être entre 0 et le prix")
            continue
        try:
            d = _cell_date(r.get("date")) or ref_today
        except (ValueError, TypeError):
            errors.append(f"{where} : date invalide ({r.get('date')}), format JJ/MM/AAAA attendu")
            continue
        c = client_for(name, _cell_str(r.get("phone")))
        key = (c.id, _norm(article), d, price_m)
        if key in existing_credits:
            skipped += 1
            skipped_avances.append((c, _norm(article), avance_m))
            continue
        credits.append((Credit(id=str(ObjectId()), client_id=c.id, article=" ".join(article.split()), price_m=price_m, date=d), avance_m, c))

    # Advances: detail rows from the Avances sheet, matched to credits by client + article.
    pool: dict[tuple[str, str], list[list]] = {}  # (client, article) -> [[amount_m, date, note, row], ...]
    for n, r in adv_rows or []:
        where = f"Avances, ligne {n}"
        try:
            amount_m = _cell_amount(r.get("amount"))
        except ValueError:
            errors.append(f"{where} : montant invalide ({r.get('amount')})")
            continue
        if not amount_m or amount_m <= 0:
            continue
        try:
            d = _cell_date(r.get("date"))
        except (ValueError, TypeError):
            errors.append(f"{where} : date invalide ({r.get('date')}), format JJ/MM/AAAA attendu")
            continue
        key = (_norm(r.get("client")), _norm(r.get("article")))
        pool.setdefault(key, []).append([amount_m, d, _cell_str(r.get("note")), n])

    if errors:
        if dry_run:
            return {"ok": False, "errors": errors[:50], "error_count": len(errors)}
        raise HTTPException(status_code=400, detail=" · ".join(errors[:10]))

    # Advance rows of skipped (already present) credits are used up first, so they are not
    # attached to another credit with the same article.
    for c, article_key, need in skipped_avances:
        rows = pool.get((_norm(c.name), article_key), [])
        while need > 0 and rows:
            part = min(rows[0][0], need)
            need -= part
            if part == rows[0][0]:
                rows.pop(0)
            else:
                rows[0][0] -= part

    advances: list[tuple[Advance, Credit, Client]] = []
    for cr, need, c in credits:
        rows = pool.get((_norm(c.name), _norm(cr.article)), [])
        while need > 0 and rows:
            amount_m, d, note, _ = rows[0]
            part = min(amount_m, need)
            advances.append((Advance(credit_id=cr.id, client_id=c.id, amount_m=part, date=d or cr.date, note=note or IMPORT_NOTE), cr, c))
            need -= part
            if part == amount_m:
                rows.pop(0)
            else:
                rows[0][0] = amount_m - part
        if need > 0:
            advances.append((Advance(credit_id=cr.id, client_id=c.id, amount_m=need, date=cr.date, note=IMPORT_NOTE), cr, c))

    created = list(new_clients.values())
    summary = {
        "ok": True,
        "clients_new": len(created),
        "clients_updated": len(phone_updates),
        "credits": len(credits),
        "advances": len(advances),
        "skipped": skipped,
        "total_price": to_dt(sum(cr.price_m for cr, _, _ in credits)),
        "total_avance": to_dt(sum(a.amount_m for a, _, _ in advances)),
    }
    if dry_run:
        return summary

    events = []
    for c in created:
        events.append(Event(client_id=c.id, client_name=c.name, type="client_created", details=IMPORT_NOTE).to_mongo())
    for cr, _, c in credits:
        events.append(Event(client_id=c.id, client_name=c.name, type="credit_added", article=cr.article,
                            credit_id=cr.id, amount_m=cr.price_m, date=cr.date, details=IMPORT_NOTE).to_mongo())
    for a, cr, c in advances:
        events.append(Event(client_id=c.id, client_name=c.name, type="advance_added", article=cr.article,
                            credit_id=cr.id, amount_m=a.amount_m, date=a.date, details=a.note).to_mongo())

    if created:
        await db.clients.insert_many([c.to_mongo() for c in created])
    for cid, phone in phone_updates.items():
        await db.clients.update_one({"_id": ObjectId(cid)}, {"$set": {"phone": phone}})
    if credits:
        await db.credits.insert_many([cr.to_mongo() for cr, _, _ in credits])
    if advances:
        await db.advances.insert_many([a.to_mongo() for a, _, _ in advances])
    if events:
        await db.events.insert_many(events)
    return summary


app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


@app.on_event("startup")
async def start_index_build():
    app.state.index_task = asyncio.create_task(ensure_indexes())


@app.on_event("shutdown")
async def shutdown_db_client():
    task = getattr(app.state, "index_task", None)  # absent when the host skipped startup (serverless)
    if task:
        task.cancel()
        with suppress(asyncio.CancelledError):
            await task
    client.close()
