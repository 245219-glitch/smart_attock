"""itinerary.py - choosing which places to visit and in what order.

TripProblem holds everything one request needs: the route search settings,
opening hours, the time budget and a cache of drives. It can
  * check whether a place can be the next stop  (try_stop)
  * play a visiting order, skipping stops that do not fit  (simulate)

Four strategies search over visiting orders:

  exact     depth-first branch and bound. Proven best plan.
  greedy    always drive to the nearest place that still fits. Very fast, no guarantee.
  annealing simulated annealing over orders (swap / move / reverse moves).
  genetic   genetic algorithm with ordered crossover and swap mutation.

All four return the same Itinerary shape and are judged the same way:
highest interest score first, then the earliest finish.

Why playing an order with skips is enough: any feasible plan S is what you
get by playing S followed by the other places, possibly with extra stops at
the end, which only raises the score. So the best order found by simulate()
is also the best plan, and the heuristics can reach the optimum.
"""
import math
import random
import time
from dataclasses import dataclass, field

from .search import search
from .timeutil import to_minutes

EPS = 1e-9


@dataclass
class Itinerary:
    stops: list = field(default_factory=list)   # dicts: name, leg, arrive, wait, begin, leave, score
    score: float = 0.0
    end: float = 0.0                             # minutes since midnight, incl. the drive home

    @property
    def names(self):
        return [s["name"] for s in self.stops]

    def key(self):
        """Smaller is better: higher score, then earlier finish."""
        return (-round(self.score, 9), round(self.end, 9))


def better(a, b):
    return b is None or a.key() < b.key()


class TripProblem:
    def __init__(self, graph, places, start, depart, hours, interests, method, metric,
                 closed, return_to_start, score_fn, score_cap=None):
        self.graph = graph
        self.places = places
        self.start = start
        self.depart = float(depart)
        self.hours = hours
        self.end_limit = depart + hours * 60
        self.interests = interests
        self.method = method
        self.metric = metric
        self.closed = closed
        self.return_to_start = return_to_start
        self.score_fn = score_fn
        self.score_cap = score_cap
        self._legs = {}
        self._sims = {}
        self.stats = {"searches": 0, "expanded": 0, "search_ms": 0.0}
        self.evaluations = 0

    # ---------------------------------------------------------------- drives
    def leg(self, a, b):
        key = (a, b)
        if key not in self._legs:
            r = search(self.graph, a, b, self.method, self.metric, self.closed, keep_order=False)
            self.stats["searches"] += 1
            self.stats["expanded"] += r["expanded"]
            self.stats["search_ms"] += r["time_ms"]
            self._legs[key] = r
        return self._legs[key]

    def home_minutes(self, name):
        if not self.return_to_start or name == self.start:
            return 0.0
        r = self.leg(name, self.start)
        return r["minutes"] if r["found"] else None

    def finish_time(self, here, clock):
        return clock + (self.home_minutes(here) or 0.0)

    # ---------------------------------------------------------------- one stop
    def try_stop(self, here, clock, name):
        """(stop, None) if `name` can be the next stop, else (None, (reason_code, details))."""
        r = self.leg(here, name)
        if not r["found"]:
            return None, ("no_path", None)
        p = self.places[name]
        open_m, close_m = to_minutes(p["open"]), to_minutes(p["close"])
        arrive = clock + r["minutes"]
        wait = max(0.0, open_m - arrive)
        begin = arrive + wait
        leave = begin + p["visit_minutes"]
        back = self.home_minutes(name)
        if arrive >= close_m:
            return None, ("closed", {"arrive": arrive, "close": close_m})
        if leave > close_m:
            return None, ("closing", {"arrive": arrive, "close": close_m, "leave": leave})
        if back is None or leave + back > self.end_limit:
            return None, ("time", {"leave": leave, "back": (back or 0) + leave})
        stop = {"name": name, "leg": r, "arrive": arrive, "wait": wait, "begin": begin, "leave": leave}
        stop["score"] = self.score_fn(p, self.interests, {"drive_minutes": r["minutes"], "from": here})
        return stop, None

    def upper_bound(self, name):
        if self.score_cap is not None:
            return self.score_cap
        return self.score_fn(self.places[name], self.interests, {})

    # ---------------------------------------------------------------- a whole order
    def simulate(self, order):
        """Visit places in this order, skipping any that do not fit at their turn."""
        key = tuple(order)
        if key in self._sims:
            return self._sims[key]
        self.evaluations += 1
        here, clock, stops, score = self.start, self.depart, [], 0.0
        for name in order:
            stop, _ = self.try_stop(here, clock, name)
            if stop is None:
                continue
            stops.append(stop)
            score += stop["score"]
            here, clock = name, stop["leave"]
        result = Itinerary(stops, score, self.finish_time(here, clock))
        self._sims[key] = result
        return result


# ====================================================================== strategies
def solve_exact(problem, selected, rng=None):
    """Depth-first branch and bound with three prunes:
    score upper bound, finish-time lower bound and state dominance."""
    best = [Itinerary([], 0.0, problem.depart)]
    seen = {}                    # (here, visited set) -> (score, clock) already explored
    explored = [0]

    def dfs(here, clock, remaining, stops, score):
        explored[0] += 1
        current = Itinerary(list(stops), score, problem.finish_time(here, clock))
        if better(current, best[0]):
            best[0] = current
        if not remaining:
            return
        upper = score + sum(problem.upper_bound(n) for n in remaining)
        if upper < best[0].score - EPS:
            return
        if abs(upper - best[0].score) <= EPS:
            # only a tie is possible: it must visit everything left and finish earlier
            if clock + sum(problem.places[n]["visit_minutes"] for n in remaining) >= best[0].end:
                return
        state = (here, frozenset(s["name"] for s in stops))
        prev = seen.get(state)
        if prev is not None and prev[0] >= score - EPS and prev[1] <= clock + EPS:
            return
        seen[state] = (score, clock)
        for name in remaining:
            stop, _ = problem.try_stop(here, clock, name)
            if stop is None:
                continue
            stops.append(stop)
            dfs(name, stop["leave"], [n for n in remaining if n != name], stops, score + stop["score"])
            stops.pop()

    dfs(problem.start, problem.depart, list(selected), [], 0.0)
    return best[0], explored[0]


def solve_greedy(problem, selected, rng=None):
    """Nearest neighbour: drive to the closest place that still fits, repeat."""
    here, clock, remaining = problem.start, problem.depart, list(selected)
    stops, score, checks = [], 0.0, 0
    while remaining:
        options = []
        for name in remaining:
            checks += 1
            stop, _ = problem.try_stop(here, clock, name)
            if stop is not None:
                options.append((stop["leg"]["minutes"], -stop["score"], name, stop))
        if not options:
            break
        _, _, name, stop = min(options)
        stops.append(stop)
        score += stop["score"]
        here, clock = name, stop["leave"]
        remaining.remove(name)
    return Itinerary(stops, score, problem.finish_time(here, clock)), checks


def _objective(it):
    """Single number for annealing: score first, one minute of finish = 0.001 points."""
    return it.score - 0.001 * it.end


def _neighbour(order, rng):
    a = list(order)
    i, j = sorted(rng.sample(range(len(a)), 2))
    move = rng.random()
    if move < 0.4:
        a[i], a[j] = a[j], a[i]                      # swap two places
    elif move < 0.7:
        a.insert(j, a.pop(i))                        # move one place
    else:
        a[i:j + 1] = reversed(a[i:j + 1])            # reverse a segment (2-opt)
    return a


def solve_annealing(problem, selected, rng=None, iterations=None):
    """Simulated annealing over visiting orders, starting from the greedy plan."""
    rng = rng or random.Random(0)
    if len(selected) < 2:
        return problem.simulate(list(selected)), 1
    greedy, _ = solve_greedy(problem, selected)
    current = greedy.names + [n for n in selected if n not in greedy.names]
    cur = problem.simulate(current)
    best = cur
    iterations = iterations or min(4000, 400 * len(selected))
    t0, t1 = 2.0, 0.005
    for k in range(iterations):
        temp = t0 * (t1 / t0) ** (k / iterations)    # geometric cooling
        cand_order = _neighbour(current, rng)
        cand = problem.simulate(cand_order)
        delta = _objective(cand) - _objective(cur)
        if delta >= 0 or rng.random() < math.exp(delta / temp):
            current, cur = cand_order, cand
            if better(cur, best):
                best = cur
    return best, iterations


def _ordered_crossover(p1, p2, rng):
    n = len(p1)
    i, j = sorted(rng.sample(range(n), 2))
    child = [None] * n
    child[i:j + 1] = p1[i:j + 1]
    fill = [g for g in p2 if g not in child[i:j + 1]]
    for k in range(n):
        if child[k] is None:
            child[k] = fill.pop(0)
    return child


def solve_genetic(problem, selected, rng=None, population=30, generations=40):
    """Genetic algorithm: tournament selection, ordered crossover (OX),
    swap mutation and elitism. One individual is seeded with the greedy order."""
    rng = rng or random.Random(0)
    if len(selected) < 2:
        return problem.simulate(list(selected)), 1
    greedy, _ = solve_greedy(problem, selected)
    seed = greedy.names + [n for n in selected if n not in greedy.names]
    pop = [seed] + [rng.sample(list(selected), len(selected)) for _ in range(population - 1)]

    def fitness(order):
        return problem.simulate(order).key()

    for _ in range(generations):
        pop.sort(key=fitness)
        nxt = pop[:2]                                # elitism
        while len(nxt) < population:
            p1 = min(rng.sample(pop, 3), key=fitness)   # tournament of 3
            p2 = min(rng.sample(pop, 3), key=fitness)
            child = _ordered_crossover(p1, p2, rng)
            if rng.random() < 0.3:
                a, b = rng.sample(range(len(child)), 2)
                child[a], child[b] = child[b], child[a]
            nxt.append(child)
        pop = nxt
    best = min(pop, key=fitness)
    return problem.simulate(best), population * generations


ORDERINGS = {
    "exact": ("Branch and bound (exact)", solve_exact),
    "greedy": ("Greedy nearest place", solve_greedy),
    "annealing": ("Simulated annealing", solve_annealing),
    "genetic": ("Genetic algorithm", solve_genetic),
}

# what each strategy's "work" counter measures
WORK_UNIT = {
    "exact": "partial plans explored",
    "greedy": "stop checks",
    "annealing": "different orders simulated",
    "genetic": "different orders simulated",
}


def run_ordering(problem, selected, key="exact", seed=42):
    """Runs one strategy and returns (itinerary, info dict)."""
    if key not in ORDERINGS:
        raise ValueError(f"Unknown ordering strategy. Choose one of: {', '.join(ORDERINGS)}.")
    label, fn = ORDERINGS[key]
    began = time.perf_counter()
    itinerary, explored = fn(problem, selected, random.Random(seed))
    work = problem.evaluations if key in ("annealing", "genetic") else explored
    return itinerary, {"key": key, "label": label, "explored": explored,
                       "evaluations": problem.evaluations, "work": work, "work_unit": WORK_UNIT[key],
                       "time_ms": round((time.perf_counter() - began) * 1000, 3)}
