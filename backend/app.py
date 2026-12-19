# app.py - Smart Attock Flask API with an SQLite database.
# Run:  python app.py   ->  API on http://127.0.0.1:5000
import json
import os
import re
from functools import wraps

from dotenv import load_dotenv
from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS

from sqlalchemy import inspect, text

import auth
from models import db, Node, Place, Road, Interest, Trip, Feedback, User
from planner import Planner, PlanError, to_minutes
from ml.predict import predict_rating, load_model
from seed import sync_seed

BASE = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(BASE, ".env"))      # optional settings, see .env.example
DIST = os.path.join(BASE, "..", "frontend", "dist")   # built React app (optional)

app = Flask(__name__, static_folder=None)
app.config["SQLALCHEMY_DATABASE_URI"] = os.environ.get(
    "DATABASE_URL", "sqlite:///" + os.path.join(BASE, "smart_attock.db"))
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
app.config["SECRET_KEY"] = auth.load_secret_key()
app.config["MAX_CONTENT_LENGTH"] = 256 * 1024          # no request here needs to be bigger
# Only these websites may call the API from a browser (the built app is same-origin and needs nothing).
CORS(app, origins=[o.strip() for o in os.environ.get(
    "ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if o.strip()])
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


NEW_COLUMNS = {
    "trips": {"user_id": "INTEGER", "guest_key": "VARCHAR(64)"},
    "users": {"google_sub": "VARCHAR(64)", "is_admin": "BOOLEAN NOT NULL DEFAULT 0",
              "token_version": "INTEGER NOT NULL DEFAULT 0"},
}


def upgrade_database():
    """Add columns that older databases do not have yet (keeps all saved data)."""
    tables = inspect(db.engine).get_table_names()
    for table, columns in NEW_COLUMNS.items():
        if table not in tables:
            continue
        have = {c["name"] for c in inspect(db.engine).get_columns(table)}
        with db.engine.begin() as conn:
            for name, kind in columns.items():
                if name not in have:
                    conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {name} {kind}"))
            if table == "users":
                conn.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ux_users_google_sub ON users (google_sub)"))


with app.app_context():
    db.create_all()
    upgrade_database()
    sync_seed()


# ---------------------------------------------------------------- helpers
def fail(code, message, status=400, **params):
    """Every error has the same shape. `code` lets the website show it in Urdu or English."""
    return jsonify({"ok": False, "code": code, "error": message, "params": params}), status


def fail_plan(e):
    return fail(getattr(e, "code", "bad_input"), str(e), 400, **getattr(e, "params", {}))


def json_body():
    """The request body as a dict ({} for anything else, so bad input can never crash a route)."""
    body = request.get_json(silent=True)
    return body if isinstance(body, dict) else {}


def text_field(body, name):
    value = body.get(name)
    return value if isinstance(value, str) else ""


# ---------------------------------------------------------------- accounts
def signed_in(user, status=200, **extra):
    """Answer for every kind of login."""
    return jsonify({"ok": True, "token": auth.make_token(user), "user": user.to_dict(), **extra}), status


@app.get("/api/auth/config")
def auth_config():
    """The client id is public by design: Google needs it in the browser."""
    return jsonify({"google_client_id": auth.google_client_id() or None})


@app.post("/api/auth/register")
def register():
    b = json_body()
    name, email, password = text_field(b, "name").strip(), text_field(b, "email").strip().lower(), text_field(b, "password")
    problem = auth.validate_signup(name, email, password)
    if problem:
        return fail(*problem)
    if User.query.filter_by(email=email).first():
        return fail("email_taken", "An account with this email already exists. Try logging in.", 409)
    user = User(name=name, email=email, password_hash=auth.hash_password(password))
    db.session.add(user)
    db.session.commit()
    return signed_in(user, 201)


@app.post("/api/auth/login")
def login():
    b = json_body()
    email, password = text_field(b, "email").strip().lower(), text_field(b, "password")
    if auth.too_many_failures(email):
        return fail("too_many_attempts", "Too many failed attempts. Please wait a few minutes and try again.", 429)
    user = User.query.filter_by(email=email).first()
    if not auth.password_ok(user, password):
        auth.record_failure(email)
        return fail("wrong_login", "Wrong email or password.", 401)
    auth.clear_failures(email)
    return signed_in(user)


@app.post("/api/auth/google")
def google_login():
    if not auth.google_client_id():
        return fail("google_off", "Google sign-in is not set up on this server.", 503)
    credential = text_field(json_body(), "credential")
    if not credential:
        return fail("google_failed", "Google sign-in could not be verified. Please try again.", 400)
    try:
        user, password_removed = auth.google_user(auth.verify_google_token(credential))
    except auth.GoogleError as e:
        return fail(e.code, str(e), e.status)
    return signed_in(user, password_removed=password_removed)


@app.post("/api/auth/logout-all")
def logout_everywhere():
    user = auth.current_user()
    if not user:
        return fail("login_needed", "Not logged in.", 401)
    user.token_version = (user.token_version or 0) + 1
    db.session.commit()
    return jsonify({"ok": True})


@app.get("/api/auth/me")
def me():
    user = auth.current_user()
    if not user:
        return fail("login_needed", "Not logged in.", 401)
    return jsonify({"ok": True, "user": user.to_dict()})


def login_required(view):
    """Authentication: the route only runs for a signed-in user (401 otherwise).
    The user is passed in, so every route knows whose data it may touch."""
    @wraps(view)
    def wrapper(*args, **kwargs):
        user = auth.current_user()
        if not user:
            return fail("login_needed", "Please log in to use this feature.", 401)
        return view(user, *args, **kwargs)
    return wrapper


def my_trips(user):
    """Authorization: a user only ever sees and changes their own trips."""
    return Trip.query.filter(Trip.user_id == user.id)


# ---------------------------------------------------------------- planner API
@app.get("/api/health")
def health():
    return jsonify({"ok": True, "places": Place.query.count()})


# What a visitor can see before signing in: enough to show the home page, nothing more.
PREVIEW_PLACES = ["Attock Fort", "Wah Garden", "Taxila Museum", "Saidpur Village", "Hasan Abdal", "Pakistan Monument"]


@app.get("/api/preview")
def preview():
    s = get_planner().get_setup()
    places = {pl.name: pl for pl in Place.query.filter(Place.name.in_(PREVIEW_PLACES)).all()}
    return jsonify({"starts": [{"name": x["name"]} for x in s["starts"]], "interests": s["interests"],
                    "places": [places[n].to_dict() for n in PREVIEW_PLACES if n in places],
                    "counts": {"places": Place.query.count(), "nodes": Node.query.count(), "roads": Road.query.count()}})


@app.get("/api/setup")
@login_required
def setup(user):
    return jsonify(get_planner().get_setup())


REQUEST_FIELDS = ("start", "depart", "hours", "interests", "places", "objective", "closed_roads", "round_trip")


def make_plan(body):
    """Plan a trip from what the visitor asked for. Raises ValueError for bad input."""
    result = get_planner().plan_trip(
        start=body.get("start"), selected=body.get("places"),
        depart_text=body.get("depart"), hours=body.get("hours"),
        interests=body.get("interests"),
        objective=body.get("objective", "minutes"),
        closed_roads=body.get("closed_roads"),
        round_trip=body.get("round_trip", True) is not False)
    # model estimate of how much a visitor would like this plan
    # (None if no model is trained yet, or if there is nothing to rate)
    result["predicted_rating"] = predict_rating(result, body) if result["stops"] else None
    return result


@app.post("/api/plan")
@login_required
def plan(user):
    try:
        return jsonify({"ok": True, "plan": make_plan(json_body())})
    except ValueError as e:
        return fail_plan(e)


# ---------------------------------------------------------------- compare search algorithms
@app.post("/api/compare")
@login_required
def compare(user):
    """Run BFS, DFS, UCS, GBFS and A* on the same start/goal."""
    body = json_body()
    start, goal = text_field(body, "start"), text_field(body, "goal")
    p = get_planner()
    if start not in p.starts:
        return fail("bad_start", "Please choose a starting point.")
    if goal not in p.places:
        return fail("bad_goal", "Please choose a destination place.")
    try:
        blocked = p.parse_closed(body.get("closed_roads"))
        objective = body.get("objective", "minutes")
        results = p.compare(start, goal, objective, blocked)
        # A second, untimed run records every step so the website can replay the search.
        for r in results:
            # one run of well under a millisecond is mostly noise, so show the middle of five
            times = [r["time_ms"]] + [p.search(start, goal, r["method"], objective, blocked)["time_ms"] for _ in range(4)]
            r["time_ms"] = sorted(times)[2]
            trace = []
            p.search(start, goal, r["method"], objective, blocked, trace)
            r["steps"] = [{"node": t["node"], "parent": t["path"][-2] if len(t["path"]) > 1 else None,
                           "g": round(t["g"], 1), "h": round(t["h"], 1)} for t in trace]
    except ValueError as e:
        return fail_plan(e)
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
@login_required
def list_trips(user):
    trips = my_trips(user).order_by(Trip.created_at.desc()).all()
    return jsonify([trip_json(t) for t in trips])


@app.post("/api/trips")
@login_required
def save_trip(user):
    """Saves what the visitor asked for. The plan is worked out again here instead of
    trusting the copy in the browser, so a saved trip is always a real, complete plan."""
    body = json_body()
    asked = body.get("request")
    if not isinstance(asked, dict):
        return fail("bad_input", "Missing trip request.")
    asked = {k: asked[k] for k in REQUEST_FIELDS if k in asked}
    try:
        planned = make_plan(asked)
    except ValueError as e:
        return fail_plan(e)
    title = text_field(body, "title").strip()[:120] or "My Attock trip"
    t = Trip(title=title, request_json=json.dumps(asked), plan_json=json.dumps(planned),
             user_id=user.id)
    db.session.add(t)
    db.session.commit()
    return jsonify({"ok": True, "trip": trip_json(t)}), 201


@app.get("/api/trips/<int:trip_id>")
@login_required
def get_trip(user, trip_id):
    t = my_trips(user).filter(Trip.id == trip_id).first_or_404()
    return jsonify(trip_json(t, full=True))


@app.delete("/api/trips/<int:trip_id>")
@login_required
def delete_trip(user, trip_id):
    t = my_trips(user).filter(Trip.id == trip_id).first_or_404()
    Feedback.query.filter_by(trip_id=t.id).update({"trip_id": None})
    db.session.delete(t)
    db.session.commit()
    return jsonify({"ok": True})


# ---------------------------------------------------------------- feedback (future training data)
@app.post("/api/feedback")
@login_required
def add_feedback(user):
    body = json_body()
    rating = body.get("rating")
    if isinstance(rating, bool) or not isinstance(rating, int) or not 1 <= rating <= 5:
        return fail("bad_rating", "Rating must be 1 to 5.")
    trip_id = body.get("trip_id")
    if not isinstance(trip_id, int) or my_trips(user).filter(Trip.id == trip_id).first() is None:
        trip_id = None                       # only your own trips can be linked to a rating
    asked = body.get("request")
    asked = {k: asked[k] for k in REQUEST_FIELDS if k in asked} if isinstance(asked, dict) else {}
    f = Feedback(trip_id=trip_id, rating=rating, comment=text_field(body, "comment")[:1000],
                 request_json=json.dumps(asked))
    db.session.add(f)
    db.session.commit()
    return jsonify({"ok": True, "id": f.id}), 201


@app.get("/api/feedback")
def list_feedback():
    """Other people's ratings and comments: admins only."""
    problem = admin_problem()
    if problem:
        return problem
    rows = Feedback.query.order_by(Feedback.created_at.desc()).limit(200).all()
    return jsonify([{"id": r.id, "trip_id": r.trip_id, "rating": r.rating, "comment": r.comment,
                     "request": json.loads(r.request_json), "created_at": r.created_at.isoformat() + "Z"}
                    for r in rows])


# ---------------------------------------------------------------- places (signed-in users read, admins edit)
def admin_problem():
    """None for an admin, otherwise the error to return."""
    user = auth.current_user()
    if not user:
        return fail("login_needed", "Please log in with an admin account.", 401)
    if not user.is_admin:
        return fail("admin_needed", "Only an admin can do this.", 403)
    return None


@app.get("/api/places")
@login_required
def list_places(user):
    return jsonify([p.to_dict() for p in Place.query.order_by(Place.name).all()])


@app.put("/api/places/<name>")
def update_place(name):
    problem = admin_problem()
    if problem:
        return problem
    p = db.session.get(Place, name)
    if p is None:
        return fail("unknown_place", "Unknown place: " + name, 404, place=name)
    b = json_body()

    # Check everything first, then write, so a bad value can never reach the planner.
    opens, closes = b.get("open", p.open), b.get("close", p.close)
    if not all(isinstance(v, str) and re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", v) for v in (opens, closes)):
        return fail("bad_hours_open", "Opening hours must look like 09:00.")
    visit = b.get("visit_minutes", p.visit_minutes)
    if isinstance(visit, bool) or not isinstance(visit, int) or not 10 <= visit <= 480:
        return fail("bad_visit", "Visit time must be 10 to 480 minutes.")
    if to_minutes(closes) - to_minutes(opens) < visit:
        return fail("bad_hours_open", "The place must stay open long enough for one visit.")
    tags = b.get("tags", p.to_dict()["tags"])
    known = {i.name for i in Interest.query.all()}
    if not isinstance(tags, list) or not tags or any(not isinstance(t, str) or t not in known for t in tags):
        return fail("bad_tags", "Choose at least one interest from the list.")
    description = b.get("description", p.description)
    if not isinstance(description, str) or len(description) > 600:
        return fail("bad_description", "The description must be text of up to 600 characters.")

    p.open, p.close, p.visit_minutes = opens, closes, visit
    p.tags, p.description = ",".join(dict.fromkeys(tags)), description.strip()
    db.session.commit()
    reset_planner()
    return jsonify({"ok": True, "place": p.to_dict()})


# ---------------------------------------------------------------- dashboard numbers
@app.get("/api/stats")
@login_required
def stats(user):
    trips = my_trips(user).order_by(Trip.created_at.desc()).all()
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


@app.get("/api/results")
@login_required
def results(user):
    """The measured numbers shown on the AI lab page, straight from the result files
    (written by benchmark.py and ml/train.py), so the page can never go out of date."""
    def read(*parts):
        try:
            with open(os.path.join(BASE, *parts), encoding="utf-8") as f:
                return json.load(f)
        except (OSError, ValueError):
            return None
    return jsonify({"benchmark": read("results", "benchmark_summary.json"),
                    "ml": read("ml", "results", "ml_metrics.json")})


@app.errorhandler(404)
def not_found(_):
    return fail("not_found", "Not found.", 404)


@app.errorhandler(413)
def too_big(_):
    return fail("bad_input", "That request is too big.", 413)


# ---------------------------------------------------------------- serve the built React app
@app.get("/", defaults={"path": ""})
@app.get("/<path:path>")
def frontend(path):
    if path.startswith("api/"):
        return fail("not_found", "Not found.", 404)
    if os.path.isdir(DIST):
        full = os.path.join(DIST, path)
        if path and os.path.isfile(full):
            return send_from_directory(DIST, path)
        return send_from_directory(DIST, "index.html")
    return jsonify({"message": "Smart Attock API is running. Start the React app: cd frontend && npm run dev"})


if __name__ == "__main__":
    # Debug mode lets anyone who can reach the server run Python on it, so it is off unless you ask:
    #   FLASK_DEBUG=1 in backend/.env
    print("Google sign-in:", "on" if auth.google_client_id() else "off (set GOOGLE_CLIENT_ID in backend/.env, see README)")
    app.run(debug=os.environ.get("FLASK_DEBUG") == "1", port=int(os.environ.get("PORT", "5000")))