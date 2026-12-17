# auth.py - sign-up, login and "who is this?" helpers.
# Passwords are stored only as salted hashes (werkzeug). A login returns a signed token
# that the browser sends back in the Authorization header. No secrets live in the code.
import os
import re
import time

from flask import current_app, request
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from werkzeug.security import check_password_hash, generate_password_hash

from models import User

BASE = os.path.dirname(os.path.abspath(__file__))
TOKEN_DAYS = 7
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_failures = {}          # (email, ip) -> [timestamps of recent failed logins]
MAX_FAILS, WINDOW = 5, 600


def load_secret_key():
    """SECRET_KEY from the environment, else a random key kept in backend/.secret_key (git-ignored)."""
    key = os.environ.get("SECRET_KEY")
    if key:
        return key
    path = os.path.join(BASE, ".secret_key")
    try:
        with open(path, encoding="utf-8") as f:
            return f.read().strip()
    except OSError:
        key = os.urandom(32).hex()
        try:
            with open(path, "w", encoding="utf-8") as f:
                f.write(key)
        except OSError:
            pass            # read-only disk: key lasts until restart
        return key


def _serializer():
    return URLSafeTimedSerializer(current_app.config["SECRET_KEY"], salt="smart-attock-auth")


def make_token(user):
    return _serializer().dumps({"uid": user.id})


def current_user():
    """The logged-in User for this request, or None (guest)."""
    header = request.headers.get("Authorization", "")
    if not header.startswith("Bearer "):
        return None
    try:
        data = _serializer().loads(header[7:].strip(), max_age=TOKEN_DAYS * 86400)
    except (BadSignature, SignatureExpired):
        return None
    from models import db
    return db.session.get(User, data.get("uid"))


def validate_signup(name, email, password):
    """Returns an error message, or None when the details are fine."""
    if not 2 <= len(name) <= 80:
        return "Please enter your name (2 to 80 characters)."
    if not EMAIL_RE.match(email) or len(email) > 120:
        return "Please enter a valid email address."
    if len(password) < 8:
        return "Password must be at least 8 characters."
    if len(password) > 128:
        return "Password is too long."
    if password.lower() in {"password", "12345678", "123456789", "qwertyui"} or password.lower() == email.split("@")[0]:
        return "That password is too easy to guess. Please choose another."
    return None


def hash_password(password):
    return generate_password_hash(password)


def password_ok(user, password):
    return check_password_hash(user.password_hash, password)


def too_many_failures(email):
    key = (email, request.remote_addr)
    now = time.time()
    recent = [t for t in _failures.get(key, []) if now - t < WINDOW]
    _failures[key] = recent
    return len(recent) >= MAX_FAILS


def record_failure(email):
    _failures.setdefault((email, request.remote_addr), []).append(time.time())


def clear_failures(email):
    _failures.pop((email, request.remote_addr), None)