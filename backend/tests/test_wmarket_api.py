# WMarket Crédits API regression tests (auth, clients, credits, advances, global payment, history, dashboard)
import os
import time
import pytest
import requests
from dotenv import dotenv_values

BASE_URL = (os.environ.get("EXPO_PUBLIC_BACKEND_URL") or dotenv_values("/app/mobile/.env")["EXPO_PUBLIC_BACKEND_URL"]).rstrip("/")
API = f"{BASE_URL}/api"
PIN = "1234"


@pytest.fixture(scope="session")
def token():
    r = requests.post(f"{API}/auth/login", json={"pin": PIN})
    if r.status_code != 200:
        pytest.skip(f"login failed {r.status_code} {r.text}")
    return r.json()["token"]


@pytest.fixture(scope="session")
def s(token):
    sess = requests.Session()
    sess.headers.update({"Authorization": f"Bearer {token}"})
    return sess


@pytest.fixture
def client_factory(s):
    created = []

    def make(name="TEST_Client", phone=""):
        r = s.post(f"{API}/clients", json={"name": name, "phone": phone})
        assert r.status_code == 200, r.text
        created.append(r.json()["id"])
        return r.json()

    yield make
    for cid in created:
        s.delete(f"{API}/clients/{cid}")


# --- auth
class TestAuth:
    def test_status(self):
        r = requests.get(f"{API}/auth/status")
        assert r.status_code == 200 and r.json()["pin_set"] is True

    def test_setup_conflict_when_set(self):
        r = requests.post(f"{API}/auth/setup", json={"pin": "9999"})
        assert r.status_code == 409

    def test_invalid_pin_format(self):
        r = requests.post(f"{API}/auth/login", json={"pin": "12a"})
        assert r.status_code == 422

    def test_wrong_pin_then_right_resets(self):
        r = requests.post(f"{API}/auth/login", json={"pin": "0000"})
        assert r.status_code == 401 and r.json()["detail"] == "PIN incorrect"
        r = requests.post(f"{API}/auth/login", json={"pin": PIN})
        assert r.status_code == 200 and r.json()["token"]

    def test_protected_without_token(self):
        for path in ["/clients", "/dashboard", "/events", "/auth/me"]:
            assert requests.get(f"{API}{path}").status_code == 401
        assert requests.get(f"{API}/clients", headers={"Authorization": "Bearer bad"}).status_code == 401


# --- clients
class TestClients:
    def test_crud_search_sort(self, s, client_factory):
        a = client_factory("TEST_Alpha", "20111222")
        b = client_factory("TEST_Beta", "98777666")
        assert s.post(f"{API}/clients", json={"name": "   "}).status_code == 422
        s.post(f"{API}/clients/{a['id']}/credits", json={"article": "X", "price": 100})
        s.post(f"{API}/clients/{b['id']}/credits", json={"article": "Y", "price": 300})
        lst = s.get(f"{API}/clients", params={"q": "TEST_"}).json()
        ids = [c["id"] for c in lst]
        assert ids.index(b["id"]) < ids.index(a["id"])
        assert [c["id"] for c in s.get(f"{API}/clients", params={"q": "98777"}).json()] == [b["id"]]
        assert [c["id"] for c in s.get(f"{API}/clients", params={"q": "test_alpha"}).json()] == [a["id"]]
        r = s.put(f"{API}/clients/{a['id']}", json={"name": "TEST_Alpha2", "phone": "1", "note": "n"})
        assert r.status_code == 200 and r.json()["name"] == "TEST_Alpha2"
        assert s.get(f"{API}/clients/{a['id']}").json()["note"] == "n"

    def test_delete_and_404(self, s):
        c = s.post(f"{API}/clients", json={"name": "TEST_Del"}).json()
        s.post(f"{API}/clients/{c['id']}/credits", json={"article": "X", "price": 50})
        assert s.delete(f"{API}/clients/{c['id']}").status_code == 200
        assert s.get(f"{API}/clients/{c['id']}").status_code == 404
        assert s.get(f"{API}/clients/notanid").status_code == 404


# --- acceptance flow
class TestAcceptance:
    def test_credit_advances_history(self, s, client_factory):
        c = client_factory("TEST_Accept")
        r = s.post(f"{API}/clients/{c['id']}/credits", json={"article": "Chaussures", "price": 1050, "initial_advance": 400})
        assert r.status_code == 200 and r.json()["reste"] == 650
        cid = r.json()["id"]
        r = s.post(f"{API}/credits/{cid}/advances", json={"amount": 250})
        assert r.status_code == 200 and r.json()["reste"] == 400
        r = s.post(f"{API}/credits/{cid}/advances", json={"amount": 401})
        assert r.status_code == 400 and "Montant supérieur au reste à payer" in r.json()["detail"] and "400 DT" in r.json()["detail"]
        d = s.get(f"{API}/clients/{c['id']}").json()
        assert (d["total_achats"], d["total_avance"], d["reste"]) == (1050, 650, 400)
        ev = s.get(f"{API}/clients/{c['id']}/events").json()
        types = [(e["type"], e["amount"]) for e in ev if e["type"] != "client_created"]
        assert types == [("advance_added", 250), ("advance_added", 400), ("credit_added", 1050)]
        glob = s.get(f"{API}/events").json()
        assert glob[0]["client_id"] == c["id"] and glob[0]["amount"] == 250

    def test_update_delete_credit(self, s, client_factory):
        c = client_factory("TEST_Upd")
        cid = s.post(f"{API}/clients/{c['id']}/credits", json={"article": "A", "price": 100, "initial_advance": 60}).json()["id"]
        r = s.put(f"{API}/credits/{cid}", json={"article": "B", "price": 50})
        assert r.status_code == 400 and "inférieur au total avancé" in r.json()["detail"]
        r = s.put(f"{API}/credits/{cid}", json={"article": "B", "price": 60})
        assert r.status_code == 200 and r.json()["reste"] == 0
        cr = s.get(f"{API}/clients/{c['id']}").json()["credits"][0]
        assert cr["paid"] is True and cr["article"] == "B"
        assert s.post(f"{API}/credits/{cid}/advances", json={"amount": 1}).status_code == 400
        adv_id = cr["advances"][0]["id"]
        assert s.delete(f"{API}/advances/{adv_id}").status_code == 200
        assert s.get(f"{API}/clients/{c['id']}").json()["reste"] == 60
        assert s.post(f"{API}/clients/{c['id']}/credits", json={"article": "C", "price": 10, "initial_advance": 11}).status_code == 400
        assert s.delete(f"{API}/credits/{cid}").status_code == 200
        assert s.get(f"{API}/clients/{c['id']}").json()["credits"] == []

    def test_global_payment_oldest_first(self, s, client_factory):
        c = client_factory("TEST_Glob")
        new = s.post(f"{API}/clients/{c['id']}/credits", json={"article": "New", "price": 200, "date": "2025-12-10"}).json()["id"]
        old = s.post(f"{API}/clients/{c['id']}/credits", json={"article": "Old", "price": 300, "date": "2025-11-01", "initial_advance": 100}).json()["id"]
        r = s.post(f"{API}/clients/{c['id']}/global-payment", json={"amount": 401})
        assert r.status_code == 400 and "reste total" in r.json()["detail"]
        r = s.post(f"{API}/clients/{c['id']}/global-payment", json={"amount": 250.5})
        assert r.status_code == 200, r.text
        al = r.json()["allocations"]
        assert [(a["credit_id"], a["amount"], a["reste"]) for a in al] == [(old, 200, 0), (new, 50.5, 149.5)]
        assert r.json()["reste_total"] == 149.5
        d = s.get(f"{API}/clients/{c['id']}").json()
        assert d["reste"] == 149.5

    def test_dashboard(self, s, client_factory):
        before = s.get(f"{API}/dashboard").json()
        c = client_factory("TEST_Dash")
        s.post(f"{API}/clients/{c['id']}/credits", json={"article": "A", "price": 77.125})
        after = s.get(f"{API}/dashboard").json()
        assert round(after["total_reste"] - before["total_reste"], 3) == 77.125
        assert after["clients_with_debt"] == before["clients_with_debt"] + 1

    def test_invalid_inputs(self, s, client_factory):
        c = client_factory("TEST_Inv")
        assert s.post(f"{API}/clients/{c['id']}/credits", json={"article": "A", "price": 0}).status_code == 422
        assert s.post(f"{API}/clients/{c['id']}/credits", json={"article": "", "price": 5}).status_code == 422
        assert s.post(f"{API}/clients/{c['id']}/credits", json={"article": "A", "price": 5, "date": "2025-13-40"}).status_code == 422
