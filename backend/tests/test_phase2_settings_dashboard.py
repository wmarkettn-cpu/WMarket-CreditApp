# WMarket Phase 2 API tests: shop settings (GET/PUT, validation) and dashboard (monthly collections, top debtors)
import os
import pytest
import requests
from dotenv import dotenv_values

BASE_URL = (os.environ.get("EXPO_PUBLIC_BACKEND_URL") or dotenv_values("/app/mobile/.env")["EXPO_PUBLIC_BACKEND_URL"]).rstrip("/")
API = f"{BASE_URL}/api"
PIN = "1234"
TODAY = "2026-11-15"
MONTHS = ["2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"]


@pytest.fixture(scope="module")
def s():
    r = requests.post(f"{API}/auth/login", json={"pin": PIN})
    if r.status_code != 200:
        pytest.skip(f"login failed {r.status_code}")
    sess = requests.Session()
    sess.headers.update({"Authorization": f"Bearer {r.json()['token']}"})
    return sess


@pytest.fixture(scope="module")
def original_settings(s):
    orig = s.get(f"{API}/settings").json()
    yield orig
    s.put(f"{API}/settings", json=orig)


# --- settings
class TestSettings:
    def test_requires_auth(self):
        assert requests.get(f"{API}/settings").status_code == 401
        assert requests.put(f"{API}/settings", json={"shop_name": "X"}).status_code == 401

    def test_get_defaults_shape(self, s, original_settings):
        r = s.get(f"{API}/settings")
        assert r.status_code == 200
        d = r.json()
        assert set(d.keys()) == {"shop_name", "d17_number"}
        assert isinstance(d["shop_name"], str) and d["shop_name"]

    def test_put_and_persist(self, s, original_settings):
        r = s.put(f"{API}/settings", json={"shop_name": "  TEST_Boutique ", "d17_number": "11 222 333"})
        assert r.status_code == 200, r.text
        assert r.json() == {"shop_name": "TEST_Boutique", "d17_number": "11222333"}
        assert s.get(f"{API}/settings").json() == {"shop_name": "TEST_Boutique", "d17_number": "11222333"}

    def test_empty_d17_allowed(self, s, original_settings):
        r = s.put(f"{API}/settings", json={"shop_name": "TEST_B", "d17_number": ""})
        assert r.status_code == 200 and r.json()["d17_number"] == ""
        assert s.get(f"{API}/settings").json()["d17_number"] == ""

    @pytest.mark.parametrize("payload", [
        {"shop_name": "", "d17_number": "29845999"},
        {"shop_name": "   ", "d17_number": "29845999"},
        {"shop_name": "X", "d17_number": "1234567"},
        {"shop_name": "X", "d17_number": "123456789"},
        {"shop_name": "X", "d17_number": "abcdefgh"},
        {"d17_number": "29845999"},
    ])
    def test_validation_422(self, s, original_settings, payload):
        assert s.put(f"{API}/settings", json=payload).status_code == 422

    def test_restore_defaults(self, s, original_settings):
        r = s.put(f"{API}/settings", json={"shop_name": "WMarket", "d17_number": "29845999"})
        assert r.status_code == 200
        assert s.get(f"{API}/settings").json() == {"shop_name": "WMarket", "d17_number": "29845999"}


# --- dashboard
class TestDashboard:
    def test_shape_and_months(self, s):
        r = s.get(f"{API}/dashboard", params={"today": TODAY})
        assert r.status_code == 200
        d = r.json()
        for k in ("total_reste", "clients_with_debt", "clients_count", "month_collections", "monthly", "top_debtors", "recent_events"):
            assert k in d
        assert [m["month"] for m in d["monthly"]] == MONTHS
        assert d["month_collections"] == d["monthly"][-1]["total"]
        assert len(d["top_debtors"]) <= 5
        restes = [t["reste"] for t in d["top_debtors"]]
        assert restes == sorted(restes, reverse=True) and all(x > 0 for x in restes)

    def test_year_boundary(self, s):
        d = s.get(f"{API}/dashboard", params={"today": "2027-02-10"}).json()
        assert [m["month"] for m in d["monthly"]] == ["2026-09", "2026-10", "2026-11", "2026-12", "2027-01", "2027-02"]

    def test_advances_in_different_months(self, s):
        before = s.get(f"{API}/dashboard", params={"today": TODAY}).json()
        bm = {m["month"]: m["total"] for m in before["monthly"]}
        ids = []
        try:
            c = s.post(f"{API}/clients", json={"name": "TEST_Dash", "phone": ""}).json()
            ids.append(c["id"])
            cr = s.post(f"{API}/clients/{c['id']}/credits", json={"article": "TEST_TV", "price": 99999, "date": "2026-05-20", "initial_advance": 10}).json()
            for amt, dt in [(100, "2026-06-10"), (200.5, "2026-10-20"), (50, "2026-11-03"), (25, "2026-11-30"), (7, "2026-12-01")]:
                r = s.post(f"{API}/credits/{cr['id']}/advances", json={"amount": amt, "date": dt})
                assert r.status_code == 200, r.text
            # paid-off client must not appear
            c2 = s.post(f"{API}/clients", json={"name": "TEST_Paid", "phone": ""}).json()
            ids.append(c2["id"])
            s.post(f"{API}/clients/{c2['id']}/credits", json={"article": "TEST_X", "price": 10, "date": "2026-11-01", "initial_advance": 10})

            after = s.get(f"{API}/dashboard", params={"today": TODAY}).json()
            am = {m["month"]: m["total"] for m in after["monthly"]}
            assert round(am["2026-06"] - bm["2026-06"], 3) == 100
            assert round(am["2026-10"] - bm["2026-10"], 3) == 200.5
            assert round(am["2026-11"] - bm["2026-11"], 3) == 85  # 50 + 25 + paid client 10
            for m in ("2026-07", "2026-08", "2026-09"):
                assert am[m] == bm[m]
            assert round(after["month_collections"] - before["month_collections"], 3) == 85
            expected_reste = 99999 - 10 - 100 - 200.5 - 50 - 25 - 7
            assert round(after["total_reste"] - before["total_reste"], 3) == round(expected_reste, 3)
            assert after["clients_with_debt"] == before["clients_with_debt"] + 1
            assert after["clients_count"] == before["clients_count"] + 2
            assert after["top_debtors"][0]["id"] == c["id"]
            assert after["top_debtors"][0]["reste"] == round(expected_reste, 3)
            assert c2["id"] not in [t["id"] for t in after["top_debtors"]]
        finally:
            for cid in ids:
                s.delete(f"{API}/clients/{cid}")

    def test_top_debtors_max5(self, s):
        ids = []
        try:
            for i in range(6):
                c = s.post(f"{API}/clients", json={"name": f"TEST_Top{i}"}).json()
                ids.append(c["id"])
                s.post(f"{API}/clients/{c['id']}/credits", json={"article": "TEST_A", "price": 90000 + i, "date": "2026-11-01"})
            d = s.get(f"{API}/dashboard", params={"today": TODAY}).json()
            assert len(d["top_debtors"]) == 5
            assert [t["reste"] for t in d["top_debtors"]] == [90005, 90004, 90003, 90002, 90001]
        finally:
            for cid in ids:
                s.delete(f"{API}/clients/{cid}")

    @pytest.mark.parametrize("bad", ["2026-13-45", "abc", "2026-02-30", "2026-1-05"])
    def test_invalid_today_400(self, s, bad):
        r = s.get(f"{API}/dashboard", params={"today": bad})
        assert r.status_code == 400
        assert r.json()["detail"] == "Date invalide (AAAA-MM-JJ)"
