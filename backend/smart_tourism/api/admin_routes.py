"""admin_routes.py - reading places for everyone; editing needs a guide or admin,
feedback needs an admin (or the ADMIN_TOKEN for scripts)."""
import json

from flask import Blueprint, jsonify

from ..ai.timeutil import to_minutes
from ..extensions import db
from ..auth import current_user, require
from ..models import Feedback, Interest, Place, PlaceEdit
from .helpers import body_json, error, reset_planner

bp = Blueprint("admin", __name__, url_prefix="/api")


@bp.get("/places")
def list_places():
    return jsonify([p.to_dict() for p in Place.query.order_by(Place.name).all()])


@bp.put("/places/<name>")
@require("places:edit")
def update_place(name):
    p = db.session.get(Place, name)
    if p is None:
        return error("Place not found.", 404)
    b = body_json()
    before = p.to_dict()
    try:
        _apply_place_changes(p, b)
    except ValueError as e:
        db.session.rollback()
        return error(str(e))
    after = p.to_dict()
    changes = {k: [before[k], after[k]] for k in after if before[k] != after[k]}
    if changes:
        user = current_user()
        db.session.add(PlaceEdit(place=p.name, user_id=user.id if user else None, changes_json=json.dumps(changes)))
    db.session.commit()
    reset_planner()
    return jsonify({"ok": True, "place": p.to_dict()})


def _apply_place_changes(p, b):
    for field in ("open", "close"):
        if field in b:
            try:
                to_minutes(str(b[field]))
            except ValueError:
                raise ValueError(f"{field} must be a time like 09:00.")
            setattr(p, field, str(b[field])[:5])
    if to_minutes(p.open) >= to_minutes(p.close):
        raise ValueError("Opening time must be before closing time.")
    if "visit_minutes" in b:
        try:
            v = int(b["visit_minutes"])
        except (TypeError, ValueError):
            raise ValueError("visit_minutes must be a whole number.")
        if not 5 <= v <= 600:
            raise ValueError("visit_minutes must be 5 to 600.")
        p.visit_minutes = v
    if "description" in b:
        p.description = str(b["description"])[:1000]
    if "tags" in b:
        known = {i.name for i in Interest.query.all()}
        tags = [t for t in b["tags"] if t in known] if isinstance(b["tags"], list) else []
        p.tags = ",".join(tags)


@bp.get("/feedback")
@require("feedback:read")
def list_feedback():
    rows = Feedback.query.order_by(Feedback.created_at.desc()).limit(500).all()
    return jsonify([{"id": r.id, "trip_id": r.trip_id, "rating": r.rating, "comment": r.comment,
                     "request": json.loads(r.request_json), "created_at": r.created_at.isoformat() + "Z"}
                    for r in rows])
