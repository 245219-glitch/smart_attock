"""Accounts: sign-up, sign-in, sessions, roles and what each role may do."""
import pytest

REQ = {"start": "Attock City", "places": ["Attock Fort", "Kund Park"], "depart": "09:00", "hours": 6,
       "interests": ["history"]}
PW = "river-meets-indus"


def signup(client, email, name="Test User", account_type="traveler", pw=PW, headers=None, **extra):
    return client.post("/api/auth/register", json={"name": name, "email": email, "password": pw,
                                                   "account_type": account_type, **extra}, headers=headers)


def login(client, email, pw=PW, **kw):
    return client.post("/api/auth/login", json={"email": email, "password": pw}, **kw)


@pytest.fixture()
def admin_client(app):
    """A client signed in as an admin (promoted directly in the database)."""
    from smart_tourism.extensions import db
    from smart_tourism.models import User
    c = app.test_client()
    signup(c, "boss@example.com", "Boss")
    with app.app_context():
        u = User.query.filter_by(email="boss@example.com").first()
        u.role = "admin"
        db.session.commit()
    return c


def test_guest_me(client):
    out = client.get("/api/auth/me").get_json()
    assert out["user"] is None and out["role"] == "guest" and out["permissions"] == []


def test_register_login_logout(client, app):
    r = signup(client, "  Ayesha@Example.com ", "Ayesha")
    assert r.status_code == 201
    out = r.get_json()
    assert out["role"] == "traveler" and out["user"]["email"] == "ayesha@example.com"
    assert "password_hash" not in out["user"]
    assert client.get("/api/auth/me").get_json()["user"]["name"] == "Ayesha"
    cookie = r.headers.get("Set-Cookie", "")
    assert "HttpOnly" in cookie and "SameSite=Lax" in cookie

    client.post("/api/auth/logout", json={})
    assert client.get("/api/auth/me").get_json()["user"] is None
    assert login(client, "ayesha@example.com", "wrong-password").status_code == 401
    assert login(client, "AYESHA@example.com").status_code == 200
    assert client.get("/api/auth/me").get_json()["role"] == "traveler"

    from smart_tourism.models import User
    with app.app_context():
        assert User.query.first().password_hash != PW               # stored hashed


@pytest.mark.parametrize("body,msg", [
    ({"name": "", "email": "a@example.com", "password": PW}, "name"),
    ({"name": "A", "email": "not-an-email", "password": PW}, "email"),
    ({"name": "A", "email": "a@example.com", "password": "short"}, "8 characters"),
    ({"name": "A", "email": "a@example.com", "password": "aaaaaaaaaa"}, "guess"),
    ({"name": "A", "email": "a@example.com", "password": PW, "account_type": "admin"}, "traveler or a local guide"),
])
def test_register_validation(client, body, msg):
    r = client.post("/api/auth/register", json=body)
    assert r.status_code == 400 and msg in r.get_json()["error"]


def test_duplicate_email(client):
    assert signup(client, "dup@example.com").status_code == 201
    assert signup(client, "DUP@example.com").status_code == 409


def test_login_throttle(client):
    signup(client, "slow@example.com")
    client.post("/api/auth/logout", json={})
    from smart_tourism.auth import throttle
    throttle.fails.clear()
    for _ in range(8):
        assert login(client, "slow@example.com", "nope-nope-nope").status_code == 401
    assert login(client, "slow@example.com").status_code == 429       # even the right password waits
    throttle.fails.clear()


def test_guide_signup_needs_admin_approval(client, admin_client):
    out = signup(client, "guide@example.com", "Guide", account_type="guide", guide_note="Taxila tour guide").get_json()
    assert out["role"] == "traveler" and out["user"]["guide_status"] == "pending"
    assert client.put("/api/places/Kund Park", json={"visit_minutes": 40}).status_code == 403

    pending = admin_client.get("/api/admin/users?pending=1").get_json()
    assert [u["email"] for u in pending] == ["guide@example.com"]
    uid = pending[0]["id"]
    r = admin_client.patch(f"/api/admin/users/{uid}", json={"guide_decision": "approve"})
    assert r.status_code == 200 and r.get_json()["user"]["role"] == "guide"

    # the guide's existing session picks up the new role straight away
    r = client.put("/api/places/Kund Park", json={"visit_minutes": 40})
    assert r.status_code == 200 and r.get_json()["place"]["visit_minutes"] == 40
    edits = admin_client.get("/api/admin/overview").get_json()["recent_edits"]
    assert edits[0]["place"] == "Kund Park" and edits[0]["by"] == "Guide"
    assert edits[0]["changes"]["visit_minutes"][1] == 40
    # guides still cannot manage users or read feedback
    assert client.get("/api/admin/users").status_code == 403
    assert client.get("/api/feedback").status_code == 403


def test_traveler_can_apply_to_be_guide(client):
    signup(client, "t@example.com")
    r = client.post("/api/auth/guide-request", json={"note": "I live in Attock"})
    assert r.status_code == 200 and r.get_json()["user"]["guide_status"] == "pending"
    assert client.post("/api/auth/guide-request", json={}).status_code == 400   # already pending


def test_permissions_by_role(client, admin_client):
    # guest
    assert client.get("/api/admin/users").status_code == 401
    assert client.post("/api/plan", json=REQ).status_code == 200            # planning stays open to everyone
    # traveler
    signup(client, "trav@example.com")
    assert client.get("/api/admin/users").status_code == 403
    assert client.get("/api/admin/overview").status_code == 403
    assert client.put("/api/places/Kund Park", json={"visit_minutes": 30}).status_code == 403
    # admin
    assert admin_client.get("/api/admin/users").status_code == 200
    assert admin_client.get("/api/feedback").status_code == 200
    ov = admin_client.get("/api/admin/overview").get_json()
    assert ov["users"]["admin"] == 1 and ov["users"]["traveler"] == 1


def test_admin_user_management_rules(client, admin_client):
    signup(client, "u@example.com")
    users = {u["email"]: u for u in admin_client.get("/api/admin/users").get_json()}
    me, other = users["boss@example.com"]["id"], users["u@example.com"]["id"]

    assert admin_client.patch(f"/api/admin/users/{me}", json={"role": "traveler"}).status_code == 400
    assert admin_client.patch(f"/api/admin/users/{me}", json={"active": False}).status_code == 400
    assert admin_client.patch(f"/api/admin/users/{other}", json={"role": "king"}).status_code == 400

    # disabling a user signs them out and blocks sign-in
    assert admin_client.patch(f"/api/admin/users/{other}", json={"active": False}).status_code == 200
    assert client.get("/api/auth/me").get_json()["user"] is None
    assert login(client, "u@example.com").status_code == 403
    admin_client.patch(f"/api/admin/users/{other}", json={"active": True, "role": "admin"})
    # with two admins, the first may now be demoted by the second
    assert login(client, "u@example.com").status_code == 200
    assert client.patch(f"/api/admin/users/{me}", json={"role": "guide"}).get_json()["user"]["role"] == "guide"
    assert admin_client.get("/api/admin/users").status_code == 403


def test_trips_follow_the_account(client, app):
    browser = {"X-Client-Id": "client-aaaaaaaa"}
    client.post("/api/trips", json={"title": "Guest trip", "request": REQ}, headers=browser)
    out = signup(client, "keeper@example.com", headers=browser).get_json()
    assert out["claimed_trips"] == 1
    client.post("/api/trips", json={"title": "Account trip", "request": REQ}, headers=browser)
    assert len(client.get("/api/trips", headers=browser).get_json()) == 2

    # another device, same account: same trips; signed out on that device: none
    other = app.test_client()
    login(other, "keeper@example.com", headers={"X-Client-Id": "client-bbbbbbbb"})
    trips = other.get("/api/trips").get_json()
    assert {t["title"] for t in trips} == {"Guest trip", "Account trip"}
    other.post("/api/auth/logout", json={})
    assert other.get("/api/trips", headers={"X-Client-Id": "client-aaaaaaaa"}).get_json() == []
    assert other.get(f"/api/trips/{trips[0]['id']}", headers={"X-Client-Id": "client-aaaaaaaa"}).status_code == 404


def test_password_change_signs_out_other_devices(client, app):
    signup(client, "pw@example.com")
    phone = app.test_client()
    login(phone, "pw@example.com")
    assert client.post("/api/auth/password", json={"current": "bad", "new": "new-password-1"}).status_code == 403
    assert client.post("/api/auth/password", json={"current": PW, "new": "new-password-1"}).status_code == 200
    assert client.get("/api/auth/me").get_json()["user"] is not None          # this device stays in
    assert phone.get("/api/auth/me").get_json()["user"] is None               # the other is signed out
    assert login(phone, "pw@example.com", "new-password-1").status_code == 200


def test_profile_update(client):
    assert client.patch("/api/auth/me", json={"name": "X"}).status_code == 401
    signup(client, "p@example.com")
    out = client.patch("/api/auth/me", json={"name": "  New   Name ", "home_start": "Wah Cantt"}).get_json()
    assert out["user"]["name"] == "New Name" and out["user"]["home_start"] == "Wah Cantt"
    assert client.patch("/api/auth/me", json={"home_start": "Mars"}).status_code == 400


def test_cross_site_request_with_cookie_is_blocked(client):
    signup(client, "csrf@example.com")
    r = client.post("/api/auth/logout", headers={"Origin": "https://evil.example"})
    assert r.status_code == 403
    r = client.post("/api/auth/logout", data="x", content_type="text/plain")
    assert r.status_code == 403
    assert client.post("/api/auth/logout", json={}).status_code == 200


def test_demo_accounts_and_env_admin(tmp_path):
    from smart_tourism import create_app
    app = create_app({"SQLALCHEMY_DATABASE_URI": "sqlite:///" + str(tmp_path / "d.db"), "DEMO_USERS": True,
                      "ADMIN_EMAIL": "owner@example.com", "ADMIN_PASSWORD": "owner-password-9"})
    c = app.test_client()
    cfg = c.get("/api/auth/config").get_json()
    assert [a["role"] for a in cfg["demo_accounts"]] == ["traveler", "guide", "admin"]
    assert login(c, "guide@example.com", cfg["demo_accounts"][0]["password"]).get_json()["role"] == "guide"
    assert login(c, "owner@example.com", "owner-password-9").get_json()["role"] == "admin"
    # the generated secret key is stored, so a restart keeps people signed in
    again = create_app({"SQLALCHEMY_DATABASE_URI": "sqlite:///" + str(tmp_path / "d.db")})
    assert again.config["SECRET_KEY"] == app.config["SECRET_KEY"]


def test_no_demo_accounts_by_default(client):
    assert client.get("/api/auth/config").get_json()["demo_accounts"] == []
    assert login(client, "admin@example.com", "demo-pass-2026").status_code == 401


def test_old_database_is_migrated(tmp_path):
    """A database from the previous version (trips without user_id) is upgraded in place."""
    import sqlite3
    db_file = tmp_path / "old.db"
    con = sqlite3.connect(db_file)
    con.execute("CREATE TABLE trips (id INTEGER PRIMARY KEY, owner VARCHAR(64) NOT NULL, title VARCHAR(120) NOT NULL,"
                " request_json TEXT NOT NULL, plan_json TEXT NOT NULL, created_at DATETIME)")
    con.execute("INSERT INTO trips (owner, title, request_json, plan_json, created_at) VALUES ('client-aaaaaaaa', 'Old', '{}',"
                " '{\"summary\": {}, \"stops\": []}', '2026-01-01 10:00:00')")
    con.commit()
    con.close()
    from smart_tourism import create_app
    c = create_app({"SQLALCHEMY_DATABASE_URI": "sqlite:///" + str(db_file)}).test_client()
    assert [t["title"] for t in c.get("/api/trips", headers={"X-Client-Id": "client-aaaaaaaa"}).get_json()] == ["Old"]
