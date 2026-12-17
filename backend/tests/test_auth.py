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


def test_editing_places_needs_login(client):
    r = client.put("/api/places/Attock%20Fort", json={"visit_minutes": 60})
    assert r.status_code == 401
    _, reg = signup(client)
    ok = client.put("/api/places/Attock%20Fort", json={"visit_minutes": 60}, headers=bearer(reg.json["token"]))
    assert ok.status_code == 200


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