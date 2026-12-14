"""graph.py - the weighted road graph that every search runs on."""
import math

METRICS = ["minutes", "km"]
MIN_PER_KM = 0.5          # 120 km/h in a straight line: an optimistic drive time


def haversine_km(lat1, lng1, lat2, lng2):
    """Great-circle distance between two points in km."""
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dlat, dlng = p2 - p1, math.radians(lng2 - lng1)
    x = math.sin(dlat / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dlng / 2) ** 2
    return 6371 * 2 * math.asin(math.sqrt(x))


class RoadGraph:
    """Undirected weighted graph.

    nodes: name -> {lat, lng, kind}
    roads: [{id, a, b, minutes, km, closed?, reason?}]
    """

    def __init__(self, nodes, roads):
        self.nodes = nodes
        self.roads = {}
        self.adj = {n: [] for n in nodes}
        for r in roads:
            if r["a"] not in self.adj or r["b"] not in self.adj:
                raise ValueError(f"Road {r['id']} joins an unknown node: {r['a']} - {r['b']}")
            rid = int(r["id"])
            self.roads[rid] = {
                "id": rid, "a": r["a"], "b": r["b"],
                "minutes": float(r["minutes"]), "km": float(r["km"]),
                "closed": bool(r.get("closed", False)), "reason": r.get("reason", "") or "",
            }
            self.adj[r["a"]].append((r["b"], rid))
            self.adj[r["b"]].append((r["a"], rid))

    # ---------------------------------------------------------------- closures
    @property
    def default_closed(self):
        """Roads that are closed in the dataset (floods, landslides...)."""
        return frozenset(rid for rid, r in self.roads.items() if r["closed"])

    def closed_set(self, closed):
        """None -> the default closures; otherwise a validated frozenset of road ids."""
        if closed is None:
            return self.default_closed
        if not isinstance(closed, (list, tuple, set, frozenset)):
            raise ValueError("closed_roads must be a list of road ids.")
        out = set()
        for c in closed:
            try:
                rid = int(c)
            except (TypeError, ValueError):
                raise ValueError(f"Unknown road id: {c}")
            if rid not in self.roads:
                raise ValueError(f"Unknown road id: {c}")
            out.add(rid)
        return frozenset(out)

    # ---------------------------------------------------------------- queries
    def neighbours(self, node, closed):
        for nb, rid in self.adj[node]:
            if rid not in closed:
                yield nb, rid

    def cost(self, rid, metric):
        return self.roads[rid][metric]

    def straight_km(self, a, b):
        na, nb = self.nodes[a], self.nodes[b]
        return haversine_km(na["lat"], na["lng"], nb["lat"], nb["lng"])

    def heuristic(self, node, goal, metric):
        """Admissible estimate of the remaining cost (straight-line distance)."""
        km = self.straight_km(node, goal)
        return km * MIN_PER_KM if metric == "minutes" else km

    def path_totals(self, road_ids):
        minutes = sum(self.roads[r]["minutes"] for r in road_ids)
        km = round(sum(self.roads[r]["km"] for r in road_ids), 1)
        return minutes, km

    def coords(self, path):
        return [[self.nodes[n]["lat"], self.nodes[n]["lng"]] for n in path]

    def road_label(self, rid):
        r = self.roads[rid]
        return f"{r['a']} - {r['b']}"
