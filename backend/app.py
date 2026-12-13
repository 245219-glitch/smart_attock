"""app.py - Smart Tourism Flask API.

Development:   python app.py                  -> http://127.0.0.1:5000
Production:    gunicorn --preload -w 2 -b 0.0.0.0:8000 wsgi:app   (see README / Dockerfile)

Environment variables
  DATABASE_URL   SQLAlchemy URL (default: sqlite:///backend/smart_tourism.db)
  ADMIN_TOKEN    enables the admin endpoints (edit places, read feedback). Unset = disabled.
  CORS_ORIGINS   comma-separated origins allowed to call /api (default: the Vite dev server)
  FLASK_DEBUG    "1" for the debugger in development only
"""
import hmac
import json
import os
import re

from flask import Flask, current_app, jsonify, request, send_from_directory
from flask_cors import CORS
from werkzeug.exceptions import HTTPException

from evaluate import benchmark
from models import db, Feedback, Interest, Node, Place, Road, Trip
from planner import Planner, to_minutes
from scoring import SCORERS, model_info
from search import METRICS, check_heuristic
from seed import seed

BASE = os.path.dirname(os.path.abspath(__file__))
DIST = os.path.abspath(os.path.join(BASE, "..", "frontend", "dist"))   # built React app
CLIENT_ID = re.compile(r"^[A-Za-z0-9_-]{8,64}$")


def create_app(config=None):
    app = Flask(__name__, static_folder=None)
    app.config.update(
        SQLALCHEMY_DATABASE_URI=os.environ.get("DATABASE_URL", "sqlite:///" + os.path.join(BASE, "smart_tourism.db")),
        SQLALCHEMY_TRACK_MODIFICATIONS=False,
        MAX_CONTENT_LENGTH=64 * 1024,
        ADMIN_TOKEN=os.environ.get("ADMIN_TOKEN", ""),
    )
    if config:
        app.config.update(config)

    origins = [o.strip() for o in os.environ.get(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if o.strip()]
    CORS(app, resources={r"/api/*": {"origins": origins}})
    db.init_app(app)

    with app.app_context():
        db.create_all()
        seed()
        db.engine.dispose()          # do not share pooled connections across forked workers

    register_routes(app)
    return app


# ------------------------------------------------------------------ shared helpers
def get_planner():
    """The planner is built from the database once and cached on the app."""
    cache = current_app.extensions.setdefault("smart_tourism", {})
    if "planner" not in cache:
        nodes = {n.name: {"lat": n.lat, "lng": n.lng, "kind": n.kind} for n in Node.query.all()}
        places = {p.name: p.to_dict() for p in Place.query.all()}
        roads = [r.to_dict() for r in Road.query.order_by(Road.id).all()]
        interests = [i.name for i in Interest.query.order_by(Interest.name).all()]
        cache["planner"] = Planner(nodes, places, roads, interests)
        cache.pop("heuristic", None)
    return cache["planner"]


def reset_planner():
    current_app.extensions.setdefault("smart_tourism", {}).clear()


def error(message, status=400):
    return jsonify({"ok": False, "error": message}), status


def body_json():
    body = request.get_json(silent=True)
    return body if isinstance(body, dict) else {}


def client_id():
    cid = request.headers.get("X-Client-Id", "")
    return cid if CLIENT_ID.match(cid) else None


def is_admin():
    token = current_app.config.get("ADMIN_TOKEN") or ""
    given = request.headers.get("Authorization", "").removeprefix("Bearer ").strip()
    return bool(token) and hmac.compare_digest(token.encode(), given.encode())


def plan_from_request(req):
    """Runs the planner on a request dict. Raises ValueError with a friendly message."""
    return get_planner().plan_trip(
        start=req.get("start"), selected=req.get("places", []) or [],
        depart_text=req.get("depart"), hours=req.get("hours"),
        interests=req.get("interests", []) or [], method=req.get("method", "A*"),
        metric=req.get("metric", "minutes"), closed_roads=req.get("closed_roads"),
        return_to_start=req.get("return_to_start", True), scorer=req.get("scorer", "rules"))


def clean_request(b):
    """Keeps only the fields the planner understands (stored with saved trips)."""
    keys = ["start", "places", "depart", "hours", "interests", "method", "metric",
            "closed_roads", "return_to_start", "scorer"]
    return {k: b[k] for k in keys if k in b}


def trip_json(t, full=False):
    plan_ = json.loads(t.plan_json)
    d = {"id": t.id, "title": t.title, "created_at": t.created_at.isoformat() + "Z",
         "summary": plan_.get("summary", {}), "start": plan_.get("start", {}).get("name", ""),
         "stops": [s.get("name", "") for s in plan_.get("stops", [])]}
    if full:
        d["request"] = json.loads(t.request_json)
        d["plan"] = plan_
    return d


# ------------------------------------------------------------------ routes
def register_routes(app):

    @app.after_request
    def security_headers(resp):
        resp.headers.setdefault("X-Content-Type-Options", "nosniff")
        resp.headers.setdefault("Referrer-Policy", "same-origin")
        resp.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
        return resp

    @app.errorhandler(HTTPException)
    def http_error(e):
        if request.path.startswith("/api/"):
            return error(e.description or e.name, e.code)
        return e

    @app.errorhandler(Exception)
    def server_error(e):
        app.logger.exception("Unhandled error")
        return error("Something went wrong on the server.", 500)

    # ---------------- planner
    @app.get("/api/health")
    def health():
        return jsonify({"ok": True, "places": Place.query.count(), "roads": Road.query.count()})

    @app.get("/api/setup")
    def setup():
        data = get_planner().get_setup()
        data["scorers"] = SCORERS
        data["model"] = model_info()
        return jsonify(data)

    @app.post("/api/plan")
    def plan():
        try:
            result = plan_from_request(body_json())
        except ValueError as e:
            return error(str(e))
        return jsonify({"ok": True, "plan": result})

    # ---------------- algorithm comparison and metrics
    @app.post("/api/compare")
    def compare():
        b = body_json()
        p = get_planner()
        start, goal = b.get("start"), b.get("goal")
        if start not in p.graph.adj:
            return error("Please choose a starting point.")
        if goal not in p.places:
            return error("Please choose a destination place.")
        try:
            rows = p.compare(start, goal, b.get("metric", "minutes"), b.get("closed_roads"))
        except ValueError as e:
            return error(str(e))
        return jsonify({"ok": True, "start": start, "goal": goal, "metric": b.get("metric", "minutes"),
                        "reachable": any(r["found"] for r in rows), "results": rows})

    @app.post("/api/benchmark")
    def run_benchmark():
        b = body_json()
        metric = b.get("metric", "minutes")
        if metric not in METRICS:
            return error("Optimise for 'minutes' or 'km'.")
        try:
            report = benchmark(get_planner(), metric, b.get("closed_roads"), repeats=3)
        except ValueError as e:
            return error(str(e))
        return jsonify({"ok": True, **report})

    @app.get("/api/heuristic-check")
    def heuristic_check():
        cache = current_app.extensions.setdefault("smart_tourism", {})
        if "heuristic" not in cache:
            g = get_planner().graph
            cache["heuristic"] = [check_heuristic(g, m) for m in METRICS]
        return jsonify({"ok": True, "results": cache["heuristic"]})

    @app.get("/api/model")
    def model():
        return jsonify(model_info())

    # ---------------- saved trips (scoped to the browser's anonymous id)
    @app.get("/api/trips")
    def list_trips():
        owner = client_id()
        if owner is None:
            return jsonify([])
        trips = Trip.query.filter_by(owner=owner).order_by(Trip.created_at.desc()).limit(100).all()
        return jsonify([trip_json(t) for t in trips])

    @app.post("/api/trips")
    def save_trip():
        owner = client_id()
        if owner is None:
            return error("Missing browser id.")
        b = body_json()
        req = b.get("request")
        if not isinstance(req, dict):
            return error("Missing trip request.")
        req = clean_request(req)
        try:
            plan_ = plan_from_request(req)          # the server re-plans; the client's plan is never trusted
        except ValueError as e:
            return error(str(e))
        title = str(b.get("title") or "").strip()[:120] or "My trip"
        t = Trip(owner=owner, title=title, request_json=json.dumps(req), plan_json=json.dumps(plan_))
        db.session.add(t)
        db.session.commit()
        return jsonify({"ok": True, "trip": trip_json(t)}), 201

    def own_trip(trip_id):
        owner = client_id()
        t = db.session.get(Trip, trip_id)
        if t is None or owner is None or t.owner != owner:
            return None
        return t

    @app.get("/api/trips/<int:trip_id>")
    def get_trip(trip_id):
        t = own_trip(trip_id)
        if t is None:
            return error("Trip not found.", 404)
        return jsonify(trip_json(t, full=True))

    @app.delete("/api/trips/<int:trip_id>")
    def delete_trip(trip_id):
        t = own_trip(trip_id)
        if t is None:
            return error("Trip not found.", 404)
        Feedback.query.filter_by(trip_id=t.id).update({"trip_id": None})
        db.session.delete(t)
        db.session.commit()
        return jsonify({"ok": True})

    # ---------------- feedback (real training data for the model)
    @app.post("/api/feedback")
    def add_feedback():
        b = body_json()
        try:
            rating = int(b.get("rating"))
        except (TypeError, ValueError):
            return error("Rating must be 1 to 5.")
        if not 1 <= rating <= 5:
            return error("Rating must be 1 to 5.")
        trip_id = b.get("trip_id")
        if trip_id is not None:
            t = own_trip(int(trip_id)) if str(trip_id).isdigit() else None
            trip_id = t.id if t else None
        p = get_planner()
        req = clean_request(b.get("request") or {}) if isinstance(b.get("request"), dict) else {}
        stops = [s for s in (b.get("stops") or []) if isinstance(s, str) and s in p.places][:20]
        req["stops"] = stops
        f = Feedback(trip_id=trip_id, rating=rating, comment=str(b.get("comment") or "")[:1000],
                     request_json=json.dumps(req))
        db.session.add(f)
        db.session.commit()
        return jsonify({"ok": True, "id": f.id}), 201

    @app.get("/api/feedback")
    def list_feedback():
        if not is_admin():
            return error("Admin token required.", 403)
        rows = Feedback.query.order_by(Feedback.created_at.desc()).limit(500).all()
        return jsonify([{"id": r.id, "trip_id": r.trip_id, "rating": r.rating, "comment": r.comment,
                         "request": json.loads(r.request_json), "created_at": r.created_at.isoformat() + "Z"}
                        for r in rows])

    # ---------------- places (read for everyone, edit with ADMIN_TOKEN)
    @app.get("/api/places")
    def list_places():
        return jsonify([p.to_dict() for p in Place.query.order_by(Place.name).all()])

    @app.put("/api/places/<name>")
    def update_place(name):
        if not is_admin():
            return error("Admin token required.", 403)
        p = db.session.get(Place, name)
        if p is None:
            return error("Place not found.", 404)
        b = body_json()
        try:
            for field in ("open", "close"):
                if field in b:
                    to_minutes(str(b[field]))
                    setattr(p, field, str(b[field])[:5])
            if to_minutes(p.open) >= to_minutes(p.close):
                raise ValueError("Opening time must be before closing time.")
            if "visit_minutes" in b:
                v = int(b["visit_minutes"])
                if not 5 <= v <= 600:
                    raise ValueError("visit_minutes must be 5 to 600.")
                p.visit_minutes = v
            if "description" in b:
                p.description = str(b["description"])[:1000]
            if "tags" in b:
                known = {i.name for i in Interest.query.all()}
                tags = [t for t in b["tags"] if t in known] if isinstance(b["tags"], list) else []
                p.tags = ",".join(tags)
        except (ValueError, TypeError) as e:
            db.session.rollback()
            return error(str(e) if "must" in str(e) else "Invalid value.")
        db.session.commit()
        reset_planner()
        return jsonify({"ok": True, "place": p.to_dict()})

    # ---------------- the built React app
    @app.get("/", defaults={"path": ""})
    @app.get("/<path:path>")
    def frontend(path):
        if path.startswith("api/"):
            return error("Not found", 404)
        if os.path.isdir(DIST):
            full = os.path.abspath(os.path.join(DIST, path))
            if path and full.startswith(DIST + os.sep) and os.path.isfile(full):
                return send_from_directory(DIST, path)
            return send_from_directory(DIST, "index.html")
        return jsonify({"message": "Smart Tourism API is running. Build the frontend "
                                   "(cd frontend && npm run build) or start it with npm run dev."})


app = create_app() if __name__ == "__main__" else None

if __name__ == "__main__":
    app.run(debug=os.environ.get("FLASK_DEBUG") == "1", port=int(os.environ.get("PORT", 5000)))
