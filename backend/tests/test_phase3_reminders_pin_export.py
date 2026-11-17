# WMarket Phase 3a API tests: grouped reminders (30-day rule), mark reminded, change PIN, Excel export, dashboard reminders_due
import io
import os
from datetime import date, timedelta

import pytest
import requests
from dotenv import dotenv_values
from openpyxl import load_workbook

BASE_URL = (os.environ.get("EXPO_PUBLIC_BACKEND_URL") or dotenv_values("/app/mobile/.env")["EXPO_PUBLIC_BACKEND_URL"]).rstrip("/")
API = f"{BASE_URL}/api"
PIN = "1234"
TODAY = date.today()
T = TODAY.isoformat()


def ago(n):
    return (TODAY - timedelta(days=n)).isoformat()


@pytest.fixture(scope="module")
def s():
    r = requests.post(f"{API}/auth/login", json={"pin": PIN})
    if r.status_code != 200:
        pytest.skip(f"login failed {r.status_code}")
    sess = requests.Session()
    sess.headers.update({"Authorization": f"Bearer {r.json()['token']}"})
    return sess


@pytest.fixture(scope="module")
def data(s):
    ids = {}

    def mk(key, name, phone, credits):
        cid = s.post(f"{API}/clients", json={"name": name, "phone": phone}).json()["id"]
        ids[key] = cid
        for c in credits:
            r = s.post(f"{API}/clients/{cid}/credits", json=c)
            assert r.status_code == 200, r.text

    mk("old45", "TEST_P3_Old45", "22 111 222", [{"article": "A", "price": 100, "date": ago(45)},
                                                {"article": "B", "price": 50, "date": ago(2)}])
    mk("exact30", "TEST_P3_Exact30", "22333444", [{"article": "C", "price": 80, "date": ago(30)}])
    mk("d31", "TEST_P3_31", "22555666", [{"article": "D", "price": 70.5, "date": ago(31), "initial_advance": 20}])
    mk("nophone", "TEST_P3_NoPhone", "", [{"article": "E", "price": 60, "date": ago(40)}])
    mk("paidold", "TEST_P3_PaidOld", "22777888", [{"article": "F", "price": 40, "date": ago(60), "initial_advance": 40},
                                                 {"article": "G", "price": 30, "date": ago(5)}])
    yield ids
    for cid in ids.values():
        s.delete(f"{API}/clients/{cid}")
    # delete only the events of the TEST_ clients created here (by id)
    from pymongo import MongoClient
    env = dotenv_values("/app/backend/.env")
    MongoClient(env["MONGO_URL"])[env["DB_NAME"]].events.delete_many({"client_id": {"$in": list(ids.values())}})


# --- reminders
class TestReminders:
    def test_requires_auth(self):
        assert requests.get(f"{API}/reminders").status_code == 401

    def test_invalid_date(self, s):
        assert s.get(f"{API}/reminders?today=2026-13-45").status_code == 400

    def test_thirty_day_rule(self, s, data):
        r = s.get(f"{API}/reminders?today={T}").json()
        assert r["min_days"] == 30
        due = {d["id"]: d for d in r["due"]}
        nop = {d["id"]: d for d in r["no_phone"]}
        assert data["old45"] in due and due[data["old45"]]["age_days"] == 45
        assert due[data["old45"]]["reste"] == 150.0
        assert data["d31"] in due and due[data["d31"]]["reste"] == 50.5
        assert data["exact30"] not in due and data["exact30"] not in nop
        assert data["paidold"] not in due and data["paidold"] not in nop
        assert data["nophone"] in nop and data["nophone"] not in due

    def test_sorted_by_age(self, s, data):
        due = s.get(f"{API}/reminders?today={T}").json()["due"]
        ages = [d["age_days"] for d in due]
        assert ages == sorted(ages, reverse=True)

    def test_future_today_includes_exact30(self, s, data):
        due = [d["id"] for d in s.get(f"{API}/reminders?today={(TODAY + timedelta(days=1)).isoformat()}").json()["due"]]
        assert data["exact30"] in due

    def test_mark_reminded(self, s, data):
        cid = data["old45"]
        r = s.post(f"{API}/clients/{cid}/reminded")
        assert r.status_code == 200 and r.json()["last_reminder_at"]
        assert s.get(f"{API}/clients/{cid}").json()["last_reminder_at"] == r.json()["last_reminder_at"]
        evs = s.get(f"{API}/clients/{cid}/events").json()
        assert evs[0]["type"] == "reminder_sent"
        due = {d["id"]: d for d in s.get(f"{API}/reminders?today={T}").json()["due"]}
        assert due[cid]["last_reminder_at"] == r.json()["last_reminder_at"]

    def test_mark_reminded_404(self, s):
        assert s.post(f"{API}/clients/000000000000000000000000/reminded").status_code == 404

    def test_dashboard_reminders_due(self, s, data):
        d = s.get(f"{API}/dashboard?today={T}").json()
        r = s.get(f"{API}/reminders?today={T}").json()
        assert d["reminders_due"] == len(r["due"])
        assert d["reminders_no_phone"] == len(r["no_phone"])
        assert d["reminders_due"] + d["reminders_no_phone"] >= 3


# --- change PIN (always restores 1234)
class TestChangePin:
    def test_requires_auth(self):
        assert requests.post(f"{API}/auth/change-pin", json={"current_pin": "1234", "new_pin": "5678"}).status_code == 401

    def test_wrong_current(self, s):
        r = s.post(f"{API}/auth/change-pin", json={"current_pin": "0000", "new_pin": "5678"})
        assert r.status_code == 400 and r.json()["detail"] == "PIN actuel incorrect"

    def test_same_pin(self, s):
        r = s.post(f"{API}/auth/change-pin", json={"current_pin": PIN, "new_pin": PIN})
        assert r.status_code == 400 and "différent" in r.json()["detail"]

    @pytest.mark.parametrize("bad", ["123", "12345", "abcd", ""])
    def test_format(self, s, bad):
        assert s.post(f"{API}/auth/change-pin", json={"current_pin": PIN, "new_pin": bad}).status_code == 422

    def test_change_and_restore(self, s):
        try:
            assert s.post(f"{API}/auth/change-pin", json={"current_pin": PIN, "new_pin": "5678"}).status_code == 200
            assert requests.post(f"{API}/auth/login", json={"pin": "5678"}).status_code == 200
            assert requests.post(f"{API}/auth/login", json={"pin": PIN}).status_code == 401
        finally:
            r = s.post(f"{API}/auth/change-pin", json={"current_pin": "5678", "new_pin": PIN})
            assert r.status_code == 200
        assert requests.post(f"{API}/auth/login", json={"pin": PIN}).status_code == 200


# --- export
class TestExport:
    def test_requires_auth(self):
        assert requests.get(f"{API}/export.xlsx").status_code == 401

    def test_workbook(self, s, data):
        r = s.get(f"{API}/export.xlsx?today={T}")
        assert r.status_code == 200
        assert f'WMarket_Credits_{T}.xlsx' in r.headers["content-disposition"]
        wb = load_workbook(io.BytesIO(r.content))
        assert wb.sheetnames == ["Crédits", "Avances", "Clients"]
        hdr = lambda ws: [c.value for c in ws[1]]
        assert hdr(wb["Crédits"]) == ["Client", "Téléphone", "Article", "Date", "Prix", "Avance", "Reste", "Statut"]
        assert hdr(wb["Avances"]) == ["Client", "Article", "Date", "Montant", "Note"]
        assert hdr(wb["Clients"]) == ["Client", "Téléphone", "Total achats", "Total avancé", "Reste total"]
        for ws in wb:
            assert ws.cell(ws.max_row, 1).value == "TOTAL"
        cl = wb["Clients"]
        rows = list(cl.iter_rows(min_row=2, max_row=cl.max_row - 1, values_only=True))
        assert len(rows) == s.get(f"{API}/clients").json().__len__()
        total_reste_xlsx = cl.cell(cl.max_row, 5).value
        dash = s.get(f"{API}/dashboard?today={T}").json()
        assert abs(total_reste_xlsx - dash["total_reste"]) < 0.001
        api_clients = {c["name"]: c for c in s.get(f"{API}/clients").json()}
        for name, _ph, ach, av, rest in rows:
            assert abs(api_clients[name]["reste"] - rest) < 0.001
        cr = wb["Crédits"]
        assert abs(cr.cell(cr.max_row, 7).value - total_reste_xlsx) < 0.001
