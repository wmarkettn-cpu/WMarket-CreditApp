# Vercel entrypoint: serves the FastAPI app from backend/server.py under /api.
# Configuration comes from the Vercel project's environment variables
# (MONGO_URL, DB_NAME, JWT_SECRET, CORS_ORIGINS), not from backend/.env.
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "backend"))

from server import app  # noqa: E402,F401
