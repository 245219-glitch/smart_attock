# test_auth.py - accounts, login and who can see which trips
import uuid


def signup(client, password="goodpass123", name="Test User"):
    email = f"{uuid.uuid4().hex[:10]}@example.com"
    r = client.post("/api/auth/register", json={"name": name, "email": email, "password": password})
    return email, r


def bearer(token):
    return {"Authorization": f"Bearer {token}"}


PLAN_BODY = {"start": "Attock City", "depart": "09:00", "hours": 8, "interests": ["history"], "places": ["Attock Fort"]}


def make_plan(client):
    return client.post("/api/plan", json=PLAN_BODY).json["plan"]


def test_register_then_me(client):
    email, r = signup(client)
    assert r.status_code == 201 and r.json["user"]["email"] == email
    assert "password" not in str(r.json).lower().replace("password_hash", "")
    me = client.get("/api/auth/me", headers=bearer(r.json["token"]))
    assert me.status_code == 200 and me.json["user"]["email"] == email


def test_register_validation(client):
    assert signup(client, password="short")[1].status_code == 400
    assert signup(client, password="password")[1].status_code == 400
    assert signup(client, name="A")[1].status_code == 400
    r = client.post("/api/auth/register", json={"name": "Ok Name", "email": "not-an-email", "password": "goodpass123"})
    assert r.status_code == 400


def test_duplicate_email_rejected(client):
    email, _ = signup(client)
    r = client.post("/api/auth/register", json={"name": "Again", "email": email.upper(), "password": "goodpass123"})
    assert r.status_code == 409


def test_login_ok_and_wrong_password(client):
    email, _ = signup(client)
    ok = client.post("/api/auth/login", json={"email": email, "password": "goodpass123"})
    assert ok.status_code == 200 and ok.json["token"]
    bad = client.post("/api/auth/login", json={"email": email, "password": "nope-nope"})
    assert bad.status_code == 401 and bad.json["error"] == "Wrong email or password."
    unknown = client.post("/api/auth/login", json={"email": "ghost@example.com", "password": "whatever1"})
    assert unknown.status_code == 401 and unknown.json["error"] == bad.json["error"]   # same message: no account probing


def test_login_is_throttled_after_repeated_failures(client):
    email, _ = signup(client)
    codes = [client.post("/api/auth/login", json={"email": email, "password": "wrongwrong"}).status_code for _ in range(6)]
    assert codes[:5] == [401] * 5 and codes[5] == 429


def test_bad_or_missing_token_is_a_guest(client):
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/auth/me", headers=bearer("garbage")).status_code == 401


def test_trips_are_private_to_each_user(client):
    _, a = signup(client)
    _, b = signup(client)
    ha, hb = bearer(a.json["token"]), bearer(b.json["token"])
    plan = make_plan(client)
    saved = client.post("/api/trips", json={"title": "A's trip", "request": PLAN_BODY, "plan": plan}, headers=ha)
    assert saved.status_code == 201
    tid = saved.json["trip"]["id"]
    assert [t["id"] for t in client.get("/api/trips", headers=ha).json] == [tid]
    assert client.get("/api/trips", headers=hb).json == []
    assert tid not in [t["id"] for t in client.get("/api/trips").json]          # guests do not see it either
    assert client.get(f"/api/trips/{tid}", headers=hb).status_code == 404
    assert client.delete(f"/api/trips/{tid}", headers=hb).status_code == 404
    assert client.delete(f"/api/trips/{tid}", headers=ha).status_code == 200


def make_admin(email):
    from app import app
    from models import User, db
    with app.app_context():
        User.query.filter_by(email=email).first().is_admin = True
        db.session.commit()


def test_editing_places_needs_an_admin(client):
    url = "/api/places/Attock%20Fort"
    assert client.put(url, json={"visit_minutes": 60}).status_code == 401
    email, reg = signup(client)
    h = bearer(reg.json["token"])
    assert client.put(url, json={"visit_minutes": 60}, headers=h).status_code == 403    # ordinary account
    make_admin(email)
    assert client.put(url, json={"visit_minutes": 60}, headers=h).status_code == 200


def test_bad_place_values_are_refused_and_not_saved(client):
    email, reg = signup(client)
    make_admin(email)
    h, url = bearer(reg.json["token"]), "/api/places/Attock%20Fort"
    for bad in ({"open": "abc"}, {"open": "25:00"}, {"visit_minutes": "x"}, {"visit_minutes": 0},
                {"open": "17:00", "close": "09:00"}, {"tags": ["nonsense"]}, {"tags": "history"},
                {"description": 5}):
        assert client.put(url, json=bad, headers=h).status_code == 400, bad
    fort = next(p for p in client.get("/api/places").json if p["name"] == "Attock Fort")
    assert fort["open"] == "09:00" and fort["tags"] == ["history", "photography"]


def test_feedback_list_is_for_admins_only(client):
    assert client.get("/api/feedback").status_code == 401
    _, reg = signup(client)
    assert client.get("/api/feedback", headers=bearer(reg.json["token"])).status_code == 403


# ---------- guests ----------
def test_guests_cannot_see_or_delete_each_others_trips(client):
    a, b = {"X-Guest-Id": uuid.uuid4().hex}, {"X-Guest-Id": uuid.uuid4().hex}
    tid = client.post("/api/trips", json={"request": PLAN_BODY}, headers=a).json["trip"]["id"]
    assert [t["id"] for t in client.get("/api/trips", headers=a).json] == [tid]
    assert client.get("/api/trips", headers=b).json == [] and client.get("/api/trips").json == []
    assert client.delete(f"/api/trips/{tid}", headers=b).status_code == 404


def test_guest_trips_move_into_the_account(client):
    guest = {"X-Guest-Id": uuid.uuid4().hex}
    tid = client.post("/api/trips", json={"request": PLAN_BODY}, headers=guest).json["trip"]["id"]
    r = client.post("/api/auth/register", headers=guest,
                    json={"name": "Was Guest", "email": f"{uuid.uuid4().hex}@example.com", "password": "goodpass123"})
    assert [t["id"] for t in client.get("/api/trips", headers=bearer(r.json["token"])).json] == [tid]
    assert client.get("/api/trips", headers=guest).json == []


def test_logout_everywhere_stops_old_tokens(client):
    _, reg = signup(client)
    h = bearer(reg.json["token"])
    assert client.post("/api/auth/logout-all", headers=h).status_code == 200
    assert client.get("/api/auth/me", headers=h).status_code == 401


# ---------- Google sign-in (Google itself is replaced by a stand-in) ----------
def google(client, monkeypatch, **claims):
    import auth
    base = {"sub": uuid.uuid4().hex, "email": f"{uuid.uuid4().hex}@gmail.com", "email_verified": True, "name": "G User"}
    monkeypatch.setattr(auth, "verify_google_token", lambda credential: {**base, **claims})
    return client.post("/api/auth/google", json={"credential": "token"})


def test_google_creates_an_account_then_finds_it_again(client, monkeypatch):
    sub, email = uuid.uuid4().hex, f"{uuid.uuid4().hex}@gmail.com"
    first = google(client, monkeypatch, sub=sub, email=email)
    assert first.status_code == 200 and first.json["user"]["google"] is True
    again = google(client, monkeypatch, sub=sub, email="changed@gmail.com")     # sub decides, not email
    assert again.json["user"]["id"] == first.json["user"]["id"]
    # an account without a password can never be opened with one
    assert client.post("/api/auth/login", json={"email": email, "password": ""}).status_code == 401


def test_google_takes_over_a_squatted_email(client, monkeypatch):
    email = f"{uuid.uuid4().hex}@gmail.com"
    squatter = client.post("/api/auth/register", json={"name": "Squatter", "email": email, "password": "goodpass123"})
    r = google(client, monkeypatch, email=email)
    assert r.status_code == 200 and r.json["password_removed"] is True
    assert client.post("/api/auth/login", json={"email": email, "password": "goodpass123"}).status_code == 401
    assert client.get("/api/auth/me", headers=bearer(squatter.json["token"])).status_code == 401


def test_google_refuses_unverified_and_unproven_emails(client, monkeypatch):
    assert google(client, monkeypatch, email_verified=False).status_code == 401
    email, _ = signup(client)                                    # example.com: Google cannot vouch for the owner
    assert google(client, monkeypatch, email=email).status_code == 409


def test_a_forged_google_token_is_refused(client):
    r = client.post("/api/auth/google", json={"credential": "not.a.token"})
    assert r.status_code in (401, 503)                           # 503 when the test machine is offline


def test_google_is_off_without_a_client_id(client, monkeypatch):
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "")
    assert client.get("/api/auth/config").json["google_client_id"] is None
    assert client.post("/api/auth/google", json={"credential": "x"}).status_code == 503


def test_old_database_gets_user_id_column(tmp_path):
    import sqlite3
    import sys
    path = tmp_path / "old.db"
    con = sqlite3.connect(path)
    con.execute("CREATE TABLE trips (id INTEGER PRIMARY KEY, title TEXT, request_json TEXT, plan_json TEXT, created_at TEXT)")
    con.commit(); con.close()
    from flask import Flask
    from sqlalchemy import inspect
    from models import db
    app_ = Flask("migrate-test")
    app_.config["SQLALCHEMY_DATABASE_URI"] = "sqlite:///" + str(path)
    db.init_app(app_)
    with app_.app_context():
        import app as main
        main.upgrade_database()
        assert "user_id" in {c["name"] for c in inspect(db.engine).get_columns("trips")}
