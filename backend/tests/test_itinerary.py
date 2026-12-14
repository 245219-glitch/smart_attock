"""Stop-ordering strategies: every plan is feasible, exact is never beaten."""
import random

import pytest

from smart_tourism.ai.itinerary import ORDERINGS, run_ordering
from smart_tourism.ai.timeutil import to_minutes

KEYS = list(ORDERINGS)


def random_requests(planner, n, seed):
    rng = random.Random(seed)
    names = sorted(planner.places)
    for _ in range(n):
        yield dict(start=rng.choice(planner.starts), selected=rng.sample(names, rng.randint(3, 8)),
                   depart_text=rng.choice(["07:00", "09:00", "11:00"]), hours=rng.choice([4, 7, 10]),
                   interests=rng.sample(planner.interests_list, rng.randint(1, 3)))


def assert_feasible(planner, problem, itinerary):
    """Replays the stops: times chain, each visit is inside opening hours, the day fits."""
    here, clock = problem.start, problem.depart
    for s in itinerary.stops:
        p = planner.places[s["name"]]
        leg = problem.leg(here, s["name"])
        assert leg["found"]
        assert s["arrive"] == pytest.approx(clock + leg["minutes"])
        assert s["begin"] >= to_minutes(p["open"]) and s["leave"] <= to_minutes(p["close"])
        here, clock = s["name"], s["leave"]
    assert itinerary.end <= problem.end_limit + 1e-6
    assert len(set(itinerary.names)) == len(itinerary.names)


@pytest.mark.parametrize("key", KEYS)
def test_every_strategy_returns_a_feasible_plan(planner, key):
    for kwargs in random_requests(planner, 10, seed=3):
        req = planner.parse_request(**kwargs)
        problem = planner.build_problem(req)
        it, info = run_ordering(problem, req.selected, key)
        assert_feasible(planner, problem, it)
        assert info["work"] >= 1 and info["time_ms"] >= 0


def test_exact_is_never_beaten(planner):
    for kwargs in random_requests(planner, 15, seed=5):
        rows = {r["key"]: r for r in planner.compare_orderings(**kwargs)["results"]}
        best = rows["exact"]
        for r in rows.values():
            assert r["score"] <= best["score"] + 1e-6
            if abs(r["score"] - best["score"]) < 1e-6:
                assert r["finish_min"] >= best["finish_min"] - 0.5


def test_metaheuristics_usually_reach_the_optimum(planner):
    hits = {"annealing": 0, "genetic": 0}
    trips = list(random_requests(planner, 15, seed=9))
    for kwargs in trips:
        for r in planner.compare_orderings(**kwargs)["results"]:
            if r["key"] in hits:
                hits[r["key"]] += r["optimal"]
    assert hits["annealing"] >= 0.8 * len(trips)
    assert hits["genetic"] >= 0.7 * len(trips)


def test_results_are_reproducible(planner):
    kwargs = next(random_requests(planner, 1, seed=21))
    a = planner.compare_orderings(**kwargs)["results"]
    b = planner.compare_orderings(**kwargs)["results"]
    assert [(r["key"], r["stops"], r["score"]) for r in a] == [(r["key"], r["stops"], r["score"]) for r in b]


def test_greedy_can_be_worse_than_exact(planner):
    worse = 0
    for kwargs in random_requests(planner, 15, seed=1):
        rows = {r["key"]: r for r in planner.compare_orderings(**kwargs)["results"]}
        worse += rows["greedy"]["score"] < rows["exact"]["score"] - 1e-6
    assert worse >= 1          # the comparison is meaningful: greedy is not always optimal


def test_single_place_and_empty_cases(planner):
    for key in KEYS:
        plan = planner.plan_trip("Islamabad", ["Faisal Mosque"], "09:00", 4, [], ordering=key)
        assert [s["name"] for s in plan["stops"]] == ["Faisal Mosque"]
        plan = planner.plan_trip("Islamabad", ["Makhad Sharif"], "09:00", 4, [], ordering=key)
        assert plan["stops"] == [] and plan["skipped"][0]["reason"].startswith("No path")
