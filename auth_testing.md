# Auth testing (PIN)
- PIN set: 1234. Reset PIN: mongosh test_database --eval 'db.settings.deleteOne({_id:"owner"})' → app shows setup screen.
- curl -X POST $URL/api/auth/login -H 'Content-Type: application/json' -d '{"pin":"1234"}' → {token}
- wrong pin → 401 "PIN incorrect"; 5 wrong → 429 lockout 5 min (reset: db.settings.updateOne({_id:"owner"},{$set:{failed:0,locked_until:null}}))
- Protected routes require Authorization: Bearer <token>
