"""planner.py - the public face of the AI core.

Planner validates a trip request, builds a TripProblem (itinerary.py), runs the
chosen ordering strategy, and turns the result into the JSON the website shows.
It also offers the algorithm-lab features: comparing route searches, tracing one
search step by step, and comparing ordering strategies on the same trip.
"""
import time
from dataclasses import dataclass

from .graph import METRICS, RoadGraph
from .itinerary import ORDERINGS, TripProblem, run_ordering
from .scoring import get_scorer
from .search import METHODS, search
from .timeutil import plural, to_clock, to_minutes

MAX_PLACES = 10


@dataclass
class TripRequest:
    """A validated trip request."""
    start: str
    selected: list
    depart: int
    hours: float
    interests: list
    method: str
    metric: str
    closed: frozenset
    return_to_start: bool
    scorer: str
    ordering: str
    auto_picked: bool = False


class Planner:
    def __init__(self, nodes, places, roads, interests):
        self.nodes = nodes
        self.places = places
        self.interests_list = interests
        self.graph = RoadGraph(nodes, roads)
        self.starts = [n for n, v in nodes.items() if v["kind"] == "start"]

    # ================================================================ data for the website
    def get_setup(self):
        g = self.graph
        return {
            "starts": [{"name": n, **self._latlng(n)} for n in self.starts],
            "places": [{"name": n, **self._latlng(n),
                        "open": to_clock(to_minutes(p["open"])), "close": to_clock(to_minutes(p["close"])),
                        "visit_minutes": p["visit_minutes"], "tags": p["tags"], "description": p["description"]}
                       for n, p in sorted(self.places.items())],
            "junctions": [{"name": n, **self._latlng(n)} for n, v in self.nodes.items() if v["kind"] == "junction"],
            "roads": [{"id": r["id"], "a": r["a"], "b": r["b"], "minutes": r["minutes"], "km": r["km"],
                       "closed": r["closed"], "reason": r["reason"], "coords": g.coords([r["a"], r["b"]])}
                      for r in g.roads.values()],
            "interests": self.interests_list,
            "methods": METHODS,
            "metrics": METRICS,
            "orderings": [{"key": k, "label": v[0]} for k, v in ORDERINGS.items()],
            "max_places": MAX_PLACES,
        }

    def _latlng(self, name):
        return {"lat": self.nodes[name]["lat"], "lng": self.nodes[name]["lng"]}

    def matched(self, name, interests):
        return [t for t in self.places[name]["tags"] if t in interests]

    # ================================================================ route-search lab
    def compare_routes(self, start, goal, metric="minutes", closed=None):
        """All five strategies on the same start and goal; the cheapest are marked optimal."""
        closed = self.graph.closed_set(closed)
        rows = [search(self.graph, start, goal, m, metric, closed) for m in METHODS]
        costs = [r["cost"] for r in rows if r["found"]]
        best = min(costs) if costs else None
        for r in rows:
            r["optimal"] = r["found"] and abs(r["cost"] - best) < 1e-6
            r["coords"] = self.graph.coords(r["path"]) if r["found"] else []
        return rows

    def trace_route(self, start, goal, method="A*", metric="minutes", closed=None):
        """One search with every expansion recorded, for the step-by-step animation."""
        if start not in self.graph.adj or goal not in self.graph.adj:
            raise ValueError("Please choose a start and a goal on the map.")
        r = search(self.graph, start, goal, method, metric, self.graph.closed_set(closed), trace=True)
        r["coords"] = self.graph.coords(r["path"]) if r["found"] else []
        return r

    # ================================================================ trip planning
    def parse_request(self, start, selected, depart_text, hours, interests, method="A*", metric="minutes",
                      closed_roads=None, return_to_start=True, scorer="rules", ordering="exact"):
        """Validates the raw request. Raises ValueError with a friendly message."""
        if start not in self.starts:
            raise ValueError("Please choose a starting point.")
        try:
            depart = to_minutes(depart_text)
        except (ValueError, AttributeError, TypeError):
            raise ValueError("Please enter a valid leaving time (HH:MM).")
        try:
            hours = float(hours)
        except (TypeError, ValueError):
            raise ValueError("Please enter how many hours you have.")
        if not 1 <= hours <= 14:
            raise ValueError("Time available must be between 1 and 14 hours.")
        if method not in METHODS:
            raise ValueError(f"Unknown search method. Choose one of: {', '.join(METHODS)}.")
        if metric not in METRICS:
            raise ValueError("Optimise for 'minutes' (fastest) or 'km' (shortest).")
        if ordering not in ORDERINGS:
            raise ValueError(f"Unknown ordering strategy. Choose one of: {', '.join(ORDERINGS)}.")
        if not isinstance(selected, list) or not isinstance(interests, list):
            raise ValueError("places and interests must be lists.")
        closed = self.graph.closed_set(closed_roads)
        get_scorer(scorer)                                   # raises for an unknown scorer

        interests = [i for i in dict.fromkeys(interests) if i in self.interests_list]
        selected = list(dict.fromkeys(selected))
        for n in selected:
            if n not in self.places:
                raise ValueError("Unknown place: " + str(n))

        auto = False
        if not selected:
            if not interests:
                raise ValueError("Choose at least one place or one interest.")
            auto = True
            selected = self._auto_pick(start, interests, metric, closed)
        if len(selected) > MAX_PLACES:
            raise ValueError(f"Please choose at most {MAX_PLACES} places.")
        return TripRequest(start, selected, depart, hours, interests, method, metric, closed,
                           bool(return_to_start), scorer, ordering, auto)

    def _auto_pick(self, start, interests, metric, closed):
        """The nearest places (true cost) that match at least one interest."""
        candidates = [n for n in self.places if self.matched(n, interests)]
        legs = {n: search(self.graph, start, n, "UCS", metric, closed, keep_order=False) for n in candidates}
        reach = sorted((legs[n]["cost"], n) for n in candidates if legs[n]["found"])
        if not reach:
            raise ValueError("No place that matches your interests can be reached with the current road closures.")
        return [n for _, n in reach[:MAX_PLACES]]

    def build_problem(self, req):
        score_fn, cap = get_scorer(req.scorer)
        return TripProblem(self.graph, self.places, req.start, req.depart, req.hours, req.interests,
                           req.method, req.metric, req.closed, req.return_to_start, score_fn, cap)

    def plan_trip(self, start, selected, depart_text, hours, interests, method="A*", metric="minutes",
                  closed_roads=None, return_to_start=True, scorer="rules", ordering="exact"):
        began = time.perf_counter()
        req = self.parse_request(start, selected, depart_text, hours, interests, method, metric,
                                 closed_roads, return_to_start, scorer, ordering)
        problem = self.build_problem(req)
        itinerary, info = run_ordering(problem, req.selected, req.ordering)
        return self._response(req, problem, itinerary, info, began)

    def compare_orderings(self, **request):
        """Every ordering strategy on the same request (each with a fresh cache, so times are fair)."""
        req = self.parse_request(**request)
        rows = []
        for key in ORDERINGS:
            problem = self.build_problem(req)
            it, info = run_ordering(problem, req.selected, key)
            rows.append({**info, "score": round(it.score, 2), "places_visited": len(it.stops),
                         "stops": it.names, "finish": to_clock(it.end), "finish_min": round(it.end, 1),
                         "total_minutes": round(it.end - req.depart)})
        best = rows[0]                                      # the exact strategy comes first
        for r in rows:
            r["optimal"] = abs(r["score"] - best["score"]) < 1e-6 and r["finish_min"] <= best["finish_min"] + 0.5
            r["score_gap_pct"] = round(100 * (best["score"] - r["score"]) / best["score"], 1) if best["score"] else 0.0
        return {"places_requested": len(req.selected), "selected": req.selected,
                "auto_picked": req.auto_picked, "results": rows}

    # ================================================================ response
    def _response(self, req, problem, itinerary, info, began):
        g = self.graph
        chosen = itinerary.stops
        last = chosen[-1]["name"] if chosen else req.start
        last_clock = chosen[-1]["leave"] if chosen else float(req.depart)

        visited = {s["name"] for s in chosen}
        skipped = [{"name": n, "reason": self._why_skipped(n, req, problem, last, last_clock)}
                   for n in req.selected if n not in visited]

        stops, travel_t, travel_km, visit_t, wait_t = [], 0.0, 0.0, 0, 0.0
        for i, s in enumerate(chosen, start=1):
            n, p, r = s["name"], self.places[s["name"]], s["leg"]
            stops.append({
                "order": i, "name": n, **self._latlng(n),
                "description": p["description"], "tags": p["tags"], "matched": self.matched(n, req.interests),
                "opens": to_clock(to_minutes(p["open"])), "closes": to_clock(to_minutes(p["close"])),
                "arrive": to_clock(s["arrive"]), "begin": to_clock(s["begin"]), "leave": to_clock(s["leave"]),
                "open_min": to_minutes(p["open"]), "close_min": to_minutes(p["close"]),
                "arrive_min": round(s["arrive"], 1), "begin_min": round(s["begin"], 1),
                "leave_min": round(s["leave"], 1),
                "wait_minutes": round(s["wait"]), "visit_minutes": p["visit_minutes"],
                "travel_minutes": round(r["minutes"]), "travel_km": r["km"], "via": r["path"][1:-1],
                "route_names": r["path"], "route_roads": r["road_ids"], "route_coords": g.coords(r["path"]),
                "explored": r["expanded"], "search_ms": r["time_ms"], "score": round(s["score"], 2),
            })
            travel_t += r["minutes"]; travel_km += r["km"]; visit_t += p["visit_minutes"]; wait_t += s["wait"]

        return_leg, finish = None, last_clock
        if req.return_to_start and chosen:
            r = problem.leg(last, req.start)
            finish = last_clock + r["minutes"]
            return_leg = {"from": last, "to": req.start, "travel_minutes": round(r["minutes"]),
                          "travel_km": r["km"], "route_names": r["path"], "route_roads": r["road_ids"],
                          "route_coords": g.coords(r["path"]), "explored": r["expanded"],
                          "depart_min": round(last_clock, 1), "arrive_min": round(finish, 1),
                          "arrive": to_clock(finish)}
            travel_t += r["minutes"]; travel_km += r["km"]

        done = visited | set(req.selected)
        suggestions = [{"name": n, "matched": self.matched(n, req.interests), "description": p["description"]}
                       for n, p in sorted(self.places.items())
                       if n not in done and self.matched(n, req.interests)][:5]
        closed_list = sorted(req.closed)

        return {
            "start": {"name": req.start, **self._latlng(req.start)},
            "depart": to_clock(req.depart), "auto_picked": req.auto_picked,
            "settings": {"method": req.method, "metric": req.metric, "scorer": req.scorer,
                         "ordering": req.ordering, "ordering_label": info["label"],
                         "return_to_start": req.return_to_start, "hours": req.hours,
                         "closed_roads": closed_list, "closed_road_names": [g.road_label(c) for c in closed_list]},
            "stops": stops, "return_leg": return_leg, "skipped": skipped, "suggestions": suggestions,
            "summary": {
                "places_visited": len(stops), "places_requested": len(req.selected),
                "finish": to_clock(finish), "back_home": return_leg is not None,
                "depart_min": req.depart, "finish_min": round(finish, 1), "end_limit_min": problem.end_limit,
                "total_minutes": int(round(finish - req.depart)),
                "travel_minutes": int(round(travel_t)), "travel_km": round(travel_km, 1),
                "visit_minutes": visit_t, "wait_minutes": int(round(wait_t)),
                "nodes_explored": problem.stats["expanded"], "route_searches": problem.stats["searches"],
                "search_ms": round(problem.stats["search_ms"], 3),
                "itineraries_explored": info["explored"], "orders_evaluated": info["evaluations"],
                "score": round(itinerary.score, 2),
                "planning_ms": round((time.perf_counter() - began) * 1000, 2),
            },
        }

    def _why_skipped(self, name, req, problem, last, last_clock):
        """Plain-language reason, checked as if the place were the only stop."""
        p = self.places[name]
        alone, why = problem.try_stop(req.start, float(req.depart), name)
        if alone is None:
            code, d = why
            if code == "no_path":
                n = len(req.closed)
                return (f"No path: no open road connects {req.start} to {name}"
                        + (f" with {plural(n, 'road')} closed." if n else "."))
            if code == "closed":
                return (f"Closed on arrival: you would get there at {to_clock(d['arrive'])}, "
                        f"but it closes at {to_clock(d['close'])}.")
            if code == "closing":
                return (f"Not enough time before it closes at {to_clock(d['close'])}: you would arrive at "
                        f"{to_clock(d['arrive'])} and need {p['visit_minutes']} min there.")
            return (f"Too little time: even as the only stop you would finish at {to_clock(d['back'])}, "
                    f"which is past your {req.hours:g} hours.")
        if req.ordering != "exact":
            return "Not fitted by this ordering strategy. The exact strategy may fit it."
        after, _ = problem.try_stop(last, last_clock, name) if last != req.start else (None, None)
        return ("Fits on its own, but not together with the higher-value stops above"
                + ("." if after is None else f"; added at the end you would leave it at {to_clock(after['leave'])}."))
