import json
import os
import sys

import pytest

BACKEND = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, BACKEND)

from planner import Planner  # noqa: E402
from search import RoadGraph  # noqa: E402


@pytest.fixture(scope="session")
def data():
    with open(os.path.join(BACKEND, "data", "places.json"), encoding="utf-8") as f:
        return json.load(f)


@pytest.fixture(scope="session")
def graph(data):
    return RoadGraph(data["nodes"], data["roads"])


@pytest.fixture(scope="session")
def planner(data):
    return Planner(data["nodes"], data["places"], data["roads"], data["interests"])


@pytest.fixture()
def tiny():
    """A small hand-made graph: S-A-G triangle with a detour via B, plus an island X."""
    nodes = {n: {"lat": lat, "lng": lng, "kind": k} for n, lat, lng, k in [
        ("S", 33.00, 72.00, "start"), ("A", 33.00, 72.10, "junction"), ("B", 33.10, 72.10, "junction"),
        ("G", 33.00, 72.20, "place"), ("X", 33.50, 72.50, "place")]}
    roads = [
        {"id": 1, "a": "S", "b": "A", "minutes": 12, "km": 10.0},
        {"id": 2, "a": "A", "b": "G", "minutes": 12, "km": 10.0},
        {"id": 3, "a": "S", "b": "B", "minutes": 15, "km": 15.0},
        {"id": 4, "a": "B", "b": "G", "minutes": 15, "km": 15.0},
        {"id": 5, "a": "S", "b": "G", "minutes": 40, "km": 19.0},   # direct but slow
    ]
    return RoadGraph(nodes, roads)


@pytest.fixture()
def app(tmp_path):
    from app import create_app
    return create_app({"SQLALCHEMY_DATABASE_URI": "sqlite:///" + str(tmp_path / "test.db"),
                       "ADMIN_TOKEN": "test-admin-token", "TESTING": True})


@pytest.fixture()
def client(app):
    return app.test_client()
