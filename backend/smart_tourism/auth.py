"""auth.py - accounts, sign-in sessions and role-based permissions.

Sign-in uses Flask's signed session cookie (HttpOnly, SameSite=Lax). The cookie
holds only the user id and a session version; bumping the version on the user
row signs that user out on every device.

Roles, from least to most trusted:
    guest     not signed in: plan trips, use the lab, save trips in this browser
    traveler  + trips kept on the account (any device), profile, rate plans
    guide     + edit place details (hours, visit time, tags, description)
    admin     + manage users and roles, approve guides, read feedback and edits
"""
import re
import secrets
import time
from collections import defaultdict, deque
from functools import wraps

from flask import current_app, g, request, session
from sqlalchemy import inspect, text
from werkzeug.security import check_password_hash, generate_password_hash

from .extensions import db
from .models import Meta, User, utcnow

ROLES = ("traveler", "guide", "admin")
PERMISSIONS = {
    "traveler": {"trips:account", "profile"},
    "guide": {"trips:account", "profile", "places:edit"},
    "admin": {"trips:account", "profile", "places:edit", "users:manage", "feedback:read"},
}
EMAIL = re.compile(r"^[^@\s]{1,64}@[^@\s]+\.[^@\s]{2,}$")
DEMO_PASSWORD = "demo-pass-2026"
DEMO_ACCOUNTS = [
    ("traveler@example.com", "Ayesha Traveler", "traveler"),
    ("guide@example.com", "Bilal Guide", "guide"),
    ("admin@example.com", "Sana Admin", "admin"),
]


# ------------------------------------------------------------------ passwords and input
def hash_password(pw):
    return generate_password_hash(pw)


def check_password(user, pw):
    """False for Google-only accounts, which have no password."""
    return bool(user.password_hash) and isinstance(pw, str) and check_password_hash(user.password_hash, pw)


# ------------------------------------------------------------------ Sign in with Google
class GoogleTokenError(ValueError):
    pass


def verify_google_token(credential, client_id):
    """Checks a Google ID token (signature, audience, issuer, expiry) and returns its claims.
    Google's public keys are fetched and cached by google-auth."""
    from google.auth.transport import requests as google_requests
    from google.oauth2 import id_token
    try:
        claims = id_token.verify_oauth2_token(credential, google_requests.Request(), client_id, clock_skew_in_seconds=10)
    except Exception as e:                     # bad signature, wrong audience, expired, malformed...
        raise GoogleTokenError("Google sign-in could not be verified. Please try again.") from e
    if claims.get("iss") not in ("accounts.google.com", "https://accounts.google.com"):
        raise GoogleTokenError("That sign-in did not come from Google.")
    if not claims.get("email") or not claims.get("email_verified"):
        raise GoogleTokenError("Your Google account's email is not verified.")
    return claims


def password_problem(pw):
    """Returns a message if the password is too weak, else None."""
    if not isinstance(pw, str) or len(pw) < 8:
        return "Password must be at least 8 characters."
    if len(pw) > 128:
        return "Password must be at most 128 characters."
    if len(set(pw)) < 4:
        return "Password is too easy to guess. Use a mix of characters."
    if pw.lower() in {"password", "password1", "12345678", "123456789", "qwertyui", "iloveyou"}:
        return "That password is too common."
    return None


def clean_email(value):
    email = str(value or "").strip().lower()
    return email if EMAIL.match(email) and len(email) <= 254 else None


def clean_name(value):
    name = " ".join(str(value or "").split())[:60]
    return name or None


# ------------------------------------------------------------------ sessions
def login_user(user):
    session.clear()
    session.permanent = True
    session["uid"] = user.id
    session["sv"] = user.session_version
    user.last_login_at = utcnow()
    g._user = user


def logout_user():
    session.clear()
    g._user = None


def current_user():
    """The signed-in, active user for this request, or None."""
    if "_user" in g:
        return g._user
    user = None
    uid = session.get("uid")
    if isinstance(uid, int):
        u = db.session.get(User, uid)
        if u is not None and u.active and u.session_version == session.get("sv"):
            user = u
    g._user = user
    return user


def role_of(user):
    return user.role if user is not None else "guest"


def can(permission, user=None):
    user = user if user is not None else current_user()
    return user is not None and permission in PERMISSIONS.get(user.role, set())


def require(permission):
    """Decorator: 401 if not signed in, 403 if the role lacks the permission."""
    def wrap(fn):
        @wraps(fn)
        def inner(*args, **kwargs):
            from .api.helpers import error, is_admin_token
            if permission in PERMISSIONS["admin"] and is_admin_token():
                return fn(*args, **kwargs)          # scripts holding ADMIN_TOKEN
            user = current_user()
            if user is None:
                return error("Please sign in first.", 401)
            if not can(permission, user):
                return error("Your account type is not allowed to do this.", 403)
            return fn(*args, **kwargs)
        return inner
    return wrap


# ------------------------------------------------------------------ sign-in throttling
class LoginThrottle:
    """At most `limit` failed sign-ins per (ip, email) in `window` seconds (per process)."""

    def __init__(self, limit=8, window=15 * 60):
        self.limit, self.window = limit, window
        self.fails = defaultdict(deque)

    def _recent(self, key):
        q = self.fails[key]
        cutoff = time.monotonic() - self.window
        while q and q[0] < cutoff:
            q.popleft()
        return q

    def blocked(self, key):
        return len(self._recent(key)) >= self.limit

    def fail(self, key):
        self._recent(key).append(time.monotonic())

    def clear(self, key):
        self.fails.pop(key, None)


throttle = LoginThrottle()


# ------------------------------------------------------------------ start-up
def migrate():
    """Adds columns that newer versions expect to tables made by older versions."""
    insp = inspect(db.engine)
    wanted = {
        "trips": [("user_id", "INTEGER")],
        "feedback": [("user_id", "INTEGER")],
        "users": [("google_sub", "VARCHAR(64)"), ("avatar_url", "VARCHAR(500) NOT NULL DEFAULT ''")],
    }
    with db.engine.begin() as conn:
        for table, cols in wanted.items():
            if not insp.has_table(table):
                continue
            have = {c["name"] for c in insp.get_columns(table)}
            for col, sql_type in cols:
                if col not in have:
                    conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {col} {sql_type}"))
                    if col == "google_sub":
                        conn.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ix_users_google_sub ON users (google_sub)"))


def ensure_secret_key(app):
    """Uses SECRET_KEY from the environment, else one generated once and stored in the
    database, so sign-ins survive restarts and are shared by every worker."""
    if app.config.get("SECRET_KEY"):
        return
    row = db.session.get(Meta, "secret_key")
    if row is None:
        row = Meta(key="secret_key", value=secrets.token_hex(32))
        db.session.add(row)
        db.session.commit()
    app.config["SECRET_KEY"] = row.value


def _upsert(email, name, role, password, reset_password):
    u = User.query.filter_by(email=email).first()
    if u is None:
        u = User(email=email, name=name, password_hash=hash_password(password), role=role)
        db.session.add(u)
    elif reset_password and not check_password(u, password):
        u.password_hash = hash_password(password)
        u.session_version += 1
    u.role, u.active = role, True
    if role == "guide":
        u.guide_status = "approved"
    return u


def bootstrap_users(app):
    """ADMIN_EMAIL/ADMIN_PASSWORD -> an admin account; DEMO_USERS=1 -> three demo accounts."""
    email, pw = clean_email(app.config.get("ADMIN_EMAIL")), app.config.get("ADMIN_PASSWORD") or ""
    if email and pw:
        problem = password_problem(pw)
        if problem:
            app.logger.warning("ADMIN_PASSWORD ignored: %s", problem)
        else:
            _upsert(email, "Administrator", "admin", pw, reset_password=True)
    if app.config.get("DEMO_USERS"):
        for e, name, role in DEMO_ACCOUNTS:
            _upsert(e, name, role, DEMO_PASSWORD, reset_password=False)
    db.session.commit()
