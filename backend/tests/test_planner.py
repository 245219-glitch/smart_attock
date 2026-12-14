"""Trip planner: normal trip, closed on arrival, too little time, no path, optimality."""
import itertools
import random

import pytest

from smart_tourism.ai.planner import MAX_PLACES
from smart_tourism.ai.timeutil import to_minutes

PLACES = ["Attock Fort", "Attock Khurd", "Kund Park", "Taxila Museum"]


def mins(clock):
    """'1:05 PM' -> minutes since midnight."""
    t, ap = clock.split(" ")[:2]
    h, m = map(int, t.split(":"))
    return (h % 12 + (12 if ap == "PM" else 0)) * 60 + m


def test_normal_trip(planner):
    plan = planner.plan_trip("Attock City", PLACES, "09:00", 9, ["history", "photography"])
    s = plan["summary"]
    assert s["places_visited"] == 4 and plan["skipped"] == []
    clock = 9 * 60
    for stop in plan["stops"]:
        assert mins(stop["arrive"]) == pytest.approx(clock + stop["travel_minutes"], abs=1)
        p = planner.places[stop["name"]]
        assert to_minutes(p["open"]) <= mins(stop["begin"])           # open when the visit starts
        assert mins(stop["leave"]) <= to_minutes(p["close"])          # finished before it closes
        assert stop["route_names"][0] in (plan["start"]["name"], *[x["name"] for x in plan["stops"]])
        clock = mins(stop["leave"])
    assert plan["return_leg"]["to"] == "Attock City"
    assert s["total_minutes"] <= 9 * 60
    assert s["planning_ms"] >= 0 and s["search_ms"] >= 0 and s["nodes_explored"] > 0


def test_place_closed_on_arrival(planner):
    plan = planner.plan_trip("Islamabad", ["Taxila Museum"], "17:30", 6, [])
    assert plan["stops"] == []
    assert plan["skipped"][0]["reason"].startswith("Closed on arrival")


def test_not_enough_time_before_closing(planner):
    plan = planner.plan_trip("Islamabad", ["Taxila Museum"], "15:30", 6, [])
    assert plan["skipped"][0]["reason"].startswith("Not enough time before it closes")


def test_too_little_time(planner):
    plan = planner.plan_trip("Rawalpindi", ["Tarbela Dam"], "09:00", 1, [])
    assert plan["stops"] == []
    assert plan["skipped"][0]["reason"].startswith("Too little time")


def test_no_path_does_not_crash(planner):
    plan = planner.plan_trip("Attock City", ["Makhad Sharif", "Attock Fort"], "09:00", 8, [])
    assert [s["name"] for s in plan["stops"]] == ["Attock Fort"]
    assert plan["skipped"][0]["name"] == "Makhad Sharif"
    assert plan["skipped"][0]["reason"].startswith("No path")


def test_no_path_only_place(planner):
    plan = planner.plan_trip("Islamabad", ["Makhad Sharif"], "09:00", 8, [])
    assert plan["stops"] == [] and plan["return_leg"] is None
    assert plan["skipped"][0]["reason"].startswith("No path")


def test_opening_a_closed_road_makes_it_reachable(planner):
    plan = planner.plan_trip("Attock City", ["Makhad Sharif"], "08:00", 10, [], closed_roads=[])
    assert [s["name"] for s in plan["stops"]] == ["Makhad Sharif"]


def test_waits_for_opening(planner):
    plan = planner.plan_trip("Islamabad", ["Saidpur Village"], "06:00", 8, [])
    stop = plan["stops"][0]
    assert stop["wait_minutes"] > 0 and stop["begin"] == "10:00 AM"


def test_without_return_leg(planner):
    plan = planner.plan_trip("Attock City", PLACES, "09:00", 9, [], return_to_start=False)
    assert plan["return_leg"] is None and plan["summary"]["back_home"] is False


def test_auto_pick_by_interest(planner):
    plan = planner.plan_trip("Islamabad", [], "09:00", 8, ["food"])
    assert plan["auto_picked"] is True
    assert all("food" in s["tags"] for s in plan["stops"])
    assert plan["stops"]


@pytest.mark.parametrize("method", ["BFS", "DFS", "UCS", "GBFS", "A*"])
@pytest.mark.parametrize("metric", ["minutes", "km"])
def test_every_method_and_metric_can_plan(planner, method, metric):
    plan = planner.plan_trip("Wah Cantt", ["Taxila Museum", "Wah Garden", "Sirkap"], "09:00", 8,
                             ["history"], method=method, metric=metric)
    assert plan["settings"]["method"] == method
    assert plan["summary"]["places_visited"] >= 1


def test_model_scorer(planner):
    plan = planner.plan_trip("Islamabad", ["Faisal Mosque", "Daman-e-Koh", "Raja Bazaar"], "09:00", 8,
                             ["nature"], scorer="model")
    assert plan["settings"]["scorer"] == "model"
    assert all(0 < s["score"] < 5 for s in plan["stops"])


@pytest.mark.parametrize("kwargs, msg", [
    ({"start": "Nowhere"}, "starting point"),
    ({"depart_text": "25:00"}, "leaving time"),
    ({"depart_text": "nine"}, "leaving time"),
    ({"hours": 0.5}, "between 1 and 14"),
    ({"hours": "abc"}, "how many hours"),
    ({"method": "Dijkstra"}, "search method"),
    ({"metric": "hours"}, "Optimise"),
    ({"selected": ["Eiffel Tower"]}, "Unknown place"),
    ({"closed_roads": [999]}, "Unknown road"),
    ({"scorer": "magic"}, "Unknown scorer"),
    ({"ordering": "random"}, "Unknown ordering"),
    ({"selected": [], "interests": []}, "at least one"),
])
def test_validation(planner, kwargs, msg):
    args = {"start": "Attock City", "selected": ["Attock Fort"], "depart_text": "09:00", "hours": 8,
            "interests": []}
    args.update(kwargs)
    with pytest.raises(ValueError, match=msg):
        planner.plan_trip(**args)


def test_too_many_places(planner):
    with pytest.raises(ValueError, match="at most"):
        planner.plan_trip("Islamabad", sorted(planner.places)[:MAX_PLACES + 1], "09:00", 8, [])


# ---------------------------------------------------------------- the itinerary search is exact
def brute_force(planner, start, selected, depart, hours, interests):
    """Reference: try every ordered subset, keep highest score then earliest finish."""
    from smart_tourism.ai.search import search
    end_limit = depart + hours * 60
    closed = planner.graph.default_closed
    leg = lambda a, b: search(planner.graph, a, b, "A*", "minutes", closed, keep_order=False)
    best = (-1, 0)
    for k in range(len(selected) + 1):
        for order in itertools.permutations(selected, k):
            clock, here, score, ok = depart, start, 0, True
            for name in order:
                r = leg(here, name)
                p = planner.places[name]
                if not r["found"]:
                    ok = False; break
                arrive = clock + r["minutes"]
                begin = max(arrive, to_minutes(p["open"]))
                leave = begin + p["visit_minutes"]
                back = leg(name, start)["minutes"]
                if arrive >= to_minutes(p["close"]) or leave > to_minutes(p["close"]) or leave + back > end_limit:
                    ok = False; break
                score += 1 + 2 * len([t for t in p["tags"] if t in interests])
                clock, here = leave, name
            if not ok:
                continue
            end = clock + (leg(here, start)["minutes"] if here != start else 0)
            if score > best[0] or (score == best[0] and end < -best[1]):
                best = (score, -end)
    return best[0], -best[1]


def test_branch_and_bound_matches_brute_force(planner):
    rng = random.Random(7)
    names = sorted(planner.places)
    for _ in range(12):
        start = rng.choice(planner.starts)
        selected = rng.sample(names, rng.randint(2, 5))
        interests = rng.sample(planner.interests_list, rng.randint(0, 2))
        hours = rng.choice([3, 5, 8, 11])
        depart = rng.choice([7 * 60, 9 * 60, 13 * 60])
        plan = planner.plan_trip(start, selected, f"{depart // 60:02d}:00", hours, interests)
        score, end = brute_force(planner, start, selected, depart, hours, interests)
        assert plan["summary"]["score"] == score, (start, selected)
        if score > 0:
            assert plan["summary"]["total_minutes"] == pytest.approx(end - depart, abs=1)
