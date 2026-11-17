from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import asyncio
import os
import logging
import re
from contextlib import suppress
from datetime import datetime, timezone, timedelta, date as date_cls
from typing import Annotated, Optional, List

import bcrypt
import jwt
from bson import ObjectId
from fastapi import FastAPI, APIRouter, Depends, HTTPException, Request, Query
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
    if today_str:
        try:
            if not DATE_RE.match(today_str):
                raise ValueError
            ref = date_cls.fromisoformat(today_str)
        except ValueError:
            raise HTTPException(status_code=400, detail="Date invalide (AAAA-MM-JJ)")
    else:
        ref = date_cls.today()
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
    return {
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
    app.state.index_task.cancel()
    with suppress(asyncio.CancelledError):
        await app.state.index_task
    client.close()
