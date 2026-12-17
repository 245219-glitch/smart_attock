# features.py - turns a finished trip plan into numbers a model can learn from.
# The SAME function is used for training and for predicting inside the app,
# so the two can never drift apart.

FEATURES = [
    "n_requested",     # places the visitor asked for
    "n_visited",       # places that fit into the day
    "visited_ratio",   # n_visited / n_requested
    "n_skipped",       # places left out (closed, no time, no road)
    "n_interests",     # interests the visitor ticked
    "match_ratio",     # share of visited places that match an interest
    "avg_matches",     # average number of matching tags per visited place
    "total_minutes",   # whole trip length, including the drive home
    "travel_minutes",  # time driving
    "visit_minutes",   # time at the places
    "wait_minutes",    # time spent waiting for places to open
    "total_km",        # distance driven
    "hours_available", # hours the visitor gave
    "time_used_ratio", # total_minutes / available minutes
    "objective_km",    # 1 = shortest distance chosen, 0 = fastest
    "closed_roads",    # roads closed by the visitor
    "depart_hour",     # leaving time as a decimal hour
]


def plan_features(plan, request):
    """plan = dict returned by Planner.plan_trip; request = what the visitor asked
    (interests, hours, depart "HH:MM", objective). Returns {feature: value}."""
    s = plan["summary"]
    stops = plan["stops"]
    interests = request.get("interests") or []
    hours = float(request.get("hours") or 8)
    depart = str(request.get("depart") or "09:00")
    depart_hour = int(depart[:2]) + int(depart[3:5]) / 60

    n_vis = s["places_visited"]
    n_req = max(1, s["places_requested"])
    matches = [len(st["matched"]) for st in stops]
    return {
        "n_requested": s["places_requested"],
        "n_visited": n_vis,
        "visited_ratio": n_vis / n_req,
        "n_skipped": len(plan["skipped"]),
        "n_interests": len(interests),
        "match_ratio": (sum(1 for m in matches if m > 0) / n_vis) if n_vis else 0.0,
        "avg_matches": (sum(matches) / n_vis) if n_vis else 0.0,
        "total_minutes": s["total_minutes"],
        "travel_minutes": s["travel_minutes"],
        "visit_minutes": s["visit_minutes"],
        "wait_minutes": s["wait_minutes"],
        "total_km": s["total_km"],
        "hours_available": hours,
        "time_used_ratio": s["total_minutes"] / (hours * 60),
        "objective_km": 1 if s.get("objective") == "km" else 0,
        "closed_roads": s.get("closed_roads", 0),
        "depart_hour": depart_hour,
    }


def to_vector(feature_dict):
    return [float(feature_dict[name]) for name in FEATURES]
