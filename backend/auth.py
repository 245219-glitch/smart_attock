# auth.py - sign-up, login and "who is this?" helpers.
# Passwords are stored only as salted hashes (werkzeug). A login returns a signed token
# that the browser sends back in the Authorization header. No secrets live in the code.
# Google sign-in: the browser gets an ID token from Google and we check its signature,
# audience and expiry here. The browser is never trusted to say who the user is.
import hashlib
import os
import re
import time

from flask import current_app, request
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from werkzeug.security import check_password_hash, generate_password_hash

from models import User, db

BASE = os.path.dirname(os.path.abspath(__file__))
TOKEN_DAYS = 7
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_failures = {}          # (email, ip) -> [timestamps of recent failed logins]
MAX_FAILS, MAX_FAILS_PER_IP, WINDOW = 5, 30, 600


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
            with open(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w", encoding="utf-8") as f:
                f.write(key)
        except OSError:
            pass            # read-only disk: key lasts until restart
        return key


def _serializer():
    return URLSafeTimedSerializer(current_app.config["SECRET_KEY"], salt="smart-attock-auth")


def make_token(user):
    return _serializer().dumps({"uid": user.id, "v": user.token_version or 0})


def current_user():
    """The logged-in User for this request, or None (guest)."""
    header = request.headers.get("Authorization", "")
    if not header.startswith("Bearer "):
        return None
    try:
        data = _serializer().loads(header[7:].strip(), max_age=TOKEN_DAYS * 86400)
    except (BadSignature, SignatureExpired):
        return None
    user = db.session.get(User, data.get("uid"))
    if user is None or data.get("v", 0) != (user.token_version or 0):
        return None                      # signed out everywhere since this token was made
    return user


def guest_key():
    """Each guest browser sends its own random id, so guests cannot see each other's trips.
    Only a hash is stored. None when the header is missing or malformed."""
    raw = request.headers.get("X-Guest-Id", "")
    if not re.fullmatch(r"[A-Za-z0-9-]{16,64}", raw):
        return None
    return hashlib.sha256(raw.encode()).hexdigest()


def validate_signup(name, email, password):
    """Returns (code, message), or None when the details are fine."""
    if not 2 <= len(name) <= 80:
        return "bad_name", "Please enter your name (2 to 80 characters)."
    if not EMAIL_RE.match(email) or len(email) > 120:
        return "bad_email", "Please enter a valid email address."
    if len(password) < 8:
        return "short_password", "Password must be at least 8 characters."
    if len(password) > 128:
        return "long_password", "Password is too long."
    if password.lower() in {"password", "12345678", "123456789", "qwertyui"} or password.lower() == email.split("@")[0]:
        return "weak_password", "That password is too easy to guess. Please choose another."
    return None


def hash_password(password):
    return generate_password_hash(password)


_DUMMY_HASH = generate_password_hash("no-such-account")


def password_ok(user, password):
    """Always does the same amount of work, so response time does not reveal which emails exist."""
    stored = user.password_hash if user and user.password_hash else None
    matches = check_password_hash(stored or _DUMMY_HASH, password)
    return bool(stored) and matches


def _recent(key, now):
    recent = [t for t in _failures.get(key, []) if now - t < WINDOW]
    if recent:
        _failures[key] = recent
    else:
        _failures.pop(key, None)
    return len(recent)


def too_many_failures(email):
    now, ip = time.time(), request.remote_addr
    return _recent((email, ip), now) >= MAX_FAILS or _recent(("*", ip), now) >= MAX_FAILS_PER_IP


def record_failure(email):
    now, ip = time.time(), request.remote_addr
    if len(_failures) > 5000:               # forget old entries so memory cannot grow forever
        for key in list(_failures):
            _recent(key, now)
    for key in ((email, ip), ("*", ip)):
        _failures.setdefault(key, []).append(now)


def clear_failures(email):
    _failures.pop((email, request.remote_addr), None)


# ---------------------------------------------------------------- Google
class GoogleError(Exception):
    def __init__(self, code, message, status=401):
        super().__init__(message)
        self.code, self.status = code, status


def google_client_id():
    return os.environ.get("GOOGLE_CLIENT_ID", "").strip()


def verify_google_token(credential):
    """Checks signature, audience, issuer and expiry with Google's own library. Returns the claims."""
    from google.auth.exceptions import GoogleAuthError, TransportError
    from google.auth.transport.requests import Request
    from google.oauth2 import id_token
    try:
        return id_token.verify_oauth2_token(credential, Request(), google_client_id(), clock_skew_in_seconds=10)
    except TransportError:
        raise GoogleError("google_offline", "Could not reach Google to check the sign-in. Try again.", 503)
    except (ValueError, GoogleAuthError):
        raise GoogleError("google_failed", "Google sign-in could not be verified. Please try again.")


def google_user(claims):
    """The account for a verified Google identity: found, linked or created.
    Returns (user, password_removed)."""
    sub, email = str(claims.get("sub") or ""), str(claims.get("email") or "").strip().lower()
    if not sub or not email or claims.get("email_verified") is not True:
        raise GoogleError("google_unverified", "This Google account has no verified email address.")
    user = User.query.filter_by(google_sub=sub).first()
    if user:
        return user, False

    user = User.query.filter_by(email=email).first()
    if user:
        # Google vouches for the owner only for Gmail and Workspace addresses.
        if user.google_sub or not (email.endswith("@gmail.com") or claims.get("hd")):
            raise GoogleError("google_conflict", "An account with this email already exists. Log in with your password.", 409)
        # Our own sign-up never checked who owns the address, so whoever set that password
        # might be someone else. The proven owner takes over: the old password and sessions stop working.
        removed = bool(user.password_hash)
        user.google_sub, user.password_hash = sub, ""
        user.token_version = (user.token_version or 0) + 1
        db.session.commit()
        return user, removed

    name = (str(claims.get("name") or "").strip() or email.split("@")[0])[:80]
    user = User(name=name, email=email, password_hash="", google_sub=sub)
    db.session.add(user)
    db.session.commit()
    return user, False
