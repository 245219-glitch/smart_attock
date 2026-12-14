"""search.py - uninformed and informed route search.

Five strategies share one graph-search loop. Each keeps a frontier of partial
paths and a visited (closed) set; they differ only in which path leaves the
frontier next:

    BFS  : oldest path first (FIFO queue)  -> fewest roads, ignores cost
    DFS  : newest path first (LIFO stack)  -> goes deep, first path it meets
    UCS  : smallest g(n)                   -> cheapest path, no heuristic
    GBFS : smallest h(n)                   -> follows the estimate only
    A*   : smallest f(n) = g(n) + h(n)     -> cheapest path, fewer expansions

Closed roads are never expanded. If no open road joins start and goal the
search returns found=False instead of raising an error.

With trace=True every expansion is recorded (node, g, h, f and the frontier
after it), which the website replays as an animation.
"""
import heapq
import time
from collections import deque

from .graph import METRICS

METHODS = ["BFS", "DFS", "UCS", "GBFS", "A*"]
TRACE_FRONTIER_LIMIT = 40


def _priority(method, g, h):
    if method == "UCS":
        return g
    if method == "GBFS":
        return h
    return g + h  # A*


class _Frontier:
    """FIFO queue, LIFO stack or priority queue behind one interface."""

    def __init__(self, method):
        self.method = method
        self.items = deque() if method == "BFS" else []
        self.counter = 0            # tie-breaker: equal priorities leave in insertion order

    def push(self, priority, entry):
        if self.method in ("BFS", "DFS"):
            self.items.append(entry)
        else:
            self.counter += 1
            heapq.heappush(self.items, (priority, self.counter, entry))

    def pop(self):
        if self.method == "BFS":
            return self.items.popleft()
        if self.method == "DFS":
            return self.items.pop()
        return heapq.heappop(self.items)[2]

    def __len__(self):
        return len(self.items)

    def entries(self):
        """Entries in the order they would leave the frontier."""
        if self.method == "BFS":
            return list(self.items)
        if self.method == "DFS":
            return list(reversed(self.items))
        return [e for _, _, e in sorted(self.items)]


def search(graph, start, goal, method="A*", metric="minutes", closed=None, keep_order=True, trace=False):
    """Run one strategy from start to goal.

    Returns: method, metric, start, goal, found, path, road_ids, cost (in the
    chosen metric), minutes, km, expanded, generated, max_frontier, time_ms,
    order (expansion order) and, with trace=True, steps.
    """
    if method not in METHODS:
        raise ValueError(f"Unknown search method: {method}. Use one of {', '.join(METHODS)}.")
    if metric not in METRICS:
        raise ValueError(f"Unknown cost metric: {metric}. Use 'minutes' or 'km'.")
    if start not in graph.adj or goal not in graph.adj:
        raise ValueError("Unknown start or goal.")
    closed = graph.closed_set(closed)

    began = time.perf_counter()
    informed = method in ("GBFS", "A*")
    h = (lambda n: graph.heuristic(n, goal, metric)) if informed else (lambda n: 0.0)

    frontier = _Frontier(method)
    frontier.push(_priority(method, 0.0, h(start)), (0.0, [start], []))   # entry = (g, path, road_ids)
    visited, order, steps = set(), [], []
    generated, max_frontier, found = 1, 1, None

    while frontier:
        g, path, rids = frontier.pop()
        node = path[-1]
        if node in visited:
            continue
        visited.add(node)
        if keep_order:
            order.append(node)
        if node == goal:
            found = (g, path, rids)
            if trace:
                steps.append(_step(len(steps), node, g, h(node), method, frontier, visited, path, goal_reached=True, h_fn=h))
            break

        children = [(nb, rid) for nb, rid in graph.neighbours(node, closed) if nb not in visited]
        if method == "DFS":
            children.reverse()          # so the first-listed neighbour is explored first
        for nb, rid in children:
            ng = g + graph.cost(rid, metric)
            frontier.push(_priority(method, ng, h(nb)), (ng, path + [nb], rids + [rid]))
            generated += 1
        max_frontier = max(max_frontier, len(frontier))
        if trace:
            steps.append(_step(len(steps), node, g, h(node), method, frontier, visited, path, h_fn=h))

    out = {
        "method": method, "metric": metric, "start": start, "goal": goal,
        "expanded": len(visited), "generated": generated, "max_frontier": max_frontier,
        "time_ms": round((time.perf_counter() - began) * 1000, 4), "order": order,
    }
    if trace:
        out["steps"] = steps
    if found is None:
        out.update({"found": False, "path": None, "road_ids": [], "cost": None, "minutes": None, "km": None})
        return out
    g, path, rids = found
    minutes, km = graph.path_totals(rids)
    out.update({"found": True, "path": path, "road_ids": rids,
                "cost": round(g, 2), "minutes": round(minutes, 1), "km": km})
    return out


def _step(index, node, g, h, method, frontier, visited, path, goal_reached=False, h_fn=None):
    """One animation frame: the node just expanded and the frontier after it."""
    seen, items = set(), []
    for eg, epath, _ in frontier.entries():
        n = epath[-1]
        if n in visited or n in seen:
            continue                    # stale entries are skipped when popped, so hide them
        seen.add(n)
        eh = h_fn(n) if h_fn else 0.0
        items.append({"node": n, "g": round(eg, 2), "h": round(eh, 2),
                      "priority": round(_priority(method, eg, eh), 2) if method not in ("BFS", "DFS") else None})
        if len(items) >= TRACE_FRONTIER_LIMIT:
            break
    return {"step": index + 1, "node": node, "g": round(g, 2), "h": round(h, 2),
            "f": round(g + h, 2), "path": list(path), "visited": len(visited),
            "frontier": items, "goal_reached": goal_reached}
