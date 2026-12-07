# seed.py - fills an empty database from data/places.json
import json
import os

from models import db, Node, Place, Road, Interest

BASE = os.path.dirname(os.path.abspath(__file__))


def seed_if_empty():
    if Node.query.first() is not None:
        return False
    with open(os.path.join(BASE, "data", "places.json"), encoding="utf-8") as f:
        data = json.load(f)

    for name, n in data["nodes"].items():
        db.session.add(Node(name=name, lat=n["lat"], lng=n["lng"], kind=n["kind"]))
    db.session.flush()
    for name, p in data["places"].items():
        db.session.add(Place(name=name, open=p["open"], close=p["close"],
                             visit_minutes=p["visit_minutes"], tags=",".join(p["tags"]),
                             description=p["description"]))
    for a, b, minutes, km in data["roads"]:
        db.session.add(Road(a=a, b=b, minutes=minutes, km=km))
    for i in data["interests"]:
        db.session.add(Interest(name=i))
    db.session.commit()
    return True
