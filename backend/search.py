"""search.py - uninformed and informed search over the Smart Tourism road graph.

Five strategies share one graph-search loop. Each keeps a frontier of partial
paths and a visited (closed) set; they differ only in which path is taken from
the frontier next:

    BFS  : oldest path first (FIFO queue)  -> fewest roads, ignores cost
    DFS  : newest path first (LIFO stack)  -> goes deep, first path it meets
    UCS  : smallest g(n)                   -> cheapest path, no heuristic
    GBFS : smallest h(n)                   -> follows the estimate only
    A*   : smallest f(n) = g(n) + h(n)     -> cheapest path, fewer expansions

Two cost metrics are supported, so the user can choose between competing goals:
    "minutes" - fastest route (drive time)
    "km"      - shortest route (distance)

Heuristics (straight-line / haversine distance to the goal):
    km      : h(n) = straight_km(n, goal)
    minutes : h(n) = straight_km(n, goal) * MIN_PER_KM   (as if driving at 120 km/h)
A road can never be shorter than the straight line, and no road in the dataset
is faster than 120 km/h in a straight line, so both heuristics are admissible and
consistent. check_heuristic() verifies this against true costs for every node pair.

Roads can be closed (obstacles). A closed road is simply not expanded. If no open
road connects start and goal the search returns found=False instead of crashing.
"""
import heapq
import math
import time
from collections import deque

METHODS = ["BFS", "DFS", "UCS", "GBFS", "A*"]
METRICS = ["minutes", "km"]
MIN_PER_KM = 0.5          # 120 km/h straight-line speed -> optimistic drive time
EPS = 1e-9


def haversine_km(lat1, lng1, lat2, lng2):
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dlat, dlng = p2 - p1, math.radians(lng2 - lng1)
    x = math.sin(dlat / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dlng / 2) ** 2
    return 6371 * 2 * math.asin(math.sqrt(x))


class RoadGraph:
    """Undirected weighted graph. nodes: name -> {lat, lng, kind};
    roads: [{id, a, b, minutes, km, closed?, reason?}]"""

    def __init__(self, nodes, roads):
        self.nodes = nodes
        self.roads = {}
        self.adj = {n: [] for n in nodes}
        for r in roads:
            if r["a"] not in self.adj or r["b"] not in self.adj:
                raise ValueError(f"Road {r['id']} joins an unknown node: {r['a']} - {r['b']}")
            rid = int(r["id"])
            self.roads[rid] = {"id": rid, "a": r["a"], "b": r["b"], "minutes": float(r["minutes"]),
                               "km": float(r["km"]), "closed": bool(r.get("closed", False)),
                               "reason": r.get("reason", "") or ""}
            self.adj[r["a"]].append((r["b"], rid))
            self.adj[r["b"]].append((r["a"], rid))

    @property
    def default_closed(self):
        return frozenset(rid for rid, r in self.roads.items() if r["closed"])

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
        km = self.straight_km(node, goal)
        return km * MIN_PER_KM if metric == "minutes" else km

    def path_totals(self, road_ids):
        return (sum(self.roads[r]["minutes"] for r in road_ids),
                round(sum(self.roads[r]["km"] for r in road_ids), 1))


def _clean_closed(graph, closed):
    if closed is None:
        return graph.default_closed
    return frozenset(int(c) for c in closed if int(c) in graph.roads)


def search(graph, start, goal, method="A*", metric="minutes", closed=None, keep_order=True):
    """Run one strategy from start to goal.

    Returns a dict: method, metric, found, path (node names), road_ids, cost
    (in the chosen metric), minutes, km, expanded (nodes taken off the frontier
    and expanded), generated (paths added to the frontier), max_frontier,
    time_ms and order (expansion order)."""
    if method not in METHODS:
        raise ValueError(f"Unknown search method: {method}. Use one of {', '.join(METHODS)}.")
    if metric not in METRICS:
        raise ValueError(f"Unknown cost metric: {metric}. Use 'minutes' or 'km'.")
    if start not in graph.adj or goal not in graph.adj:
        raise ValueError("Unknown start or goal.")
    closed = _clean_closed(graph, closed)

    began = time.perf_counter()
    h = (lambda n: graph.heuristic(n, goal, metric)) if method in ("GBFS", "A*") else (lambda n: 0.0)
    counter = 0                             # tie-breaker: equal priorities leave in insertion order
    # a frontier entry is (g, path, road_ids)
    if method == "BFS":
        frontier = deque([(0.0, [start], [])])
    elif method == "DFS":
        frontier = [(0.0, [start], [])]
    else:
        frontier = [(_priority(method, 0.0, h(start)), counter, 0.0, [start], [])]
    visited, order = set(), []
    generated, max_frontier = 1, 1
    found = None

    while frontier:
        if method == "BFS":
            g, path, rids = frontier.popleft()
        elif method == "DFS":
            g, path, rids = frontier.pop()
        else:
            _, _, g, path, rids = heapq.heappop(frontier)

        node = path[-1]
        if node in visited:
            continue
        visited.add(node)
        if keep_order:
            order.append(node)
        if node == goal:
            found = (g, path, rids)
            break

        children = [(nb, rid) for nb, rid in graph.neighbours(node, closed) if nb not in visited]
        if method == "DFS":
            children.reverse()              # so the first-listed neighbour is explored first
        for nb, rid in children:
            ng = g + graph.cost(rid, metric)
            entry_path, entry_rids = path + [nb], rids + [rid]
            if method in ("BFS", "DFS"):
                frontier.append((ng, entry_path, entry_rids))
            else:
                counter += 1
                heapq.heappush(frontier, (_priority(method, ng, h(nb)), counter, ng, entry_path, entry_rids))
            generated += 1
        max_frontier = max(max_frontier, len(frontier))

    elapsed_ms = (time.perf_counter() - began) * 1000
    out = {"method": method, "metric": metric, "start": start, "goal": goal,
           "expanded": len(visited), "generated": generated, "max_frontier": max_frontier,
           "time_ms": round(elapsed_ms, 4), "order": order}
    if found is None:
        out.update({"found": False, "path": None, "road_ids": [], "cost": None, "minutes": None, "km": None})
        return out
    g, path, rids = found
    minutes, km = graph.path_totals(rids)
    out.update({"found": True, "path": path, "road_ids": rids,
                "cost": round(g, 2), "minutes": round(minutes, 1), "km": km})
    return out


def _priority(method, g, h):
    if method == "UCS":
        return g
    if method == "GBFS":
        return h
    return g + h                            # A*


def validate_path(graph, result, closed=None):
    """True when the returned path really is a walk from start to goal that
    uses only open roads, and its reported cost matches those roads."""
    if not result["found"]:
        return True                          # nothing to validate
    closed = _clean_closed(graph, closed)
    path, rids = result["path"], result["road_ids"]
    if path[0] != result["start"] or path[-1] != result["goal"] or len(rids) != len(path) - 1:
        return False
    if len(set(path)) != len(path):
        return False                         # graph search never repeats a node
    total = 0.0
    for i, rid in enumerate(rids):
        road = graph.roads.get(rid)
        if road is None or rid in closed or {road["a"], road["b"]} != {path[i], path[i + 1]}:
            return False
        total += road[result["metric"]]
    return abs(total - result["cost"]) < 0.05


def true_costs_from(graph, source, metric="minutes", closed=None):
    """Dijkstra from source: exact cheapest cost to every reachable node."""
    closed = _clean_closed(graph, closed)
    dist = {source: 0.0}
    heap = [(0.0, source)]
    while heap:
        d, n = heapq.heappop(heap)
        if d > dist.get(n, math.inf):
            continue
        for nb, rid in graph.neighbours(n, closed):
            nd = d + graph.cost(rid, metric)
            if nd < dist.get(nb, math.inf) - EPS:
                dist[nb] = nd
                heapq.heappush(heap, (nd, nb))
    return dist


def check_heuristic(graph, metric="minutes", closed=frozenset()):
    """Checks the heuristic for every (node, goal) pair.

    admissible : h(n) <= h*(n), the true cheapest cost to the goal
    consistent : h(a) <= c(a, b) + h(b) for every road (a, b)
    Also reports how informed it is (average and maximum h / h*)."""
    nodes = list(graph.adj)
    pairs, over, ratios = 0, [], []
    for goal in nodes:
        exact = true_costs_from(graph, goal, metric, closed)   # undirected: cost goal->n = n->goal
        for n in nodes:
            if n == goal or n not in exact:
                continue
            pairs += 1
            hv = graph.heuristic(n, goal, metric)
            ratios.append(hv / exact[n] if exact[n] > 0 else 1.0)
            if hv > exact[n] + EPS:
                over.append({"node": n, "goal": goal, "h": round(hv, 3), "true": round(exact[n], 3)})
    inconsistent = []
    for goal in nodes:
        for rid, r in graph.roads.items():
            if rid in closed:
                continue
            c = r[metric]
            for a, b in ((r["a"], r["b"]), (r["b"], r["a"])):
                if graph.heuristic(a, goal, metric) > c + graph.heuristic(b, goal, metric) + EPS:
                    inconsistent.append({"road": rid, "from": a, "to": b, "goal": goal})
    return {"metric": metric, "pairs_checked": pairs, "admissible": not over, "overestimates": over[:20],
            "consistent": not inconsistent, "inconsistent_edges": inconsistent[:20],
            "mean_h_over_true": round(sum(ratios) / len(ratios), 3) if ratios else None,
            "max_h_over_true": round(max(ratios), 3) if ratios else None}
