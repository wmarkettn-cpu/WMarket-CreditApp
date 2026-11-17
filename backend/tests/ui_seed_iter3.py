# Creates TEST_ clients for UI testing of Phase 2 (reminder/receipt); prints ids. Use --cleanup id1,id2 to delete.
import sys, json, requests
from dotenv import dotenv_values

API = dotenv_values("/app/mobile/.env")["EXPO_PUBLIC_BACKEND_URL"].rstrip("/") + "/api"
tok = requests.post(f"{API}/auth/login", json={"pin": "1234"}).json()["token"]
s = requests.Session()
s.headers["Authorization"] = f"Bearer {tok}"

if len(sys.argv) > 2 and sys.argv[1] == "--cleanup":
    for cid in sys.argv[2].split(","):
        print(cid, s.delete(f"{API}/clients/{cid}").status_code)
    sys.exit()

def client(name, phone=""):
    return s.post(f"{API}/clients", json={"name": name, "phone": phone}).json()["id"]

a = client("TEST_Ahmed", "22 123 456")
s.post(f"{API}/clients/{a}/credits", json={"article": "Chaussures Nike", "price": 1050, "date": "2026-10-01", "initial_advance": 700})
s.post(f"{API}/clients/{a}/credits", json={"article": "Parfum Dior", "price": 180.5, "date": "2026-11-02"})
b = client("TEST_Sana")
s.post(f"{API}/clients/{b}/credits", json={"article": "Sac", "price": 75, "date": "2026-11-03"})
c = client("TEST_Paid", "98765432")
s.post(f"{API}/clients/{c}/credits", json={"article": "Montre", "price": 100, "date": "2026-11-04", "initial_advance": 100})
print(json.dumps({"ahmed": a, "sana": b, "paid": c, "detail": s.get(f"{API}/clients/{a}").json()["reste"]}))
