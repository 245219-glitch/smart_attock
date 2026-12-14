"""benchmark.py - measures the route searches and the ordering strategies."""
import random
import statistics

from .analysis import true_costs_from, validate_path
from .itinerary import ORDERINGS, WORK_UNIT
from .search import METHODS, search


def benchmark_routes(planner, metric="minutes", closed=None, repeats=5):
    """Every strategy on every (start, place) pair: validity, optimality, effort, time."""
    graph = planner.graph
    closed = graph.closed_set(closed)
    pairs = [(s, p) for s in planner.starts for p in sorted(planner.places)]
    exact = {s: true_costs_from(graph, s, metric, closed) for s in planner.starts}
    acc = {m: {"runs": 0, "found": 0, "no_path": 0, "valid": 0, "optimal": 0, "cost": 0.0,
               "excess": 0.0, "expanded": 0, "generated": 0, "times": []} for m in METHODS}
    unreachable = 0

    for s, p in pairs:
        reachable = p in exact[s]
        unreachable += not reachable
        for m in METHODS:
            times = []
            for _ in range(repeats):
                r = search(graph, s, p, m, metric, closed, keep_order=False)
                times.append(r["time_ms"])
            a = acc[m]
            a["runs"] += 1
            a["times"].append(statistics.median(times))
            a["expanded"] += r["expanded"]
            a["generated"] += r["generated"]
            a["valid"] += validate_path(graph, r, closed) and (r["found"] == reachable)
            if r["found"]:
                best = exact[s][p]
                a["found"] += 1
                a["cost"] += r["cost"]
                a["excess"] += (r["cost"] - best) / best * 100 if best else 0
                a["optimal"] += abs(r["cost"] - best) < 1e-6
            else:
                a["no_path"] += 1

    results = []
    for m in METHODS:
        a = acc[m]
        f = max(a["found"], 1)
        results.append({
            "method": m, "pairs": a["runs"], "found": a["found"], "no_path": a["no_path"],
            "valid_pct": round(100 * a["valid"] / a["runs"], 1),
            "optimal_pct": round(100 * a["optimal"] / f, 1),
            "mean_cost": round(a["cost"] / f, 2),
            "mean_excess_pct": max(0.0, round(a["excess"] / f, 2)),
            "mean_expanded": round(a["expanded"] / a["runs"], 2),
            "total_expanded": a["expanded"],
            "mean_generated": round(a["generated"] / a["runs"], 2),
            "median_ms": round(statistics.median(a["times"]), 4),
            "mean_ms": round(statistics.mean(a["times"]), 4),
        })
    return {"metric": metric, "pairs": len(pairs), "unreachable_pairs": unreachable,
            "closed_roads": sorted(closed), "repeats": repeats, "results": results}


def random_trips(planner, count=40, seed=11, size=(5, 9)):
    """Reproducible random trip requests for the ordering benchmark."""
    rng = random.Random(seed)
    names = sorted(planner.places)
    trips = []
    for _ in range(count):
        trips.append({
            "start": rng.choice(planner.starts),
            "selected": rng.sample(names, rng.randint(*size)),
            "depart_text": rng.choice(["07:00", "08:00", "09:00", "10:00"]),
            "hours": rng.choice([6, 8, 10, 12]),
            "interests": rng.sample(planner.interests_list, rng.randint(1, 3)),
        })
    return trips


def benchmark_orderings(planner, trips=None):
    """Every ordering strategy on the same random trips, scored against the exact one."""
    trips = trips or random_trips(planner)
    acc = {k: {"optimal": 0, "gap": [], "time": [], "evals": [], "places": []} for k in ORDERINGS}
    for t in trips:
        out = planner.compare_orderings(**t)
        for r in out["results"]:
            a = acc[r["key"]]
            a["optimal"] += r["optimal"]
            a["gap"].append(r["score_gap_pct"])
            a["time"].append(r["time_ms"])
            a["evals"].append(r["work"])
            a["places"].append(r["places_visited"])
    return {"trips": len(trips), "results": [{
        "key": k, "label": ORDERINGS[k][0],
        "optimal_pct": round(100 * a["optimal"] / len(trips), 1),
        "mean_score_gap_pct": round(statistics.mean(a["gap"]), 2),
        "worst_score_gap_pct": round(max(a["gap"]), 1),
        "mean_places": round(statistics.mean(a["places"]), 2),
        "mean_work": round(statistics.mean(a["evals"]), 1),
        "work_unit": WORK_UNIT[k],
        "median_ms": round(statistics.median(a["time"]), 3),
    } for k, a in acc.items()]}
