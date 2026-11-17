# Seeds TEST_ clients for Phase 3a reminders UI test (credits 45/40/35 days ago + one without phone). --cleanup id1,id2 deletes them + their events.
import sys, json, requests
from datetime import date, timedelta
from dotenv import dotenv_values
from pymongo import MongoClient

API = dotenv_values("/app/mobile/.env")["EXPO_PUBLIC_BACKEND_URL"].rstrip("/") + "/api"
tok = requests.post(f"{API}/auth/login", json={"pin": "1234"}).json()["token"]
s = requests.Session()
s.headers["Authorization"] = f"Bearer {tok}"

if len(sys.argv) > 2 and sys.argv[1] == "--cleanup":
    ids = sys.argv[2].split(",")
    for cid in ids:
        print(cid, s.delete(f"{API}/clients/{cid}").status_code)
    env = dotenv_values("/app/backend/.env")
    print(MongoClient(env["MONGO_URL"])[env["DB_NAME"]].events.delete_many({"client_id": {"$in": ids}}).deleted_count)
    sys.exit()

ago = lambda n: (date.today() - timedelta(days=n)).isoformat()
def client(name, phone, price, days, adv=0):
    cid = s.post(f"{API}/clients", json={"name": name, "phone": phone}).json()["id"]
    s.post(f"{API}/clients/{cid}/credits", json={"article": "TEST_Article", "price": price, "date": ago(days), "initial_advance": adv})
    return cid

out = {
    "a": client("TEST_R_Amine", "22 123 456", 120, 45, 20),
    "b": client("TEST_R_Bochra", "98765432", 80.5, 40),
    "c": client("TEST_R_Chokri", "55111222", 60, 35),
    "n": client("TEST_R_NoPhone", "", 40, 50),
}
print(json.dumps(out))
