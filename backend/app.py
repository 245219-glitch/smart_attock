# app.py - Smart Attock Flask API with an SQLite database.
# Run:  python app.py   ->  API on http://127.0.0.1:5000
import json
import os

from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS

from sqlalchemy import inspect, text

import auth
from models import db, Node, Place, Road, Interest, Trip, Feedback, User
from planner import Planner
from ml.predict import predict_rating, load_model
from seed import sync_seed

BASE = os.path.dirname(os.path.abspath(__file__))
DIST = os.path.join(BASE, "..", "frontend", "dist")   # built React app (optional)

app = Flask(__name__, static_folder=None)
app.config["SQLALCHEMY_DATABASE_URI"] = os.environ.get(
    "DATABASE_URL", "sqlite:///" + os.path.join(BASE, "smart_attock.db"))
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
app.config["SECRET_KEY"] = auth.load_secret_key()
CORS(app)                       # lets the Vite dev server (port 5173) call the API
db.init_app(app)

_planner = None


def get_planner():
    """Build the planner from the database (cached until data changes)."""
    global _planner
    if _planner is None:
        nodes = {n.name: {"lat": n.lat, "lng": n.lng, "kind": n.kind} for n in Node.query.all()}
        places = {p.name: p.to_dict() for p in Place.query.all()}
        roads = [(r.a, r.b, r.minutes, r.km) for r in Road.query.all()]
        interests = [i.name for i in Interest.query.order_by(Interest.name).all()]
        _planner = Planner(nodes, places, roads, interests)
    return _planner


def reset_planner():
    global _planner
    _planner = None


def upgrade_database():
    """Older databases have no trips.user_id column: add it (keeps all saved trips)."""
    cols = {c["name"] for c in inspect(db.engine).get_columns("trips")}
    if "user_id" not in cols:
        with db.engine.begin() as conn:
            conn.execute(text("ALTER TABLE trips ADD COLUMN user_id INTEGER"))


with app.app_context():
    db.create_all()
    upgrade_database()
    sync_seed()


# ---------------------------------------------------------------- accounts
def auth_error(message, code):
    return jsonify({"ok": False, "error": message}), code


@app.post("/api/auth/register")
def register():
    b = request.get_json(silent=True) or {}
    name, email, password = (b.get("name") or "").strip(), (b.get("email") or "").strip().lower(), b.get("password") or ""
    problem = auth.validate_signup(name, email, password)
    if problem:
        return auth_error(problem, 400)
    if User.query.filter_by(email=email).first():
        return auth_error("An account with this email already exists. Try logging in.", 409)
    user = User(name=name, email=email, password_hash=auth.hash_password(password))
    db.session.add(user)
    db.session.commit()
    return jsonify({"ok": True, "token": auth.make_token(user), "user": user.to_dict()}), 201


@app.post("/api/auth/login")
def login():
    b = request.get_json(silent=True) or {}
    email, password = (b.get("email") or "").strip().lower(), b.get("password") or ""
    if auth.too_many_failures(email):
        return auth_error("Too many failed attempts. Please wait a few minutes and try again.", 429)
    user = User.query.filter_by(email=email).first()
    if not user or not auth.password_ok(user, password):
        auth.record_failure(email)
        return auth_error("Wrong email or password.", 401)
    auth.clear_failures(email)
    return jsonify({"ok": True, "token": auth.make_token(user), "user": user.to_dict()})


@app.get("/api/auth/me")
def me():
    user = auth.current_user()
    if not user:
        return auth_error("Not logged in.", 401)
    return jsonify({"ok": True, "user": user.to_dict()})


def my_trips():
    """Trips of the current user; guests only see trips saved as a guest."""
    user = auth.current_user()
    uid = user.id if user else None
    return Trip.query.filter(Trip.user_id == uid)


# ---------------------------------------------------------------- planner API
@app.get("/api/health")
def health():
    return jsonify({"ok": True, "places": Place.query.count(), "trips": Trip.query.count()})


@app.get("/api/setup")
def setup():
    return jsonify(get_planner().get_setup())


@app.post("/api/plan")
def plan():
    body = request.get_json(silent=True) or {}
    try:
        result = get_planner().plan_trip(
            start=body.get("start"), selected=body.get("places", []),
            depart_text=body.get("depart"), hours=body.get("hours"),
            interests=body.get("interests", []),
            objective=body.get("objective", "minutes"),
            closed_roads=body.get("closed_roads"))
    except ValueError as e:
        return jsonify({"ok": False, "error": str(e)}), 400
    # model estimate of how much a visitor would like this plan (None if no model is trained yet)
    result["predicted_rating"] = predict_rating(result, body)
    return jsonify({"ok": True, "plan": result})


# ---------------------------------------------------------------- compare search algorithms
@app.post("/api/compare")
def compare():
    """Run BFS, DFS, UCS, GBFS and A* on the same start/goal."""
    body = request.get_json(silent=True) or {}
    start, goal = body.get("start"), body.get("goal")
    p = get_planner()
    if start not in p.starts:
        return jsonify({"ok": False, "error": "Please choose a starting point."}), 400
    if goal not in p.places:
        return jsonify({"ok": False, "error": "Please choose a destination place."}), 400
    try:
        blocked = p.parse_closed(body.get("closed_roads"))
        results = p.compare(start, goal, body.get("objective", "minutes"), blocked)
    except ValueError as e:
        return jsonify({"ok": False, "error": str(e)}), 400
    return jsonify({"ok": True, "start": start, "goal": goal, "results": results})


# ---------------------------------------------------------------- saved trips
def trip_json(t, full=False):
    d = {"id": t.id, "title": t.title, "created_at": t.created_at.isoformat() + "Z"}
    plan_ = json.loads(t.plan_json)
    d["summary"] = plan_["summary"]
    d["start"] = plan_["start"]["name"]
    d["stops"] = [s["name"] for s in plan_["stops"]]
    if full:
        d["request"] = json.loads(t.request_json)
        d["plan"] = plan_
    return d


@app.get("/api/trips")
def list_trips():
    trips = my_trips().order_by(Trip.created_at.desc()).all()
    return jsonify([trip_json(t) for t in trips])


@app.post("/api/trips")
def save_trip():
    body = request.get_json(silent=True) or {}
    if "plan" not in body or "request" not in body:
        return jsonify({"ok": False, "error": "Missing plan or request."}), 400
    title = (body.get("title") or "").strip()[:120] or "My Attock trip"
    user = auth.current_user()
    t = Trip(title=title, request_json=json.dumps(body["request"]), plan_json=json.dumps(body["plan"]),
             user_id=user.id if user else None)
    db.session.add(t)
    db.session.commit()
    return jsonify({"ok": True, "trip": trip_json(t)}), 201


@app.get("/api/trips/<int:trip_id>")
def get_trip(trip_id):
    t = my_trips().filter(Trip.id == trip_id).first_or_404()
    return jsonify(trip_json(t, full=True))


@app.delete("/api/trips/<int:trip_id>")
def delete_trip(trip_id):
    t = my_trips().filter(Trip.id == trip_id).first_or_404()
    Feedback.query.filter_by(trip_id=t.id).update({"trip_id": None})
    db.session.delete(t)
    db.session.commit()
    return jsonify({"ok": True})


# ---------------------------------------------------------------- feedback (future training data)
@app.post("/api/feedback")
def add_feedback():
    body = request.get_json(silent=True) or {}
    try:
        rating = int(body.get("rating"))
    except (TypeError, ValueError):
        return jsonify({"ok": False, "error": "Rating must be 1 to 5."}), 400
    if not 1 <= rating <= 5:
        return jsonify({"ok": False, "error": "Rating must be 1 to 5."}), 400
    f = Feedback(trip_id=body.get("trip_id"), rating=rating,
                 comment=(body.get("comment") or "")[:1000],
                 request_json=json.dumps(body.get("request") or {}))
    db.session.add(f)
    db.session.commit()
    return jsonify({"ok": True, "id": f.id}), 201


@app.get("/api/feedback")
def list_feedback():
    rows = Feedback.query.order_by(Feedback.created_at.desc()).limit(200).all()
    return jsonify([{"id": r.id, "trip_id": r.trip_id, "rating": r.rating, "comment": r.comment,
                     "request": json.loads(r.request_json), "created_at": r.created_at.isoformat() + "Z"}
                    for r in rows])


# ---------------------------------------------------------------- places (admin CRUD)
@app.get("/api/places")
def list_places():
    return jsonify([p.to_dict() for p in Place.query.order_by(Place.name).all()])


@app.put("/api/places/<name>")
def update_place(name):
    if not auth.current_user():
        return auth_error("Please log in to edit places.", 401)
    p = db.get_or_404(Place, name)
    b = request.get_json(silent=True) or {}
    for field in ("open", "close", "description"):
        if field in b:
            setattr(p, field, str(b[field]))
    if "visit_minutes" in b:
        p.visit_minutes = int(b["visit_minutes"])
    if "tags" in b:
        p.tags = ",".join(b["tags"])
    db.session.commit()
    reset_planner()
    return jsonify({"ok": True, "place": p.to_dict()})


# ---------------------------------------------------------------- dashboard numbers
@app.get("/api/stats")
def stats():
    trips = my_trips().order_by(Trip.created_at.desc()).all()
    ratings = [f.rating for f in Feedback.query.all()]
    dist = {str(i): 0 for i in range(1, 6)}
    for r in ratings:
        dist[str(r)] += 1
    summaries = [json.loads(t.plan_json)["summary"] for t in trips]
    bundle = load_model()
    return jsonify({
        "places": Place.query.count(),
        "nodes": Node.query.count(),
        "roads": Road.query.count(),
        "trips": len(trips),
        "feedback": len(ratings),
        "rating_avg": round(sum(ratings) / len(ratings), 2) if ratings else None,
        "rating_dist": dist,
        "avg_minutes": round(sum(s["total_minutes"] for s in summaries) / len(summaries)) if summaries else None,
        "avg_km": round(sum(s["total_km"] for s in summaries) / len(summaries), 1) if summaries else None,
        "recent": [trip_json(t) for t in trips[:5]],
        "model": {"name": bundle["name"], "data": bundle.get("data", "simulated")} if bundle else None,
    })


# ---------------------------------------------------------------- serve the built React app
@app.get("/", defaults={"path": ""})
@app.get("/<path:path>")
def frontend(path):
    if path.startswith("api/"):
        return jsonify({"ok": False, "error": "Not found"}), 404
    if os.path.isdir(DIST):
        full = os.path.join(DIST, path)
        if path and os.path.isfile(full):
            return send_from_directory(DIST, path)
        return send_from_directory(DIST, "index.html")
    return jsonify({"message": "Smart Attock API is running. Start the React app: cd frontend && npm run dev"})


if __name__ == "__main__":
    app.run(debug=True, port=5000)