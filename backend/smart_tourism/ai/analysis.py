"""analysis.py - checks on search results and on the heuristic."""
import heapq
import math

from .graph import METRICS

EPS = 1e-9


def validate_path(graph, result, closed=None):
    """True when the path is a real walk from start to goal over open roads,
    repeats no node, and its reported cost matches those roads."""
    if not result["found"]:
        return True
    closed = graph.closed_set(closed)
    path, rids = result["path"], result["road_ids"]
    if path[0] != result["start"] or path[-1] != result["goal"] or len(rids) != len(path) - 1:
        return False
    if len(set(path)) != len(path):
        return False
    total = 0.0
    for i, rid in enumerate(rids):
        road = graph.roads.get(rid)
        if road is None or rid in closed or {road["a"], road["b"]} != {path[i], path[i + 1]}:
            return False
        total += road[result["metric"]]
    return abs(total - result["cost"]) < 0.05


def true_costs_from(graph, source, metric="minutes", closed=None):
    """Dijkstra from source: the exact cheapest cost to every reachable node."""
    closed = graph.closed_set(closed)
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
    """Checks h for every (node, goal) pair.

    admissible : h(n) <= h*(n), the true cheapest cost to the goal
    consistent : h(a) <= c(a, b) + h(b) for every open road (a, b)
    Also reports how informed it is (mean and max h / h*).
    """
    if metric not in METRICS:
        raise ValueError("metric must be 'minutes' or 'km'")
    nodes = list(graph.adj)
    pairs, over, ratios = 0, [], []
    for goal in nodes:
        exact = true_costs_from(graph, goal, metric, closed)    # undirected: goal->n == n->goal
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
            for a, b in ((r["a"], r["b"]), (r["b"], r["a"])):
                if graph.heuristic(a, goal, metric) > r[metric] + graph.heuristic(b, goal, metric) + EPS:
                    inconsistent.append({"road": rid, "from": a, "to": b, "goal": goal})

    return {
        "metric": metric, "pairs_checked": pairs,
        "admissible": not over, "overestimates": over[:20],
        "consistent": not inconsistent, "inconsistent_edges": inconsistent[:20],
        "mean_h_over_true": round(sum(ratios) / len(ratios), 3) if ratios else None,
        "max_h_over_true": round(max(ratios), 3) if ratios else None,
    }
