"""Sign in with Google. Google's token check is replaced by a fake; the real one
(google-auth: signature, audience, issuer, expiry) is covered by that library."""
import pytest

from smart_tourism import auth

CLIENT_ID = "test-client.apps.googleusercontent.com"
PW = "river-meets-indus"
TOKENS = {
    "tok-ayesha-000000000000": {"sub": "111", "email": "Ayesha@gmail.com", "email_verified": True, "name": "Ayesha Khan",
                                "picture": "https://lh3.googleusercontent.com/a/x", "iss": "accounts.google.com"},
    "tok-bilal-0000000000000": {"sub": "222", "email": "bilal@gmail.com", "email_verified": True, "name": "Bilal",
                                "iss": "https://accounts.google.com"},
    "tok-taken-0000000000000": {"sub": "333", "email": "taken@example.com", "email_verified": True, "name": "X",
                                "iss": "accounts.google.com"},
}


def fake_verify(credential, client_id):
    assert client_id == CLIENT_ID
    if credential not in TOKENS:
        raise auth.GoogleTokenError("Google sign-in could not be verified. Please try again.")
    return dict(TOKENS[credential])


@pytest.fixture()
def gapp(tmp_path, monkeypatch):
    from smart_tourism import create_app
    monkeypatch.setattr(auth, "verify_google_token", fake_verify)
    return create_app({"SQLALCHEMY_DATABASE_URI": "sqlite:///" + str(tmp_path / "g.db"), "GOOGLE_CLIENT_ID": CLIENT_ID})


@pytest.fixture()
def g(gapp):
    return gapp.test_client()


def google(client, token, **extra):
    return client.post("/api/auth/google", json={"credential": token, **extra})


def test_config_shows_client_id(g, client):
    assert g.get("/api/auth/config").get_json()["google_client_id"] == CLIENT_ID
    assert client.get("/api/auth/config").get_json()["google_client_id"] is None


def test_disabled_without_client_id(client):
    assert google(client, "tok-ayesha-000000000000").status_code == 404


def test_first_sign_in_creates_traveler_then_signs_in(g):
    r = google(g, "tok-ayesha-000000000000")
    out = r.get_json()
    assert r.status_code == 201 and out["created"] is True
    assert out["role"] == "traveler" and out["user"]["email"] == "ayesha@gmail.com"
    assert out["user"]["google_linked"] and not out["user"]["has_password"]
    assert out["user"]["avatar_url"].startswith("https://lh3.")
    g.post("/api/auth/logout", json={})
    r = google(g, "tok-ayesha-000000000000")
    assert r.status_code == 200 and r.get_json()["created"] is False
    # no password on the account, so password sign-in explains what to do
    g.post("/api/auth/logout", json={})
    r = g.post("/api/auth/login", json={"email": "ayesha@gmail.com", "password": "anything-at-all"})
    assert r.status_code == 400 and "Google" in r.get_json()["error"]


def test_guide_application_with_google(g):
    out = google(g, "tok-bilal-0000000000000", account_type="guide", guide_note="Taxila walks").get_json()
    assert out["role"] == "traveler" and out["user"]["guide_status"] == "pending"


def test_admin_account_type_is_ignored(g):
    assert google(g, "tok-bilal-0000000000000", account_type="admin").get_json()["role"] == "traveler"


def test_bad_or_missing_token(g):
    assert google(g, "tok-forged-000000000000").status_code == 401
    assert g.post("/api/auth/google", json={}).status_code == 400
    assert g.get("/api/auth/me").get_json()["user"] is None


def test_existing_password_account_is_not_auto_linked(g):
    g.post("/api/auth/register", json={"name": "T", "email": "taken@example.com", "password": PW})
    g.post("/api/auth/logout", json={})
    r = google(g, "tok-taken-0000000000000")
    assert r.status_code == 409 and "connect Google" in r.get_json()["error"]
    assert g.get("/api/auth/me").get_json()["user"] is None


def test_link_and_unlink_from_account(g, gapp):
    g.post("/api/auth/register", json={"name": "T", "email": "taken@example.com", "password": PW})
    out = g.post("/api/auth/google/link", json={"credential": "tok-taken-0000000000000"}).get_json()
    assert out["user"]["google_linked"] is True
    g.post("/api/auth/logout", json={})
    assert google(g, "tok-taken-0000000000000").get_json()["user"]["email"] == "taken@example.com"
    # the same Google account cannot be connected to a second account
    other = gapp.test_client()
    other.post("/api/auth/register", json={"name": "O", "email": "o@example.com", "password": PW})
    assert other.post("/api/auth/google/link", json={"credential": "tok-taken-0000000000000"}).status_code == 409
    assert g.post("/api/auth/google/unlink", json={}).get_json()["user"]["google_linked"] is False


def test_google_only_account_sets_password_before_unlinking(g):
    google(g, "tok-ayesha-000000000000")
    assert g.post("/api/auth/google/unlink", json={}).status_code == 400
    assert g.post("/api/auth/password", json={"new": "a-new-password-1"}).status_code == 200   # no current needed
    assert g.post("/api/auth/google/unlink", json={}).status_code == 200
    g.post("/api/auth/logout", json={})
    assert g.post("/api/auth/login", json={"email": "ayesha@gmail.com", "password": "a-new-password-1"}).status_code == 200


def test_disabled_google_account_cannot_sign_in(g, gapp):
    google(g, "tok-ayesha-000000000000")
    from smart_tourism.extensions import db
    from smart_tourism.models import User
    with gapp.app_context():
        User.query.filter_by(google_sub="111").first().active = False
        db.session.commit()
    assert google(gapp.test_client(), "tok-ayesha-000000000000").status_code == 403


def test_guest_trips_move_on_google_sign_in(g):
    req = {"start": "Attock City", "places": ["Attock Fort"], "depart": "09:00", "hours": 4}
    h = {"X-Client-Id": "client-gggggggg"}
    g.post("/api/trips", json={"title": "Guest", "request": req}, headers=h)
    out = g.post("/api/auth/google", json={"credential": "tok-bilal-0000000000000"}, headers=h).get_json()
    assert out["claimed_trips"] == 1


def test_real_verifier_rejects_garbage():
    with pytest.raises(auth.GoogleTokenError):
        auth.verify_google_token("not.a.jwt", CLIENT_ID)


def test_old_users_table_gets_google_columns(tmp_path):
    import sqlite3
    f = tmp_path / "old.db"
    con = sqlite3.connect(f)
    con.execute("CREATE TABLE users (id INTEGER PRIMARY KEY, email VARCHAR(254) NOT NULL UNIQUE, name VARCHAR(60) NOT NULL,"
                " password_hash VARCHAR(255) NOT NULL, role VARCHAR(20) NOT NULL, guide_status VARCHAR(20) NOT NULL,"
                " guide_note VARCHAR(300) NOT NULL, home_start VARCHAR(80) NOT NULL, active BOOLEAN NOT NULL,"
                " session_version INTEGER NOT NULL, created_at DATETIME, last_login_at DATETIME)")
    con.commit()
    con.close()
    from smart_tourism import create_app
    create_app({"SQLALCHEMY_DATABASE_URI": "sqlite:///" + str(f)})
    cols = {r[1] for r in sqlite3.connect(f).execute("PRAGMA table_info(users)")}
    assert {"google_sub", "avatar_url"} <= cols
