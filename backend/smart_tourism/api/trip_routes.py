"""trip_routes.py - saved trips and plan ratings.

A signed-in user's trips belong to the account; a guest's trips belong to the browser
(anonymous X-Client-Id) until they sign in, when they move to the account."""
import json

from flask import Blueprint, jsonify

from ..auth import current_user
from ..extensions import db
from ..models import Feedback, Trip
from .helpers import body_json, clean_request, client_id, error, get_planner, plan_from_request

bp = Blueprint("trips", __name__, url_prefix="/api")


def trip_json(t, full=False):
    plan = json.loads(t.plan_json)
    d = {"id": t.id, "title": t.title, "created_at": t.created_at.isoformat() + "Z",
         "summary": plan.get("summary", {}), "start": plan.get("start", {}).get("name", ""),
         "stops": [s.get("name", "") for s in plan.get("stops", [])]}
    if full:
        d["request"] = json.loads(t.request_json)
        d["plan"] = plan
    return d


def _mine():
    """Query of the caller's trips: the account's if signed in, else this browser's guest trips."""
    user = current_user()
    if user is not None:
        return Trip.query.filter_by(user_id=user.id)
    owner = client_id()
    if owner is None:
        return None
    return Trip.query.filter_by(owner=owner, user_id=None)


def own_trip(trip_id):
    """The trip, only if it belongs to the caller."""
    q = _mine()
    return q.filter_by(id=trip_id).first() if q is not None else None


@bp.get("/trips")
def list_trips():
    q = _mine()
    if q is None:
        return jsonify([])
    trips = q.order_by(Trip.created_at.desc()).limit(100).all()
    return jsonify([trip_json(t) for t in trips])


@bp.post("/trips")
def save_trip():
    user = current_user()
    owner = client_id() or (f"user-{user.id}" if user else None)
    if owner is None:
        return error("Missing browser id.")
    b = body_json()
    if not isinstance(b.get("request"), dict):
        return error("Missing trip request.")
    req = clean_request(b["request"])
    try:
        plan = plan_from_request(req)          # re-planned on the server; a client plan is never trusted
    except ValueError as e:
        return error(str(e))
    title = str(b.get("title") or "").strip()[:120] or "My trip"
    t = Trip(owner=owner, user_id=user.id if user else None, title=title,
             request_json=json.dumps(req), plan_json=json.dumps(plan))
    db.session.add(t)
    db.session.commit()
    return jsonify({"ok": True, "trip": trip_json(t)}), 201


@bp.get("/trips/<int:trip_id>")
def get_trip(trip_id):
    t = own_trip(trip_id)
    return jsonify(trip_json(t, full=True)) if t else error("Trip not found.", 404)


@bp.delete("/trips/<int:trip_id>")
def delete_trip(trip_id):
    t = own_trip(trip_id)
    if t is None:
        return error("Trip not found.", 404)
    Feedback.query.filter_by(trip_id=t.id).update({"trip_id": None})
    db.session.delete(t)
    db.session.commit()
    return jsonify({"ok": True})


@bp.post("/feedback")
def add_feedback():
    b = body_json()
    try:
        rating = int(b.get("rating"))
    except (TypeError, ValueError):
        return error("Rating must be 1 to 5.")
    if not 1 <= rating <= 5:
        return error("Rating must be 1 to 5.")
    trip_id = b.get("trip_id")
    t = own_trip(int(trip_id)) if str(trip_id).isdigit() else None
    places = get_planner().places
    req = clean_request(b.get("request"))
    req["stops"] = [s for s in (b.get("stops") or []) if isinstance(s, str) and s in places][:20]
    user = current_user()
    f = Feedback(trip_id=t.id if t else None, user_id=user.id if user else None, rating=rating, comment=str(b.get("comment") or "")[:1000],
                 request_json=json.dumps(req))
    db.session.add(f)
    db.session.commit()
    return jsonify({"ok": True, "id": f.id}), 201
