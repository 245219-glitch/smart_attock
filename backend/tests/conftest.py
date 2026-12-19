# conftest.py - shared setup for the tests (no database needed for planner tests)
import json
import os
import sys

import pytest

BACKEND = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, BACKEND)

# API tests use a throw-away database file, never your real one
TEST_DB = os.path.join(BACKEND, "test_smart_attock.db")
if os.path.exists(TEST_DB):              # left over from a run that was interrupted
    os.remove(TEST_DB)
os.environ["DATABASE_URL"] = "sqlite:///" + TEST_DB
os.environ["SECRET_KEY"] = "only-for-tests"
os.environ["GOOGLE_CLIENT_ID"] = "test-client.apps.googleusercontent.com"

from planner import Planner  # noqa: E402


def load_planner(extra_nodes=None):
    """Build a Planner straight from data/places.json.
    extra_nodes lets a test add nodes that have no roads (unreachable)."""
    with open(os.path.join(BACKEND, "data", "places.json"), encoding="utf-8") as f:
        data = json.load(f)
    nodes = dict(data["nodes"])
    places = dict(data["places"])
    if extra_nodes:
        for name, node in extra_nodes.items():
            nodes[name] = {"lat": node["lat"], "lng": node["lng"], "kind": "place"}
            places[name] = {"open": "08:00", "close": "18:00", "visit_minutes": 30,
                            "tags": ["history"], "description": "Test place with no roads."}
    return Planner(nodes, places, data["roads"], data["interests"])


@pytest.fixture
def planner():
    return load_planner()


@pytest.fixture
def planner_with_island():
    """Same map plus 'Island Fort', which no road reaches."""
    return load_planner({"Island Fort": {"lat": 33.95, "lng": 72.10}})


@pytest.fixture(scope="session")
def client():
    """One Flask test client for the whole run; the temporary database file
    is deleted at the very end."""
    from app import app
    app.config["TESTING"] = True
    with app.test_client() as c:
        yield c
    path = os.path.join(BACKEND, "test_smart_attock.db")
    if os.path.exists(path):
        os.remove(path)


class SignedIn:
    """The test client, but every request carries a login token."""
    def __init__(self, client, token):
        self.client, self.headers = client, {"Authorization": f"Bearer {token}"}

    def _call(self, method, url, **kw):
        kw["headers"] = {**self.headers, **kw.get("headers", {})}
        return getattr(self.client, method)(url, **kw)

    def get(self, url, **kw): return self._call("get", url, **kw)
    def post(self, url, **kw): return self._call("post", url, **kw)
    def put(self, url, **kw): return self._call("put", url, **kw)
    def delete(self, url, **kw): return self._call("delete", url, **kw)


@pytest.fixture(scope="session")
def api(client):
    """A signed-in visitor, for testing the features that need an account."""
    r = client.post("/api/auth/register", json={"name": "Tester", "email": "tester@example.com", "password": "goodpass123"})
    return SignedIn(client, r.json["token"])