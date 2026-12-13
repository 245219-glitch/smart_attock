# seed.py - loads data/places.json into the database.
# The graph tables are reloaded whenever the dataset "version" changes, so
# editing the JSON and bumping the version is enough. Trips and feedback are kept.
import json
import os

from models import db, Meta, Node, Place, Road, Interest

BASE = os.path.dirname(os.path.abspath(__file__))
DATA_FILE = os.path.join(BASE, "data", "places.json")
GRAPH_TABLES = [Road, Place, Interest, Node]          # drop order (children first)


def load_data():
    with open(DATA_FILE, encoding="utf-8") as f:
        return json.load(f)


def seed(force=False):
    """Returns True if the graph tables were (re)loaded."""
    data = load_data()
    version = str(data.get("version", 1))
    row = db.session.get(Meta, "data_version")
    if not force and row is not None and row.value == version and Node.query.first() is not None:
        return False

    # drop and recreate the graph tables so schema changes are picked up too
    db.session.commit()
    for model in GRAPH_TABLES:
        model.__table__.drop(db.engine, checkfirst=True)
    for model in reversed(GRAPH_TABLES):
        model.__table__.create(db.engine, checkfirst=True)

    for name, n in data["nodes"].items():
        db.session.add(Node(name=name, lat=n["lat"], lng=n["lng"], kind=n["kind"]))
    db.session.flush()
    for name, p in data["places"].items():
        db.session.add(Place(name=name, open=p["open"], close=p["close"],
                             visit_minutes=p["visit_minutes"], tags=",".join(p["tags"]),
                             description=p["description"]))
    for r in data["roads"]:
        db.session.add(Road(id=r["id"], a=r["a"], b=r["b"], kind=r.get("type", "local"),
                            minutes=r["minutes"], km=r["km"], closed=bool(r.get("closed")),
                            reason=r.get("reason", "")))
    for i in data["interests"]:
        db.session.add(Interest(name=i))
    if row is None:
        db.session.add(Meta(key="data_version", value=version))
    else:
        row.value = version
    db.session.commit()
    return True
