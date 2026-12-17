# planner.py - the AI part of Smart Attock (search over a road graph).
# Same style as Lab 8: get_g, get_h, get_f, a sorted frontier of paths and
# a visited list. The graph comes from the database.
#
# Two competing objectives:
#   "minutes" -> fastest route   (g = road minutes, h = straight km * 0.5)
#   "km"      -> shortest route  (g = road km,      h = straight km * 1.0)
# Obstacles: any road can be closed ("blocked"); the search then has to go
# around it, or report that no route exists.

import math
import time

from scoring import score_place

MIN_PER_KM = 0.5     # 120 km/h in a straight line: never faster than a real road
KM_PER_KM = 1.0      # a road is never shorter than the straight line
OBJECTIVES = ("minutes", "km")
MAX_PLACES = 8       # 8! = 40320 visiting orders is still quick
MAX_CACHED_LEGS = 20000   # every set of closed roads has its own legs, so the cache needs a ceiling


class PlanError(ValueError):
    """A problem the visitor can fix. `code` lets the website show it in any language."""
    def __init__(self, code, message, **params):
        super().__init__(message)
        self.code, self.params = code, params


def to_minutes(text):
    """"09:30" -> 570. Raises ValueError for anything that is not a real clock time."""
    h, m = str(text).split(":")
    h, m = int(h), int(m)
    if not (0 <= h <= 23 and 0 <= m <= 59):
        raise ValueError("Not a clock time: " + str(text))
    return h * 60 + m


def to_clock(minutes):
    minutes = int(round(minutes)) % 1440
    h, m = divmod(minutes, 60)
    suffix = "AM" if h < 12 else "PM"
    h12 = h % 12 or 12
    return f"{h12}:{str(m).zfill(2)} {suffix}"


class Planner:
    METHODS = ["BFS", "DFS", "UCS", "GBFS", "A*"]

    def __init__(self, nodes, places, roads, interests):
        """nodes: name->{lat,lng,kind}; places: name->{open,close,visit_minutes,tags,description}
        roads: [(a,b,minutes,km)]; interests: [str]"""
        self.nodes = nodes
        self.places = places
        self.interests_list = interests
        self.starts = [n for n, v in nodes.items() if v["kind"] == "start"]
        self.roads = [(a, b, minutes, km) for a, b, minutes, km in roads]

        # one weighted graph per objective (roads work both ways)
        self.weights = {"minutes": {n: {} for n in nodes}, "km": {n: {} for n in nodes}}
        self.graph = self.weights["minutes"]          # the "minutes" graph
        self.road_km = {}
        self.road_set = set()
        for a, b, minutes, km in self.roads:
            for x, y in ((a, b), (b, a)):
                self.weights["minutes"][x][y] = minutes
                self.weights["km"][x][y] = km
                self.road_km[(x, y)] = km
            self.road_set.add(frozenset((a, b)))
        self.leg_cache = {}

    # ---------- obstacles (closed roads) ----------
    def parse_closed(self, closed_roads):
        """[[a, b], ...] -> frozenset of closed roads. Raises ValueError for bad input."""
        blocked = set()
        if closed_roads is not None and not isinstance(closed_roads, (list, tuple)):
            raise PlanError("bad_road", "Closed roads must be a list of pairs.")
        for pair in closed_roads or []:
            if not isinstance(pair, (list, tuple)) or len(pair) != 2:
                raise PlanError("bad_road", "Each closed road must be a pair of places.")
            key = frozenset((str(pair[0]), str(pair[1])))
            if key not in self.road_set:
                raise PlanError("bad_road", "Unknown road: " + str(pair[0]) + " - " + str(pair[1]))
            blocked.add(key)
        return frozenset(blocked)

    def neighbours(self, node, objective="minutes", blocked=frozenset()):
        return [nb for nb in self.weights[objective].get(node, {})
                if frozenset((node, nb)) not in blocked]

    # ---------- heuristic ----------
    def straight_km(self, a, b):
        lat1 = math.radians(self.nodes[a]["lat"]); lat2 = math.radians(self.nodes[b]["lat"])
        dlat = lat2 - lat1
        dlng = math.radians(self.nodes[b]["lng"] - self.nodes[a]["lng"])
        x = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlng / 2) ** 2
        return 6371 * 2 * math.asin(math.sqrt(x))

    def build_heuristic(self, goal, objective="minutes"):
        factor = MIN_PER_KM if objective == "minutes" else KM_PER_KM
        return {n: round(self.straight_km(n, goal) * factor, 2) for n in self.graph}

    # ---------- g, h, f (Lab 8 style) ----------
    def get_g(self, path, objective="minutes"):
        w = self.weights[objective]
        return sum(w[path[i]][path[i + 1]] for i in range(len(path) - 1))

    def get_h(self, path, heuristic):
        return heuristic[path[-1]]

    def get_f(self, path, heuristic, objective="minutes"):
        return self.get_g(path, objective) + self.get_h(path, heuristic)

    def path_minutes(self, path):
        return self.get_g(path, "minutes")

    def path_km(self, path):
        return round(sum(self.road_km[(path[i], path[i + 1])] for i in range(len(path) - 1)), 1)

    # ---------- search strategies ----------
    # Every strategy uses the same frontier-of-paths + visited-list style.
    # Only the rule for choosing the next path from the frontier is different:
    #   BFS  : oldest path first (FIFO)         -> fewest roads, ignores the cost
    #   DFS  : newest path first (LIFO)         -> goes deep, first path found
    #   UCS  : smallest g(n)                    -> cheapest route, no heuristic
    #   GBFS : smallest h(n)                    -> looks only at the estimate
    #   A*   : smallest f(n) = g(n) + h(n)      -> cheapest route, fewer nodes
    def search(self, start, goal, method="A*", objective="minutes", blocked=frozenset(), trace=None):
        """Run one search strategy. Returns a dict with the path, its cost in the
        chosen objective, minutes, km, nodes expanded and run time.
        If the goal cannot be reached: found = False and path = None."""
        if method not in self.METHODS:
            raise ValueError("Unknown method: " + str(method))
        if objective not in OBJECTIVES:
            raise PlanError("bad_objective", "Choose fastest (minutes) or shortest (km).")
        if start not in self.graph or goal not in self.graph:
            raise ValueError("Unknown start or goal.")

        heuristic = self.build_heuristic(goal, objective)
        began = time.perf_counter()
        frontier = [[start]]
        visited = []
        order = []                       # nodes in the order they were expanded
        result = None

        while frontier:
            if method == "BFS":
                path = frontier.pop(0)
            elif method == "DFS":
                path = frontier.pop()
            else:
                if method == "UCS":
                    frontier.sort(key=lambda p: self.get_g(p, objective))
                elif method == "GBFS":
                    frontier.sort(key=lambda p: self.get_h(p, heuristic))
                else:
                    frontier.sort(key=lambda p: self.get_f(p, heuristic, objective))
                path = frontier.pop(0)

            node = path[-1]
            if node in visited:
                continue
            visited.append(node)
            order.append(node)
            if trace is not None:
                trace.append({"node": node, "path": path, "g": self.get_g(path, objective),
                              "h": self.get_h(path, heuristic),
                              "f": round(self.get_f(path, heuristic, objective), 1)})

            if node == goal:
                result = path
                break
            for neighbour in self.neighbours(node, objective, blocked):
                if neighbour not in visited:
                    frontier.append(path + [neighbour])

        elapsed = (time.perf_counter() - began) * 1000
        out = {"method": method, "objective": objective, "found": result is not None,
               "path": result, "cost": None, "minutes": None, "km": None,
               "expanded": len(visited), "order": order, "time_ms": round(elapsed, 3)}
        if result is not None:
            out["cost"] = self.get_g(result, objective)
            out["minutes"] = self.path_minutes(result)
            out["km"] = self.path_km(result)
        return out

    def compare(self, start, goal, objective="minutes", blocked=frozenset()):
        """Run all five strategies on the same start/goal and mark the cheapest."""
        rows = [self.search(start, goal, m, objective, blocked) for m in self.METHODS]
        costs = [r["cost"] for r in rows if r["found"]]
        best = min(costs) if costs else None
        for r in rows:
            r["optimal"] = r["found"] and abs(r["cost"] - best) < 1e-9
        return rows

    def a_star(self, start, goal, trace=None, objective="minutes", blocked=frozenset()):
        """A* only. Returns (path, cost in the chosen objective, nodes_explored);
        path is None when the goal cannot be reached. trace = optional list that
        receives one dict per explored node (used by the console demo)."""
        key = (start, goal, objective, blocked)
        if trace is None and key in self.leg_cache:
            return self.leg_cache[key]
        r = self.search(start, goal, "A*", objective, blocked, trace)
        result = (r["path"], r["cost"], r["expanded"])
        if trace is None:
            if len(self.leg_cache) >= MAX_CACHED_LEGS:
                self.leg_cache.clear()
            self.leg_cache[key] = result
        return result

    # ---------- interests ----------
    def matched(self, name, interests):
        return [t for t in self.places[name]["tags"] if t in interests]

    def score(self, name, interests):
        return score_place(self.places[name], interests, {"name": name})

    # ---------- visiting order ----------
    def try_stop(self, state, name, trip):
        """Drive from where we are to `name` and see whether the stop works.
        Returns (new state, None) or (same state, why it was left out)."""
        path, _, explored = self.a_star(state["here"], name, objective=trip["objective"], blocked=trip["blocked"])
        if path is None:
            return state, {"name": name, "code": "no_route", "params": {"from": state["here"]},
                           "reason": "No road route exists from " + state["here"] + " to " + name + "."}
        cost, p = self.path_minutes(path), self.places[name]
        arrive = state["clock"] + cost
        open_m, close_m = to_minutes(p["open"]), to_minutes(p["close"])
        wait = max(0, open_m - arrive)
        leave = arrive + wait + p["visit_minutes"]
        # a round trip must also leave enough time for the drive home
        home = 0
        if trip["round_trip"]:
            home = self.path_minutes(self.a_star(name, trip["start"], objective=trip["objective"],
                                                 blocked=trip["blocked"])[0])
        if arrive >= close_m:
            return state, {"name": name, "code": "closed", "params": {"arrive": to_clock(arrive), "close": to_clock(close_m)},
                           "reason": f"Already closed when you would arrive at {to_clock(arrive)} (closes {to_clock(close_m)})."}
        if leave > close_m:
            return state, {"name": name, "code": "closes_soon", "params": {"arrive": to_clock(arrive), "close": to_clock(close_m)},
                           "reason": f"Not enough time before it closes at {to_clock(close_m)}. You would arrive at {to_clock(arrive)}."}
        if leave + home > trip["end_limit"]:
            hours = round(trip["budget"] / 60, 1)
            what = "be home" if trip["round_trip"] else "finish"
            return state, {"name": name, "code": "over_budget_home" if trip["round_trip"] else "over_budget",
                           "params": {"hours": hours, "finish": to_clock(leave + home)},
                           "reason": f"Does not fit in your {hours} hours. You would {what} at {to_clock(leave + home)}."}
        km = self.path_km(path)
        stop = {"name": name, "path": path, "travel": cost, "km": km, "explored": explored,
                "arrive": arrive, "wait": wait, "begin": arrive + wait, "leave": leave}
        return {"clock": leave, "here": name, "km": state["km"] + km,
                "score": state["score"] + self.score(name, trip["interests"]),
                "stops": state["stops"] + [stop]}, None

    def finish(self, state, skipped, trip):
        """Add the drive home (round trips) and the totals used to compare orders."""
        back = None
        if trip["round_trip"] and state["stops"]:
            path, _, explored = self.a_star(state["here"], trip["start"], objective=trip["objective"], blocked=trip["blocked"])
            back = {"path": path, "travel": self.path_minutes(path), "km": self.path_km(path), "explored": explored}
        return {"stops": state["stops"], "skipped": skipped, "score": state["score"], "back": back,
                "end": state["clock"] + (back["travel"] if back else 0),
                "km_total": round(state["km"] + (back["km"] if back else 0), 1)}

    def best_order(self, selected, trip):
        """Search every visiting order, sharing work between orders that begin the same way.
        Highest score wins; equal scores are decided by the earlier finish (or fewer km).
        Branch and bound: a branch is dropped as soon as visiting everything that is
        left still could not beat the best plan found, so the answer is the same as
        trying all n! orders one by one."""
        worth = {n: self.score(n, trip["interests"]) for n in selected}
        by_time = trip["objective"] == "minutes"
        best = {"plan": None, "tie": None, "checked": 0}

        def visit(state, left, skipped):
            if not left:
                best["checked"] += 1
                r = self.finish(state, skipped, trip)
                tie = r["end"] if by_time else r["km_total"]
                b = best["plan"]
                if b is None or r["score"] > b["score"] or (r["score"] == b["score"] and tie < best["tie"]):
                    best["plan"], best["tie"] = r, tie
                return
            if best["plan"] is not None:
                ceiling = state["score"] + sum(worth[n] for n in left)
                so_far = state["clock"] if by_time else round(state["km"], 1)
                if ceiling < best["plan"]["score"] or (ceiling == best["plan"]["score"] and so_far >= best["tie"]):
                    return
            for i, name in enumerate(left):
                after, problem = self.try_stop(state, name, trip)
                visit(after, left[:i] + left[i + 1:], skipped + [problem] if problem else skipped)

        visit({"clock": trip["depart"], "here": trip["start"], "km": 0, "score": 0, "stops": []}, list(selected), [])
        return best["plan"], best["checked"]

    # ---------- data for the website ----------
    def get_setup(self):
        return {
            "starts": [{"name": n, "lat": self.nodes[n]["lat"], "lng": self.nodes[n]["lng"]} for n in self.starts],
            "places": [{"name": n, "lat": self.nodes[n]["lat"], "lng": self.nodes[n]["lng"],
                        "open": to_clock(to_minutes(p["open"])), "close": to_clock(to_minutes(p["close"])),
                        "visit_minutes": p["visit_minutes"], "tags": p["tags"], "description": p["description"]}
                       for n, p in self.places.items()],
            "interests": self.interests_list,
            "methods": self.METHODS,
            "nodes": {n: {"lat": v["lat"], "lng": v["lng"], "kind": v["kind"]} for n, v in self.nodes.items()},
            "roads": [{"a": a, "b": b, "minutes": m, "km": km} for a, b, m, km in self.roads],
            "objectives": [{"value": "minutes", "label": "Fastest", "hint": "least driving time"},
                           {"value": "km", "label": "Shortest", "hint": "fewest kilometres"}],
        }

    def plan_trip(self, start, selected, depart_text, hours, interests,
                  objective="minutes", closed_roads=None, round_trip=True):
        if not isinstance(start, str) or start not in self.starts:
            raise PlanError("bad_start", "Please choose a starting point.")
        try:
            depart = to_minutes(depart_text)
        except (ValueError, AttributeError):
            raise PlanError("bad_time", "Please enter a valid leaving time.")
        try:
            hours = float(hours)
        except (TypeError, ValueError):
            raise PlanError("bad_hours", "Please enter how many hours you have.")
        if not 1 <= hours <= 14:          # written this way so that "nan" is refused too
            raise PlanError("hours_range", "Time available must be between 1 and 14 hours.")
        if objective not in OBJECTIVES:
            raise PlanError("bad_objective", "Choose fastest (minutes) or shortest (km).")
        blocked = self.parse_closed(closed_roads)

        interests, selected = interests or [], selected or []
        if not isinstance(interests, (list, tuple)) or not isinstance(selected, (list, tuple)):
            raise PlanError("bad_list", "Places and interests must be lists.")
        interests = [i for i in self.interests_list if i in interests]
        for n in selected:
            if not isinstance(n, str) or n not in self.places:
                raise PlanError("unknown_place", "Unknown place: " + str(n), place=str(n)[:80])
        selected = list(dict.fromkeys(selected))

        auto_picked = False
        if not selected:
            selected = [n for n in self.places if self.matched(n, interests)]
            auto_picked = True
            if not selected:
                raise PlanError("nothing_chosen", "Choose at least one place or one interest.")
            # many places can match: keep the best MAX_PLACES (most matching interests, then nearest to the start)
            selected.sort(key=lambda n: (-len(self.matched(n, interests)), self.straight_km(start, n)))
            selected = selected[:MAX_PLACES]
        if len(selected) > MAX_PLACES:
            raise PlanError("too_many", f"Please choose at most {MAX_PLACES} places.", max=MAX_PLACES)

        budget = hours * 60
        trip = {"start": start, "depart": depart, "budget": budget, "end_limit": depart + budget,
                "interests": interests, "objective": objective, "blocked": blocked, "round_trip": bool(round_trip)}
        best, checked = self.best_order(selected, trip)

        stops_out, travel_t, visit_t, wait_t, explored_t = [], 0, 0, 0, 0
        for i, s in enumerate(best["stops"], start=1):
            n = s["name"]
            p = self.places[n]
            stops_out.append({
                "order": i, "name": n, "lat": self.nodes[n]["lat"], "lng": self.nodes[n]["lng"],
                "description": p["description"], "tags": p["tags"], "matched": self.matched(n, interests),
                "opens": to_clock(to_minutes(p["open"])), "closes": to_clock(to_minutes(p["close"])),
                "arrive": to_clock(s["arrive"]), "begin": to_clock(s["begin"]), "leave": to_clock(s["leave"]),
                "wait_minutes": s["wait"], "visit_minutes": p["visit_minutes"],
                "travel_minutes": s["travel"], "travel_km": s["km"], "via": s["path"][1:-1],
                "route_names": s["path"],
                "route_coords": [[self.nodes[x]["lat"], self.nodes[x]["lng"]] for x in s["path"]],
                "explored": s["explored"],
            })
            travel_t += s["travel"]; visit_t += p["visit_minutes"]
            wait_t += s["wait"]; explored_t += s["explored"]

        back = None
        if best["back"]:
            b = best["back"]
            back = {"name": start, "travel_minutes": b["travel"], "travel_km": b["km"], "arrive": to_clock(best["end"]),
                    "via": b["path"][1:-1], "route_names": b["path"], "explored": b["explored"],
                    "route_coords": [[self.nodes[x]["lat"], self.nodes[x]["lng"]] for x in b["path"]]}
            travel_t += b["travel"]; explored_t += b["explored"]

        done = {s["name"] for s in best["stops"]} | {s["name"] for s in best["skipped"]} | set(selected)
        suggestions = [{"name": n, "matched": self.matched(n, interests), "description": p["description"]}
                       for n, p in self.places.items() if n not in done and self.matched(n, interests)]

        return {
            "start": {"name": start, "lat": self.nodes[start]["lat"], "lng": self.nodes[start]["lng"]},
            "depart": to_clock(depart), "auto_picked": auto_picked,
            "stops": stops_out, "return": back, "skipped": best["skipped"], "suggestions": suggestions,
            "summary": {"places_visited": len(stops_out), "places_requested": len(selected),
                        "finish": to_clock(best["end"]), "total_minutes": int(best["end"] - depart),
                        "travel_minutes": travel_t, "total_km": best["km_total"],
                        "visit_minutes": visit_t, "wait_minutes": wait_t,
                        "nodes_explored": explored_t, "orders_tried": math.factorial(len(selected)),
                        "orders_completed": checked, "round_trip": bool(round_trip),
                        "score": best["score"], "objective": objective,
                        "closed_roads": len(blocked)},
        }
