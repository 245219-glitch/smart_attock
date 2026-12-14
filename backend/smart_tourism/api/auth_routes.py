"""auth_routes.py - sign up, sign in, sign out and the signed-in user's own account."""
from flask import Blueprint, current_app, jsonify, request

from .. import auth
from ..auth import (DEMO_ACCOUNTS, DEMO_PASSWORD, PERMISSIONS, GoogleTokenError, check_password, clean_email,
                    clean_name, current_user, hash_password, login_user, logout_user, password_problem, require,
                    role_of, throttle)
from ..extensions import db
from ..models import Trip, User
from .helpers import body_json, client_id, error, get_planner

bp = Blueprint("auth", __name__, url_prefix="/api/auth")

ACCOUNT_TYPES = [
    {"key": "traveler", "label": "Traveler", "self_signup": True,
     "text": "Plan day trips, keep them on your account on any device and rate the plans."},
    {"key": "guide", "label": "Local guide", "self_signup": True, "needs_approval": True,
     "text": "Everything a traveler can do, plus keep place hours and descriptions up to date. "
             "An admin approves guide accounts."},
    {"key": "admin", "label": "Admin", "self_signup": False,
     "text": "Manages users and roles, approves guides and reads visitor feedback. Created by the site owner."},
]


def me_json(user):
    if user is None:
        return {"user": None, "role": "guest", "permissions": []}
    return {"user": user.to_dict(private=True), "role": user.role,
            "permissions": sorted(PERMISSIONS.get(user.role, set()))}


def claim_browser_trips(user):
    """Trips saved as a guest in this browser move to the account that just signed in."""
    cid = client_id()
    if cid is None:
        return 0
    n = Trip.query.filter_by(owner=cid, user_id=None).update({"user_id": user.id})
    return n


@bp.get("/config")
def config():
    out = {"account_types": ACCOUNT_TYPES, "demo_accounts": [],
           "google_client_id": current_app.config.get("GOOGLE_CLIENT_ID") or None}
    if current_app.config.get("DEMO_USERS"):
        out["demo_accounts"] = [{"email": e, "name": n, "role": r, "password": DEMO_PASSWORD}
                                for e, n, r in DEMO_ACCOUNTS]
    return jsonify(out)


@bp.get("/me")
def me():
    return jsonify(me_json(current_user()))


@bp.post("/register")
def register():
    b = body_json()
    name, email, pw = clean_name(b.get("name")), clean_email(b.get("email")), b.get("password")
    account_type = b.get("account_type", "traveler")
    if name is None:
        return error("Please enter your name.")
    if email is None:
        return error("Please enter a valid email address.")
    if account_type not in ("traveler", "guide"):
        return error("You can sign up as a traveler or a local guide.")
    problem = password_problem(pw)
    if problem:
        return error(problem)
    if User.query.filter_by(email=email).first() is not None:
        return error("An account with this email already exists. Try signing in.", 409)
    user = User(email=email, name=name, password_hash=hash_password(pw), role="traveler")
    if account_type == "guide":
        user.guide_status = "pending"
        user.guide_note = str(b.get("guide_note") or "").strip()[:300]
    db.session.add(user)
    db.session.flush()
    login_user(user)
    claimed = claim_browser_trips(user)
    db.session.commit()
    return jsonify({"ok": True, **me_json(user), "claimed_trips": claimed}), 201


@bp.post("/login")
def login():
    b = body_json()
    email, pw = clean_email(b.get("email")), b.get("password")
    key = (request.remote_addr or "?", email or "")
    if throttle.blocked(key):
        return error("Too many failed attempts. Please wait 15 minutes and try again.", 429)
    user = User.query.filter_by(email=email).first() if email else None
    if user is not None and not user.password_hash and user.google_sub:
        return error("This account signs in with Google. Use the Google button.", 400)
    if user is None or not isinstance(pw, str) or not check_password(user, pw):
        throttle.fail(key)
        return error("Email or password is incorrect.", 401)
    if not user.active:
        return error("This account has been disabled. Contact the site admin.", 403)
    throttle.clear(key)
    login_user(user)
    claimed = claim_browser_trips(user)
    db.session.commit()
    return jsonify({"ok": True, **me_json(user), "claimed_trips": claimed})


@bp.post("/logout")
def logout():
    logout_user()
    return jsonify({"ok": True, **me_json(None)})


@bp.patch("/me")
@require("profile")
def update_me():
    user, b = current_user(), body_json()
    if "name" in b:
        name = clean_name(b["name"])
        if name is None:
            return error("Name cannot be empty.")
        user.name = name
    if "home_start" in b:
        start = str(b["home_start"] or "")
        if start and start not in {s["name"] for s in get_planner().get_setup()["starts"]}:
            return error("Unknown starting point.")
        user.home_start = start
    db.session.commit()
    return jsonify({"ok": True, **me_json(user)})


@bp.post("/password")
@require("profile")
def change_password():
    """Change the password, or set a first one on an account made with Google."""
    user, b = current_user(), body_json()
    if user.password_hash and not check_password(user, b.get("current")):
        return error("Your current password is not correct.", 403)
    problem = password_problem(b.get("new"))
    if problem:
        return error(problem)
    user.password_hash = hash_password(b["new"])
    user.session_version += 1          # signs out every other device
    login_user(user)                   # ...but keeps this one signed in
    db.session.commit()
    return jsonify({"ok": True})


@bp.post("/logout-everywhere")
@require("profile")
def logout_everywhere():
    user = current_user()
    user.session_version += 1
    db.session.commit()
    logout_user()
    return jsonify({"ok": True, **me_json(None)})


@bp.post("/guide-request")
@require("profile")
def guide_request():
    user = current_user()
    if role_of(user) != "traveler":
        return error("Only traveler accounts can apply to become a guide.")
    if user.guide_status == "pending":
        return error("Your guide application is already waiting for an admin.")
    user.guide_status = "pending"
    user.guide_note = str(body_json().get("note") or "").strip()[:300]
    db.session.commit()
    return jsonify({"ok": True, **me_json(user)})


# ------------------------------------------------------------------ Sign in with Google
def _google_claims():
    """Verified claims of the Google ID token in the request body, or an error response."""
    client_id = current_app.config.get("GOOGLE_CLIENT_ID")
    if not client_id:
        return None, error("Sign in with Google is not set up on this server.", 404)
    credential = body_json().get("credential")
    if not isinstance(credential, str) or not 20 < len(credential) < 4096:
        return None, error("Missing Google credential.")
    try:
        return auth.verify_google_token(credential, client_id), None
    except GoogleTokenError as e:
        return None, error(str(e), 401)


@bp.post("/google")
def google_sign_in():
    """Signs in with Google, creating a traveler (or guide applicant) account the first time.

    An existing password account with the same email is NOT linked automatically: emails are not
    verified at password sign-up, so auto-linking would let someone who pre-registered a victim's
    email take over the account. The owner signs in with the password and connects Google instead."""
    claims, err = _google_claims()
    if err:
        return err
    sub, email = str(claims["sub"]), clean_email(claims["email"])
    if email is None:
        return error("Your Google account's email address is not supported.")
    picture = str(claims.get("picture") or "")[:500]

    user, created = User.query.filter_by(google_sub=sub).first(), False
    if user is None:
        if User.query.filter_by(email=email).first() is not None:
            return error("An account with this email already exists. Sign in with your password, then "
                         "connect Google from My account.", 409)
        b = body_json()
        name = clean_name(claims.get("name")) or clean_name(email.split("@")[0]) or "Traveler"
        user = User(email=email, name=name, password_hash="", google_sub=sub, avatar_url=picture, role="traveler")
        if b.get("account_type") == "guide":
            user.guide_status = "pending"
            user.guide_note = str(b.get("guide_note") or "").strip()[:300]
        db.session.add(user)
        db.session.flush()
        created = True
    elif not user.active:
        return error("This account has been disabled. Contact the site admin.", 403)
    elif picture:
        user.avatar_url = picture
    login_user(user)
    claimed = claim_browser_trips(user)
    db.session.commit()
    return jsonify({"ok": True, **me_json(user), "claimed_trips": claimed, "created": created}), 201 if created else 200


@bp.post("/google/link")
@require("profile")
def google_link():
    user = current_user()
    claims, err = _google_claims()
    if err:
        return err
    sub = str(claims["sub"])
    other = User.query.filter_by(google_sub=sub).first()
    if other is not None and other.id != user.id:
        return error("That Google account is already connected to another account.", 409)
    user.google_sub = sub
    if not user.avatar_url:
        user.avatar_url = str(claims.get("picture") or "")[:500]
    db.session.commit()
    return jsonify({"ok": True, **me_json(user)})


@bp.post("/google/unlink")
@require("profile")
def google_unlink():
    user = current_user()
    if not user.password_hash:
        return error("Set a password first, or you would have no way to sign in.")
    user.google_sub = None
    db.session.commit()
    return jsonify({"ok": True, **me_json(user)})
