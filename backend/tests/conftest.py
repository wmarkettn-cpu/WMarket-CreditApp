# Shared pytest hooks. The DB holds the owner's REAL data: tests only create TEST_ clients.
# After the session, remove history events left by deleted TEST_ clients (never touches real data).
import subprocess


def pytest_sessionfinish(session, exitstatus):
    script = (
        "const ids = db.clients.find({}, {_id:1}).toArray().map(c => c._id.toString());"
        "db.events.deleteMany({client_id: {$nin: ids}, client_name: /^TEST_/});"
    )
    subprocess.run(["mongosh", "test_database", "--quiet", "--eval", script], check=False)
