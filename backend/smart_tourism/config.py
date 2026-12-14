"""config.py - settings read from environment variables."""
import os
import sys
from datetime import timedelta

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROJECT_DIR = os.path.dirname(BACKEND_DIR)


def load_dotenv():
    """Reads KEY=value lines from .env in the project folder (or backend/), without overriding
    variables that are already set. Skipped under pytest so tests never pick up real settings."""
    if "pytest" in sys.modules:
        return
    for folder in (PROJECT_DIR, BACKEND_DIR):
        path = os.path.join(folder, ".env")
        if not os.path.isfile(path):
            continue
        with open(path, encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                key, value = line.split("=", 1)
                key, value = key.strip().removeprefix("export ").strip(), value.strip().strip("\"'")
                if key:
                    os.environ.setdefault(key, value)


load_dotenv()


class Config:
    SQLALCHEMY_DATABASE_URI = os.environ.get(
        "DATABASE_URL", "sqlite:///" + os.path.join(BACKEND_DIR, "smart_tourism.db"))
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    MAX_CONTENT_LENGTH = 64 * 1024                       # bytes per request
    ADMIN_TOKEN = os.environ.get("ADMIN_TOKEN", "")      # optional script access to admin endpoints

    # ---- accounts and sign-in
    SECRET_KEY = os.environ.get("SECRET_KEY", "")        # empty = generated once and kept in the database
    ADMIN_EMAIL = os.environ.get("ADMIN_EMAIL", "")      # with ADMIN_PASSWORD: creates/updates this admin at start-up
    ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "")
    DEMO_USERS = os.environ.get("DEMO_USERS", "") == "1"  # demo traveler/guide/admin accounts (never in production)
    GOOGLE_CLIENT_ID = os.environ.get("GOOGLE_CLIENT_ID", "").strip()  # empty = "Sign in with Google" hidden
    SESSION_COOKIE_NAME = "st_session"
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = os.environ.get("SESSION_COOKIE_SAMESITE", "Lax")
    SESSION_COOKIE_SECURE = os.environ.get("SESSION_COOKIE_SECURE", "") == "1"   # set to 1 behind HTTPS
    PERMANENT_SESSION_LIFETIME = timedelta(days=int(os.environ.get("SESSION_DAYS", "14")))
    CORS_ORIGINS = [o.strip() for o in os.environ.get(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if o.strip()]
    FRONTEND_DIST = os.environ.get("FRONTEND_DIST", os.path.join(PROJECT_DIR, "frontend", "dist"))
    DATA_FILE = os.path.join(BACKEND_DIR, "data", "places.json")
