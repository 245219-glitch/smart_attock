"""lab_routes.py - the algorithm lab: compare, trace and benchmark the AI."""
from flask import Blueprint, jsonify

from ..ai.analysis import check_heuristic
from ..ai.benchmark import benchmark_orderings, benchmark_routes, random_trips
from ..ai.graph import METRICS
from ..ai.scoring import model_info
from .helpers import body_json, cached, error, get_planner, planner_kwargs

bp = Blueprint("lab", __name__, url_prefix="/api")


@bp.post("/compare/routes")
def compare_routes():
    b = body_json()
    p = get_planner()
    if b.get("start") not in p.graph.adj:
        return error("Please choose a starting point.")
    if b.get("goal") not in p.places:
        return error("Please choose a destination place.")
    try:
        rows = p.compare_routes(b["start"], b["goal"], b.get("metric", "minutes"), b.get("closed_roads"))
    except ValueError as e:
        return error(str(e))
    return jsonify({"ok": True, "start": b["start"], "goal": b["goal"], "metric": b.get("metric", "minutes"),
                    "reachable": any(r["found"] for r in rows), "results": rows})


@bp.post("/trace")
def trace():
    b = body_json()
    try:
        r = get_planner().trace_route(b.get("start"), b.get("goal"), b.get("method", "A*"),
                                      b.get("metric", "minutes"), b.get("closed_roads"))
    except ValueError as e:
        return error(str(e))
    return jsonify({"ok": True, "result": r})


@bp.post("/compare/orderings")
def compare_orderings():
    try:
        out = get_planner().compare_orderings(**planner_kwargs(body_json()))
    except ValueError as e:
        return error(str(e))
    return jsonify({"ok": True, **out})


@bp.post("/benchmark/routes")
def bench_routes():
    b = body_json()
    if b.get("metric", "minutes") not in METRICS:
        return error("Optimise for 'minutes' or 'km'.")
    try:
        report = benchmark_routes(get_planner(), b.get("metric", "minutes"), b.get("closed_roads"), repeats=3)
    except ValueError as e:
        return error(str(e))
    return jsonify({"ok": True, **report})


@bp.get("/benchmark/orderings")
def bench_orderings():
    """Fixed random trips, so the result is the same every time (cached)."""
    p = get_planner()
    report = cached("ordering_benchmark", lambda: benchmark_orderings(p, random_trips(p, count=20)))
    return jsonify({"ok": True, **report})


@bp.get("/heuristic-check")
def heuristic_check():
    g = get_planner().graph
    return jsonify({"ok": True, "results": cached("heuristic", lambda: [check_heuristic(g, m) for m in METRICS])})


@bp.get("/model")
def model():
    return jsonify(model_info())
