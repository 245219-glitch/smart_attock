# planner.py - the AI part of Smart Attock (A* search over a road graph).
# Same style as Lab 8: get_g, get_h, get_f, a sorted frontier of paths and
# a visited list. The graph now comes from the database instead of a JSON file.

import math
import time
from itertools import permutations

from scoring import score_place

MIN_PER_KM = 0.5   # 120 km/h straight line -> heuristic never overestimates


def to_minutes(text):
    h, m = text.split(":")
    return int(h) * 60 + int(m)


def to_clock(minutes):
    minutes = int(round(minutes)) % 1440
    h, m = divmod(minutes, 60)
    suffix = "AM" if h < 12 else "PM"
    h12 = h % 12 or 12
    return f"{h12}:{str(m).zfill(2)} {suffix}"


class Planner:
    def __init__(self, nodes, places, roads, interests):
        """nodes: name->{lat,lng,kind}; places: name->{open,close,visit_minutes,tags,description}
        roads: [(a,b,minutes,km)]; interests: [str]"""
        self.nodes = nodes
        self.places = places
        self.interests_list = interests
        self.starts = [n for n, v in nodes.items() if v["kind"] == "start"]
        self.graph = {n: {} for n in nodes}
        self.road_km = {}
        for a, b, minutes, km in roads:
            self.graph[a][b] = minutes
            self.graph[b][a] = minutes
            self.road_km[(a, b)] = km
            self.road_km[(b, a)] = km
        self.leg_cache = {}

    # ---------- heuristic ----------
    def straight_km(self, a, b):
        lat1 = math.radians(self.nodes[a]["lat"]); lat2 = math.radians(self.nodes[b]["lat"])
        dlat = lat2 - lat1
        dlng = math.radians(self.nodes[b]["lng"] - self.nodes[a]["lng"])
        x = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlng / 2) ** 2
        return 6371 * 2 * math.asin(math.sqrt(x))

    def build_heuristic(self, goal):
        return {n: round(self.straight_km(n, goal) * MIN_PER_KM, 2) for n in self.graph}

    # ---------- A* (Lab 8 style) ----------
    def get_g(self, path):
        return sum(self.graph[path[i]][path[i + 1]] for i in range(len(path) - 1))

    def get_h(self, path, heuristic):
        return heuristic[path[-1]]

    def get_f(self, path, heuristic):
        return self.get_g(path) + self.get_h(path, heuristic)

    def a_star(self, start, goal, trace=None):
        """Returns (path, minutes, nodes_explored). trace = optional list that
        receives one dict per explored node (used by the 'How A* thinks' view)."""
        key = (start, goal)
        if key in self.leg_cache and trace is None:
            return self.leg_cache[key]
        heuristic = self.build_heuristic(goal)
        frontier = [[start]]
        visited = []
        while frontier:
            frontier.sort(key=lambda p: self.get_f(p, heuristic))
            path = frontier.pop(0)
            node = path[-1]
            if node in visited:
                continue
            visited.append(node)
            if trace is not None:
                trace.append({"node": node, "path": path, "g": self.get_g(path),
                              "h": self.get_h(path, heuristic),
                              "f": round(self.get_f(path, heuristic), 1)})
            if node == goal:
                result = (path, self.get_g(path), len(visited))
                self.leg_cache[key] = result
                return result
            for nb in self.graph[node]:
                frontier.append(path + [nb])
        return None, None, len(visited)      # goal unreachable

    def path_km(self, path):
        return sum(self.road_km[(path[i], path[i + 1])] for i in range(len(path) - 1))


    # ---------- other permitted search strategies (for comparison) ----------
    # Every strategy uses the same frontier-of-paths + visited-list style as A*.
    # Only the rule for choosing the next path from the frontier is different:
    #   BFS  : oldest path first (FIFO)         -> fewest roads, ignores minutes
    #   DFS  : newest path first (LIFO)         -> goes deep, first path found
    #   UCS  : smallest g(n)                    -> cheapest route, no heuristic
    #   GBFS : smallest h(n)                    -> looks only at the estimate
    #   A*   : smallest f(n) = g(n) + h(n)      -> cheapest route, fewer nodes
    METHODS = ["BFS", "DFS", "UCS", "GBFS", "A*"]

    def search(self, start, goal, method="A*"):
        """Run one search strategy. Returns a dict with the path, its cost in
        minutes, km, how many nodes were expanded and the run time.
        If the goal cannot be reached: found = False and path = None."""
        if method not in self.METHODS:
            raise ValueError("Unknown method: " + str(method))
        if start not in self.graph or goal not in self.graph:
            raise ValueError("Unknown start or goal.")

        heuristic = self.build_heuristic(goal)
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
                    frontier.sort(key=lambda p: self.get_g(p))
                elif method == "GBFS":
                    frontier.sort(key=lambda p: self.get_h(p, heuristic))
                else:
                    frontier.sort(key=lambda p: self.get_f(p, heuristic))
                path = frontier.pop(0)

            node = path[-1]
            if node in visited:
                continue
            visited.append(node)
            order.append(node)

            if node == goal:
                result = path
                break
            for neighbour in self.graph[node]:
                if neighbour not in visited:
                    frontier.append(path + [neighbour])

        elapsed = (time.perf_counter() - began) * 1000
        if result is None:
            return {"method": method, "found": False, "path": None, "minutes": None,
                    "km": None, "expanded": len(visited), "order": order,
                    "time_ms": round(elapsed, 3)}
        return {"method": method, "found": True, "path": result,
                "minutes": self.get_g(result), "km": self.path_km(result),
                "expanded": len(visited), "order": order,
                "time_ms": round(elapsed, 3)}

    def compare(self, start, goal):
        """Run all five strategies on the same start/goal and mark the cheapest."""
        rows = [self.search(start, goal, m) for m in self.METHODS]
        found = [r["minutes"] for r in rows if r["found"]]
        best = min(found) if found else None
        for r in rows:
            r["optimal"] = r["found"] and r["minutes"] == best
        return rows

    # ---------- interests ----------
    def matched(self, name, interests):
        return [t for t in self.places[name]["tags"] if t in interests]

    def score(self, name, interests):
        return score_place(self.places[name], interests, {"name": name})

    # ---------- simulate one visiting order ----------
    def simulate(self, order, start, depart, budget, interests):
        clock, here, end_limit = depart, start, depart + budget
        stops, skipped, score = [], [], 0
        for name in order:
            path, cost, explored = self.a_star(here, name)
            if path is None:
                # no road connects the last stop to this place
                skipped.append({"name": name, "reason": "No road route exists from " + here + " to " + name + "."})
                continue
            arrive = clock + cost
            p = self.places[name]
            open_m, close_m, visit = to_minutes(p["open"]), to_minutes(p["close"]), p["visit_minutes"]
            wait = max(0, open_m - arrive)
            begin = arrive + wait
            leave = begin + visit
            if arrive >= close_m:
                skipped.append({"name": name, "reason": f"Already closed when you would arrive at {to_clock(arrive)} (closes {to_clock(close_m)})."})
            elif leave > close_m:
                skipped.append({"name": name, "reason": f"Not enough time before it closes at {to_clock(close_m)}. You would arrive at {to_clock(arrive)}."})
            elif leave > end_limit:
                skipped.append({"name": name, "reason": f"Does not fit in your {round(budget / 60, 1)} hours. You would finish at {to_clock(leave)}."})
            else:
                stops.append({"name": name, "path": path, "travel": cost, "km": self.path_km(path),
                              "explored": explored, "arrive": arrive, "wait": wait,
                              "begin": begin, "leave": leave})
                score += self.score(name, interests)
                clock, here = leave, name
        return {"stops": stops, "skipped": skipped, "score": score, "end": clock}

    # ---------- data for the website ----------
    def get_setup(self):
        return {
            "starts": [{"name": n, "lat": self.nodes[n]["lat"], "lng": self.nodes[n]["lng"]} for n in self.starts],
            "places": [{"name": n, "lat": self.nodes[n]["lat"], "lng": self.nodes[n]["lng"],
                        "open": to_clock(to_minutes(p["open"])), "close": to_clock(to_minutes(p["close"])),
                        "visit_minutes": p["visit_minutes"], "tags": p["tags"], "description": p["description"]}
                       for n, p in self.places.items()],
            "interests": self.interests_list,
        }

    def plan_trip(self, start, selected, depart_text, hours, interests):
        if start not in self.starts:
            raise ValueError("Please choose a starting point.")
        try:
            depart = to_minutes(depart_text)
        except (ValueError, AttributeError):
            raise ValueError("Please enter a valid leaving time.")
        try:
            hours = float(hours)
        except (TypeError, ValueError):
            raise ValueError("Please enter how many hours you have.")
        if hours < 1 or hours > 14:
            raise ValueError("Time available must be between 1 and 14 hours.")

        interests = [i for i in interests if i in self.interests_list]
        selected = list(dict.fromkeys(selected))
        for n in selected:
            if n not in self.places:
                raise ValueError("Unknown place: " + str(n))

        auto_picked = False
        if not selected:
            selected = [n for n in self.places if self.matched(n, interests)]
            auto_picked = True
            if not selected:
                raise ValueError("Choose at least one place or one interest.")
        if len(selected) > 8:
            raise ValueError("Please choose at most 8 places.")

        budget = hours * 60
        best = None
        for order in permutations(selected):
            r = self.simulate(order, start, depart, budget, interests)
            if best is None or r["score"] > best["score"] or \
               (r["score"] == best["score"] and r["end"] < best["end"]):
                best = r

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

        done = {s["name"] for s in best["stops"]} | {s["name"] for s in best["skipped"]} | set(selected)
        suggestions = [{"name": n, "matched": self.matched(n, interests), "description": p["description"]}
                       for n, p in self.places.items() if n not in done and self.matched(n, interests)]

        return {
            "start": {"name": start, "lat": self.nodes[start]["lat"], "lng": self.nodes[start]["lng"]},
            "depart": to_clock(depart), "auto_picked": auto_picked,
            "stops": stops_out, "skipped": best["skipped"], "suggestions": suggestions,
            "summary": {"places_visited": len(stops_out), "places_requested": len(selected),
                        "finish": to_clock(best["end"]), "total_minutes": int(best["end"] - depart),
                        "travel_minutes": travel_t, "visit_minutes": visit_t, "wait_minutes": wait_t,
                        "nodes_explored": explored_t, "orders_tried": math.factorial(len(selected)),
                        "score": best["score"]},
        }