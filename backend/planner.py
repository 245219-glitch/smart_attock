"""planner.py - the AI core of Smart Tourism.

Two levels of search:
  1. Route search (search.py): for each drive between two stops, BFS, DFS, UCS,
     Greedy Best-First or A* (default) finds a path through the road graph,
     optimising drive time ("minutes") or distance ("km") and avoiding closed roads.
  2. Itinerary search (this file): a depth-first branch-and-bound search over
     visiting orders. A stop is only added if the place is reachable, still open
     on arrival, can be visited before it closes, and still leaves time to drive
     home inside the user's hours. Among all feasible itineraries the planner
     keeps the one with the highest interest score, then the earliest finish.
     Pruning: an upper bound on the score still available, a lower bound on the
     finish time, and dominance (same position + same places visited but later
     and no better -> cut).
"""
import time

from scoring import get_scorer
from search import METHODS, METRICS, RoadGraph, search

MAX_PLACES = 10


def to_minutes(text):
    if not isinstance(text, str) or ":" not in text:
        raise ValueError("bad time")
    h, m = text.strip().split(":")[:2]
    h, m = int(h), int(m)
    if not (0 <= h <= 23 and 0 <= m <= 59):
        raise ValueError("bad time")
    return h * 60 + m


def to_clock(minutes):
    minutes = int(round(minutes))
    day, rest = divmod(minutes, 1440)
    h, m = divmod(rest, 60)
    suffix = "AM" if h < 12 else "PM"
    text = f"{h % 12 or 12}:{m:02d} {suffix}"
    return text + (" (+1 day)" if day >= 1 else "")


def plural(n, word):
    return f"{n} {word}{'' if n == 1 else 's'}"


class Planner:
    def __init__(self, nodes, places, roads, interests):
        """nodes: name -> {lat, lng, kind}
        places: name -> {open, close, visit_minutes, tags, description}
        roads: [{id, a, b, minutes, km, closed, reason}]; interests: [str]"""
        self.nodes = nodes
        self.places = places
        self.interests_list = interests
        self.graph = RoadGraph(nodes, roads)
        self.starts = [n for n, v in nodes.items() if v["kind"] == "start"]

    # ------------------------------------------------------------ helpers
    def closed_set(self, closed):
        if closed is None:
            return self.graph.default_closed
        if not isinstance(closed, (list, tuple, set, frozenset)):
            raise ValueError("closed_roads must be a list of road ids.")
        out = set()
        for c in closed:
            try:
                rid = int(c)
            except (TypeError, ValueError):
                raise ValueError(f"Unknown road id: {c}")
            if rid not in self.graph.roads:
                raise ValueError(f"Unknown road id: {c}")
            out.add(rid)
        return frozenset(out)

    def matched(self, name, interests):
        return [t for t in self.places[name]["tags"] if t in interests]

    def coords(self, path):
        return [[self.nodes[x]["lat"], self.nodes[x]["lng"]] for x in path]

    # ------------------------------------------------------------ algorithm comparison
    def compare(self, start, goal, metric="minutes", closed=None):
        """Run all five strategies on the same start/goal and mark the optimal ones."""
        closed = self.closed_set(closed)
        rows = [search(self.graph, start, goal, m, metric, closed) for m in METHODS]
        costs = [r["cost"] for r in rows if r["found"]]
        best = min(costs) if costs else None
        for r in rows:
            r["optimal"] = r["found"] and abs(r["cost"] - best) < 1e-6
            r["coords"] = self.coords(r["path"]) if r["found"] else []
        return rows

    # ------------------------------------------------------------ data for the website
    def get_setup(self):
        return {
            "starts": [{"name": n, "lat": self.nodes[n]["lat"], "lng": self.nodes[n]["lng"]} for n in self.starts],
            "places": [{"name": n, "lat": self.nodes[n]["lat"], "lng": self.nodes[n]["lng"],
                        "open": to_clock(to_minutes(p["open"])), "close": to_clock(to_minutes(p["close"])),
                        "visit_minutes": p["visit_minutes"], "tags": p["tags"], "description": p["description"]}
                       for n, p in sorted(self.places.items())],
            "junctions": [{"name": n, "lat": v["lat"], "lng": v["lng"]}
                          for n, v in self.nodes.items() if v["kind"] == "junction"],
            "roads": [{"id": r["id"], "a": r["a"], "b": r["b"], "minutes": r["minutes"], "km": r["km"],
                       "closed": r["closed"], "reason": r["reason"],
                       "coords": self.coords([r["a"], r["b"]])} for r in self.graph.roads.values()],
            "interests": self.interests_list,
            "methods": METHODS,
            "metrics": METRICS,
            "max_places": MAX_PLACES,
        }

    # ------------------------------------------------------------ trip planning
    def plan_trip(self, start, selected, depart_text, hours, interests, method="A*", metric="minutes",
                  closed_roads=None, return_to_start=True, scorer="rules"):
        began = time.perf_counter()

        # ---- validate the request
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
        if not isinstance(selected, list) or not isinstance(interests, list):
            raise ValueError("places and interests must be lists.")
        closed = self.closed_set(closed_roads)
        score_fn, score_cap = get_scorer(scorer)
        return_to_start = bool(return_to_start)

        interests = [i for i in dict.fromkeys(interests) if i in self.interests_list]
        selected = list(dict.fromkeys(selected))
        for n in selected:
            if n not in self.places:
                raise ValueError("Unknown place: " + str(n))

        auto_picked = False
        if not selected:
            if not interests:
                raise ValueError("Choose at least one place or one interest.")
            auto_picked = True
            # nearest matching places first (by true cost), so the auto-pick stays local
            candidates = [n for n in self.places if self.matched(n, interests)]
            legs = {n: search(self.graph, start, n, "UCS", metric, closed, keep_order=False) for n in candidates}
            reach = sorted((legs[n]["cost"], n) for n in candidates if legs[n]["found"])
            selected = [n for _, n in reach[:MAX_PLACES]]
            if not selected:
                raise ValueError("No place that matches your interests can be reached with the current road closures.")
        if len(selected) > MAX_PLACES:
            raise ValueError(f"Please choose at most {MAX_PLACES} places.")

        budget = hours * 60
        end_limit = depart + budget
        leg_cache, stats = {}, {"searches": 0, "expanded": 0, "search_ms": 0.0}

        def leg(a, b):
            key = (a, b)
            if key not in leg_cache:
                r = search(self.graph, a, b, method, metric, closed, keep_order=False)
                stats["searches"] += 1
                stats["expanded"] += r["expanded"]
                stats["search_ms"] += r["time_ms"]
                leg_cache[key] = r
            return leg_cache[key]

        def home_minutes(name):
            if not return_to_start:
                return 0.0
            r = leg(name, start)
            return r["minutes"] if r["found"] else None

        def try_stop(here, clock, name):
            """Returns (stop dict, None) if feasible, else (None, reason code + data)."""
            r = leg(here, name)
            if not r["found"]:
                return None, ("no_path", None)
            p = self.places[name]
            open_m, close_m, visit = to_minutes(p["open"]), to_minutes(p["close"]), p["visit_minutes"]
            arrive = clock + r["minutes"]
            wait = max(0.0, open_m - arrive)
            begin = arrive + wait
            leave = begin + visit
            back = home_minutes(name)
            if arrive >= close_m:
                return None, ("closed", {"arrive": arrive, "close": close_m})
            if leave > close_m:
                return None, ("closing", {"arrive": arrive, "close": close_m, "leave": leave})
            if back is None or leave + back > end_limit:
                return None, ("time", {"leave": leave, "back": (back or 0) + leave})
            return {"name": name, "leg": r, "arrive": arrive, "wait": wait, "begin": begin,
                    "leave": leave}, None

        # ---- branch-and-bound over visiting orders
        def place_score(here, name, r):
            return score_fn(self.places[name], interests, {"drive_minutes": r["minutes"], "from": here})

        upper_each = {n: (score_cap if score_cap is not None
                          else score_fn(self.places[n], interests, {})) for n in selected}
        best = {"score": -1.0, "end": float("inf"), "stops": []}
        seen = {}                       # (here, visited set) -> (score, clock) already explored
        explored = [0]

        def finish_time(here, clock):
            back = home_minutes(here) if here != start else 0.0
            return clock + (back or 0.0)

        def dfs(here, clock, remaining, stops, score):
            explored[0] += 1
            end = finish_time(here, clock)
            if score > best["score"] + 1e-9 or (abs(score - best["score"]) <= 1e-9 and end < best["end"] - 1e-9):
                best.update(score=score, end=end, stops=list(stops))
            if not remaining:
                return
            upper = score + sum(upper_each[n] for n in remaining)
            if upper < best["score"] - 1e-9:
                return
            if abs(upper - best["score"]) <= 1e-9:
                # only a tie is possible, so it must visit everything left and finish earlier
                min_visits = sum(self.places[n]["visit_minutes"] for n in remaining)
                if clock + min_visits >= best["end"]:
                    return
            key = (here, frozenset(s["name"] for s in stops))
            prev = seen.get(key)
            if prev is not None and prev[0] >= score - 1e-9 and prev[1] <= clock + 1e-9:
                return
            seen[key] = (score, clock)
            for name in remaining:
                stop, _ = try_stop(here, clock, name)
                if stop is None:
                    continue
                stop["score"] = place_score(here, name, stop["leg"])
                rest = [n for n in remaining if n != name]
                stops.append(stop)
                dfs(name, stop["leave"], rest, stops, score + stop["score"])
                stops.pop()

        dfs(start, float(depart), selected, [], 0.0)
        chosen = best["stops"]
        last = chosen[-1]["name"] if chosen else start
        last_clock = chosen[-1]["leave"] if chosen else float(depart)

        # ---- explain every place that was left out
        visited_names = {s["name"] for s in chosen}
        skipped = []
        for name in selected:
            if name in visited_names:
                continue
            skipped.append({"name": name, "reason": self._why_skipped(name, start, depart, hours, try_stop,
                                                                       last, last_clock, closed)})

        # ---- build the response
        stops_out, travel_t, travel_km, visit_t, wait_t = [], 0.0, 0.0, 0, 0.0
        for i, s in enumerate(chosen, start=1):
            n, p, r = s["name"], self.places[s["name"]], s["leg"]
            stops_out.append({
                "order": i, "name": n, "lat": self.nodes[n]["lat"], "lng": self.nodes[n]["lng"],
                "description": p["description"], "tags": p["tags"], "matched": self.matched(n, interests),
                "opens": to_clock(to_minutes(p["open"])), "closes": to_clock(to_minutes(p["close"])),
                "arrive": to_clock(s["arrive"]), "begin": to_clock(s["begin"]), "leave": to_clock(s["leave"]),
                "wait_minutes": round(s["wait"]), "visit_minutes": p["visit_minutes"],
                "travel_minutes": round(r["minutes"]), "travel_km": r["km"], "via": r["path"][1:-1],
                "route_names": r["path"], "route_roads": r["road_ids"], "route_coords": self.coords(r["path"]),
                "explored": r["expanded"], "search_ms": r["time_ms"], "score": round(s["score"], 2),
            })
            travel_t += r["minutes"]; travel_km += r["km"]; visit_t += p["visit_minutes"]; wait_t += s["wait"]

        return_leg = None
        finish = last_clock
        if return_to_start and chosen:
            r = leg(last, start)
            return_leg = {"from": last, "to": start, "travel_minutes": round(r["minutes"]), "travel_km": r["km"],
                          "route_names": r["path"], "route_roads": r["road_ids"],
                          "route_coords": self.coords(r["path"]), "explored": r["expanded"],
                          "arrive": to_clock(last_clock + r["minutes"])}
            travel_t += r["minutes"]; travel_km += r["km"]
            finish = last_clock + r["minutes"]

        done = visited_names | set(selected)
        suggestions = [{"name": n, "matched": self.matched(n, interests), "description": p["description"]}
                       for n, p in sorted(self.places.items()) if n not in done and self.matched(n, interests)][:5]

        closed_list = sorted(closed)
        return {
            "start": {"name": start, "lat": self.nodes[start]["lat"], "lng": self.nodes[start]["lng"]},
            "depart": to_clock(depart), "auto_picked": auto_picked,
            "settings": {"method": method, "metric": metric, "scorer": scorer, "return_to_start": return_to_start,
                         "hours": hours, "closed_roads": closed_list,
                         "closed_road_names": [f"{self.graph.roads[c]['a']} - {self.graph.roads[c]['b']}"
                                               for c in closed_list]},
            "stops": stops_out, "return_leg": return_leg, "skipped": skipped, "suggestions": suggestions,
            "summary": {"places_visited": len(stops_out), "places_requested": len(selected),
                        "finish": to_clock(finish), "back_home": return_leg is not None,
                        "total_minutes": int(round(finish - depart)),
                        "travel_minutes": int(round(travel_t)), "travel_km": round(travel_km, 1),
                        "visit_minutes": visit_t, "wait_minutes": int(round(wait_t)),
                        "nodes_explored": stats["expanded"], "route_searches": stats["searches"],
                        "search_ms": round(stats["search_ms"], 3),
                        "itineraries_explored": explored[0],
                        "score": round(best["score"], 2) if best["score"] >= 0 else 0,
                        "planning_ms": round((time.perf_counter() - began) * 1000, 2)},
        }

    def _why_skipped(self, name, start, depart, hours, try_stop, last, last_clock, closed):
        """Plain-language reason, checked as if the place were the only stop."""
        p = self.places[name]
        alone, why = try_stop(start, float(depart), name)
        if alone is None:
            code, d = why
            if code == "no_path":
                n_closed = len(closed)
                return (f"No path: no open road connects {start} to {name}"
                        + (f" with {plural(n_closed, 'road')} closed." if n_closed else "."))
            if code == "closed":
                return (f"Closed on arrival: you would get there at {to_clock(d['arrive'])}, "
                        f"but it closes at {to_clock(d['close'])}.")
            if code == "closing":
                return (f"Not enough time before it closes at {to_clock(d['close'])}: you would arrive at "
                        f"{to_clock(d['arrive'])} and need {p['visit_minutes']} min there.")
            return (f"Too little time: even as the only stop you would finish at {to_clock(d['back'])}, "
                    f"which is past your {hours:g} hours.")
        if last == start:
            return "Could not be fitted into this plan."
        after, _ = try_stop(last, last_clock, name)
        return ("Fits on its own, but not together with the higher-value stops above"
                + ("." if after is None else f"; added at the end you would leave it at {to_clock(after['leave'])}."))
