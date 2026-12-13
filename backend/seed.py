# seed.py - keeps the database in step with data/places.json
import json
import os

from models import db, Node, Place, Road, Interest

BASE = os.path.dirname(os.path.abspath(__file__))


def sync_seed():
    """Add anything from places.json that the database does not have yet.
    Safe to run on every start: existing rows, saved trips and ratings are
    never changed or deleted. Returns how many rows were added."""
    with open(os.path.join(BASE, "data", "places.json"), encoding="utf-8") as f:
        data = json.load(f)

    added = 0
    have_nodes = {n.name for n in Node.query.all()}
    for name, n in data["nodes"].items():
        if name not in have_nodes:
            db.session.add(Node(name=name, lat=n["lat"], lng=n["lng"], kind=n["kind"]))
            added += 1
    db.session.flush()

    have_places = {p.name for p in Place.query.all()}
    for name, p in data["places"].items():
        if name not in have_places:
            db.session.add(Place(name=name, open=p["open"], close=p["close"],
                                 visit_minutes=p["visit_minutes"], tags=",".join(p["tags"]),
                                 description=p["description"]))
            added += 1

    have_roads = {frozenset((r.a, r.b)) for r in Road.query.all()}
    for a, b, minutes, km in data["roads"]:
        if frozenset((a, b)) not in have_roads:
            db.session.add(Road(a=a, b=b, minutes=minutes, km=km))
            added += 1

    have_interests = {i.name for i in Interest.query.all()}
    for name in data["interests"]:
        if name not in have_interests:
            db.session.add(Interest(name=name))
            added += 1

    db.session.commit()
    return added