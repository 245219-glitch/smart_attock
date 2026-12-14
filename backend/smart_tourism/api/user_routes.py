"""user_routes.py - admin-only: users, roles, guide approvals and the activity overview."""
import json

from flask import Blueprint, jsonify, request
from sqlalchemy import func, or_

from ..auth import ROLES, current_user, require
from ..extensions import db
from ..models import Feedback, PlaceEdit, Trip, User
from .helpers import error as _err

bp = Blueprint("users", __name__, url_prefix="/api/admin")


@bp.get("/overview")
@require("users:manage")
def overview():
    by_role = dict(db.session.query(User.role, func.count(User.id)).group_by(User.role).all())
    avg = db.session.query(func.avg(Feedback.rating)).scalar()
    edits = (db.session.query(PlaceEdit, User.name).outerjoin(User, User.id == PlaceEdit.user_id)
             .order_by(PlaceEdit.created_at.desc()).limit(12).all())
    return jsonify({
        "users": {r: by_role.get(r, 0) for r in ROLES},
        "users_total": sum(by_role.values()),
        "pending_guides": User.query.filter_by(guide_status="pending").count(),
        "trips": Trip.query.count(),
        "trips_on_accounts": Trip.query.filter(Trip.user_id.isnot(None)).count(),
        "feedback": Feedback.query.count(),
        "rating_avg": round(float(avg), 2) if avg is not None else None,
        "recent_edits": [{"id": e.id, "place": e.place, "by": name or "Script (admin token)",
                          "changes": json.loads(e.changes_json), "created_at": e.created_at.isoformat() + "Z"}
                         for e, name in edits],
    })


@bp.get("/users")
@require("users:manage")
def list_users():
    q = User.query
    term = request.args.get("q", "").strip().lower()
    if term:
        like = f"%{term}%"
        q = q.filter(or_(func.lower(User.name).like(like), User.email.like(like)))
    if request.args.get("role") in ROLES:
        q = q.filter_by(role=request.args["role"])
    if request.args.get("pending") == "1":
        q = q.filter_by(guide_status="pending")
    trip_counts = dict(db.session.query(Trip.user_id, func.count(Trip.id)).group_by(Trip.user_id).all())
    users = q.order_by(User.created_at.desc()).limit(500).all()
    return jsonify([{**u.to_dict(private=True), "trips": trip_counts.get(u.id, 0)} for u in users])


@bp.patch("/users/<int:user_id>")
@require("users:manage")
def update_user(user_id):
    me = current_user()
    u = db.session.get(User, user_id)
    if u is None:
        return _err("User not found.", 404)
    b = request.get_json(silent=True) or {}
    if not isinstance(b, dict):
        return _err("Send a JSON object.")

    role, active, decision = b.get("role"), b.get("active"), b.get("guide_decision")
    if role is not None and role not in ROLES:
        return _err("Role must be traveler, guide or admin.")
    if active is not None and not isinstance(active, bool):
        return _err("active must be true or false.")
    if decision is not None and decision not in ("approve", "reject"):
        return _err("guide_decision must be approve or reject.")

    is_self = me is not None and me.id == u.id
    if is_self and ((role and role != "admin") or active is False):
        return _err("You cannot remove your own admin access. Ask another admin.")
    losing_admin = u.role == "admin" and ((role and role != "admin") or active is False)
    if losing_admin and User.query.filter_by(role="admin", active=True).count() <= 1:
        return _err("This is the last active admin. Make someone else an admin first.")

    if decision == "approve":
        role = "guide" if u.role == "traveler" else role
        u.guide_status = "approved"
    elif decision == "reject":
        u.guide_status = "rejected"
    if role is not None and role != u.role:
        u.role = role
        if role == "guide":
            u.guide_status = "approved"         # permissions are read on every request: no re-login needed
    if active is not None and active != u.active:
        u.active = active
        u.session_version += 1
    db.session.commit()
    return jsonify({"ok": True, "user": u.to_dict(private=True)})
