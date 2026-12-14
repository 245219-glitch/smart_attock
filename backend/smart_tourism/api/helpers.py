"""helpers.py - small utilities shared by the API blueprints."""
import hmac
import re

from flask import current_app, jsonify, request

from ..ai import Planner
from ..models import Interest, Node, Place, Road

CLIENT_ID = re.compile(r"^[A-Za-z0-9_-]{8,64}$")
REQUEST_FIELDS = ["start", "places", "depart", "hours", "interests", "method", "metric",
                  "closed_roads", "return_to_start", "scorer", "ordering"]


# ------------------------------------------------------------------ responses
def error(message, status=400):
    return jsonify({"ok": False, "error": message}), status


def body_json():
    body = request.get_json(silent=True)
    return body if isinstance(body, dict) else {}


# ------------------------------------------------------------------ who is calling
def client_id():
    """Anonymous browser id from the X-Client-Id header (owns saved trips)."""
    cid = request.headers.get("X-Client-Id", "")
    return cid if CLIENT_ID.match(cid) else None


def is_admin_token():
    """True if the request carries the ADMIN_TOKEN (for scripts; the website uses accounts)."""
    token = current_app.config.get("ADMIN_TOKEN") or ""
    given = request.headers.get("Authorization", "").removeprefix("Bearer ").strip()
    return bool(token) and hmac.compare_digest(token.encode(), given.encode())


def is_admin():
    from ..auth import current_user
    user = current_user()
    return is_admin_token() or (user is not None and user.role == "admin")


# ------------------------------------------------------------------ the planner
def _cache():
    return current_app.extensions.setdefault("smart_tourism", {})


def get_planner():
    """Built from the database once, then cached on the app."""
    cache = _cache()
    if "planner" not in cache:
        nodes = {n.name: {"lat": n.lat, "lng": n.lng, "kind": n.kind} for n in Node.query.all()}
        places = {p.name: p.to_dict() for p in Place.query.all()}
        roads = [r.to_dict() for r in Road.query.order_by(Road.id).all()]
        interests = [i.name for i in Interest.query.order_by(Interest.name).all()]
        cache.clear()
        cache["planner"] = Planner(nodes, places, roads, interests)
    return cache["planner"]


def cached(key, compute):
    """Caches an expensive result until the planner is rebuilt."""
    cache = _cache()
    if key not in cache:
        cache[key] = compute()
    return cache[key]


def reset_planner():
    _cache().clear()


def clean_request(raw):
    """Keeps only the fields the planner understands."""
    return {k: raw[k] for k in REQUEST_FIELDS if k in raw} if isinstance(raw, dict) else {}


def planner_kwargs(req):
    """Maps an API request body to Planner.parse_request / plan_trip arguments."""
    return {
        "start": req.get("start"), "selected": req.get("places") or [],
        "depart_text": req.get("depart"), "hours": req.get("hours"),
        "interests": req.get("interests") or [], "method": req.get("method", "A*"),
        "metric": req.get("metric", "minutes"), "closed_roads": req.get("closed_roads"),
        "return_to_start": req.get("return_to_start", True), "scorer": req.get("scorer", "rules"),
        "ordering": req.get("ordering", "exact"),
    }


def plan_from_request(req):
    return get_planner().plan_trip(**planner_kwargs(req))
