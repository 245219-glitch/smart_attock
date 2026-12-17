# test_planner.py - test cases for the Smart Attock planner (run: pytest -v)
import pytest

from planner import KM_PER_KM, MIN_PER_KM


# ---------- A* and the other search strategies ----------
def test_astar_finds_known_route(planner):
    path, cost, explored = planner.a_star("Attock City", "Taxila Museum")
    assert path == ["Attock City", "Motorway Jct", "Hasan Abdal", "Taxila Jct", "Taxila Museum"]
    assert cost == 63
    assert explored > 0


def test_ucs_and_astar_are_optimal_and_agree(planner):
    for goal in planner.places:
        ucs = planner.search("Attock City", goal, "UCS")
        astar = planner.search("Attock City", goal, "A*")
        assert ucs["found"] and astar["found"]
        assert ucs["minutes"] == astar["minutes"]


def test_no_strategy_beats_the_optimal_cost(planner):
    for goal in planner.places:
        rows = planner.compare("Attock City", goal)
        best = min(r["minutes"] for r in rows)
        assert any(r["optimal"] for r in rows)
        assert all(r["minutes"] >= best for r in rows)


def test_dfs_can_return_a_longer_route(planner):
    # DFS takes the first path it finds, so it is allowed to be worse than UCS
    dfs = planner.search("Attock City", "Kund Park", "DFS")
    ucs = planner.search("Attock City", "Kund Park", "UCS")
    assert dfs["found"] and dfs["minutes"] >= ucs["minutes"]


@pytest.mark.parametrize("objective,factor", [("minutes", MIN_PER_KM), ("km", KM_PER_KM)])
def test_heuristic_never_overestimates(planner, objective, factor):
    """Admissible: straight-line estimate <= real cheapest cost, for every pair."""
    names = list(planner.graph)
    for a in names:
        for b in names:
            if a == b:
                continue
            _, cost, _ = planner.a_star(a, b, objective=objective)
            estimate = planner.straight_km(a, b) * factor
            assert estimate <= cost + 1e-9, (a, b, objective, estimate, cost)


def test_unknown_method_rejected(planner):
    with pytest.raises(ValueError):
        planner.search("Attock City", "Kund Park", "DIJKSTRA")


# ---------- unreachable goals ----------
@pytest.mark.parametrize("method", ["BFS", "DFS", "UCS", "GBFS", "A*"])
def test_every_strategy_reports_no_path(planner_with_island, method):
    r = planner_with_island.search("Attock City", "Island Fort", method)
    assert r["found"] is False
    assert r["path"] is None and r["minutes"] is None
    assert r["expanded"] > 0            # it did search the whole reachable map


def test_astar_returns_none_for_unreachable(planner_with_island):
    path, cost, explored = planner_with_island.a_star("Attock City", "Island Fort")
    assert path is None and cost is None and explored > 0


def test_plan_skips_unreachable_place_instead_of_crashing(planner_with_island):
    plan = planner_with_island.plan_trip(
        "Attock City", ["Attock Fort", "Island Fort"], "09:00", 8, ["history"])
    assert [s["name"] for s in plan["stops"]] == ["Attock Fort"]
    skipped = {s["name"]: s["reason"] for s in plan["skipped"]}
    assert "No road route exists" in skipped["Island Fort"]


def test_plan_with_only_unreachable_place_gives_empty_plan(planner_with_island):
    plan = planner_with_island.plan_trip("Attock City", ["Island Fort"], "09:00", 8, [])
    assert plan["stops"] == []
    assert len(plan["skipped"]) == 1


# ---------- opening hours and time budget ----------
def test_full_day_plan_visits_everything(planner):
    plan = planner.plan_trip("Attock City",
                             ["Attock Fort", "Attock Khurd", "Kund Park", "Taxila Museum"],
                             "09:00", 9, ["history", "photography"])
    assert plan["summary"]["places_visited"] == 4
    assert plan["summary"]["orders_tried"] == 24
    assert plan["skipped"] == []


def test_place_closed_on_arrival_is_skipped(planner):
    plan = planner.plan_trip("Attock City", ["Taxila Museum"], "16:00", 8, ["history"])
    assert plan["stops"] == []
    assert "closed" in plan["skipped"][0]["reason"].lower()


def test_place_that_does_not_fit_the_time_budget_is_skipped(planner):
    plan = planner.plan_trip("Attock City", ["Taxila Museum"], "09:00", 2, ["history"])
    assert plan["stops"] == []
    assert "fit" in plan["skipped"][0]["reason"].lower()


def test_waiting_until_opening_time(planner):
    # Attock Fort opens 9:00; leaving at 07:00 means we arrive early and wait
    plan = planner.plan_trip("Attock City", ["Attock Fort"], "07:00", 8, ["history"])
    assert plan["stops"][0]["wait_minutes"] > 0


# ---------- input validation ----------
@pytest.mark.parametrize("start,depart,hours,selected,interests", [
    ("Nowhere", "09:00", 8, ["Attock Fort"], []),              # bad start
    ("Attock City", "abc", 8, ["Attock Fort"], []),            # bad time
    ("Attock City", "09:00", "x", ["Attock Fort"], []),        # hours not a number
    ("Attock City", "09:00", 0, ["Attock Fort"], []),          # too few hours
    ("Attock City", "09:00", 20, ["Attock Fort"], []),         # too many hours
    ("Attock City", "09:00", 8, ["Atlantis"], []),             # unknown place
    ("Attock City", "09:00", 8, [], []),                       # nothing chosen
])
def test_invalid_input_raises_value_error(planner, start, depart, hours, selected, interests):
    with pytest.raises(ValueError):
        planner.plan_trip(start, selected, depart, hours, interests)


def test_auto_pick_uses_interests(planner):
    plan = planner.plan_trip("Attock City", [], "09:00", 10, ["photography"])
    assert plan["auto_picked"] is True
    nature = {n for n, p in planner.places.items() if "photography" in p["tags"]}
    assert len(nature) > 8                       # more matches than the 8-place limit
    assert {s["name"] for s in plan["stops"]} | {s["name"] for s in plan["skipped"]} <= nature
    assert plan["summary"]["places_requested"] == 8


def test_auto_pick_prefers_places_near_the_start(planner):
    plan = planner.plan_trip("Islamabad", [], "09:00", 10, ["history"])
    picked = [s["name"] for s in plan["stops"]] + [s["name"] for s in plan["skipped"]]
    assert 1 <= len(picked) <= 8


# ---------- competing objectives: fastest vs shortest ----------
def test_fastest_and_shortest_routes_differ(planner):
    fast = planner.search("Attock City", "Hasan Abdal", "A*", "minutes")
    short = planner.search("Attock City", "Hasan Abdal", "A*", "km")
    assert fast["path"] != short["path"]
    assert fast["minutes"] < short["minutes"]     # fastest wins on time ...
    assert short["km"] < fast["km"]               # ... shortest wins on distance


def test_each_objective_is_optimal_for_itself(planner):
    for goal in planner.places:
        for objective in ("minutes", "km"):
            ucs = planner.search("Attock City", goal, "UCS", objective)
            astar = planner.search("Attock City", goal, "A*", objective)
            assert ucs["cost"] == astar["cost"]


def test_compare_marks_optimal_by_the_chosen_objective(planner):
    rows = planner.compare("Attock City", "Hasan Abdal", "km")
    best = min(r["km"] for r in rows)
    assert all(r["optimal"] == (r["km"] == best) for r in rows)


def test_plan_total_km_is_smaller_when_shortest_is_chosen(planner):
    places = ["Hasan Abdal", "Taxila Museum"]
    fast = planner.plan_trip("Attock City", places, "08:00", 10, [], "minutes")
    short = planner.plan_trip("Attock City", places, "08:00", 10, [], "km")
    assert short["summary"]["total_km"] <= fast["summary"]["total_km"]
    assert fast["summary"]["total_minutes"] <= short["summary"]["total_minutes"]
    assert fast["summary"]["objective"] == "minutes" and short["summary"]["objective"] == "km"


def test_unknown_objective_rejected(planner):
    with pytest.raises(ValueError):
        planner.plan_trip("Attock City", ["Attock Fort"], "09:00", 8, [], "cheapest")
    with pytest.raises(ValueError):
        planner.search("Attock City", "Kund Park", "A*", "cheapest")


# ---------- obstacles: closed roads ----------
def test_closed_road_forces_a_detour(planner):
    open_route = planner.search("Attock City", "Hasan Abdal", "A*", "minutes")
    closed = planner.parse_closed([["Attock City", "Motorway Jct"]])
    detour = planner.search("Attock City", "Hasan Abdal", "A*", "minutes", closed)
    assert "Motorway Jct" not in detour["path"]
    assert detour["minutes"] > open_route["minutes"]


def test_closed_road_works_in_both_directions(planner):
    a = planner.parse_closed([["Attock City", "Motorway Jct"]])
    b = planner.parse_closed([["Motorway Jct", "Attock City"]])
    assert a == b


def test_closing_every_road_to_a_place_makes_it_unreachable(planner):
    closed = planner.parse_closed([["Attock Bridge Jct", "Attock Fort"],
                                   ["Attock Khurd", "Attock Fort"]])
    for method in planner.METHODS:
        assert planner.search("Attock City", "Attock Fort", method, "minutes", closed)["found"] is False


def test_plan_reports_closed_place_as_skipped_not_crashed(planner):
    plan = planner.plan_trip("Attock City", ["Attock Fort", "Kund Park"], "09:00", 8, [],
                             closed_roads=[["Attock Bridge Jct", "Attock Fort"],
                                           ["Attock Khurd", "Attock Fort"]])
    assert [s["name"] for s in plan["stops"]] == ["Kund Park"]
    assert "No road route exists" in plan["skipped"][0]["reason"]
    assert plan["summary"]["closed_roads"] == 2


def test_closures_do_not_change_other_plans(planner):
    plan = planner.plan_trip("Attock City", ["Kund Park"], "09:00", 8, [])
    other = planner.plan_trip("Attock City", ["Kund Park"], "09:00", 8, [],
                              closed_roads=[["Taxila Jct", "Khanpur Dam"]])
    assert plan["summary"]["total_minutes"] == other["summary"]["total_minutes"]


@pytest.mark.parametrize("bad", [[["Attock City", "Taxila Museum"]],   # not a real road
                                 [["Attock City"]],                     # not a pair
                                 ["Attock City"]])                      # not a list of pairs
def test_bad_closed_roads_rejected(planner, bad):
    with pytest.raises(ValueError):
        planner.plan_trip("Attock City", ["Attock Fort"], "09:00", 8, [], closed_roads=bad)


# ---------- the bigger map ----------
def test_map_is_bigger_and_connected(planner):
    assert len(planner.places) == 25 and len(planner.roads) >= 70
    for goal in planner.places:        # every place can be reached from every start
        for start in planner.starts:
            assert planner.search(start, goal, "A*")["found"], (start, goal)


def test_eight_places_plan_finishes_quickly(planner):
    import time
    began = time.perf_counter()
    plan = planner.plan_trip("Attock City", list(planner.places)[:8], "08:00", 12, ["history"])
    assert time.perf_counter() - began < 5
    assert plan["summary"]["orders_tried"] == 40320

# ---------- the drive home ----------
def test_round_trip_counts_the_drive_home(planner):
    args = ("Attock City", ["Taxila Museum"], "09:00", 8, ["history"])
    there, one_way = planner.plan_trip(*args), planner.plan_trip(*args, round_trip=False)
    home = there["return"]["travel_minutes"]
    assert home == planner.search("Taxila Museum", "Attock City")["minutes"]
    assert there["summary"]["total_minutes"] == one_way["summary"]["total_minutes"] + home
    assert one_way["return"] is None


def test_place_is_left_out_when_you_could_not_get_home_in_time(planner):
    # 63 min there + 90 min visit = 153, home again = 216 minutes; 3 hours is not enough
    args = ("Attock City", ["Taxila Museum"], "09:00", 3, ["history"])
    assert planner.plan_trip(*args)["skipped"][0]["code"] == "over_budget_home"
    assert len(planner.plan_trip(*args, round_trip=False)["stops"]) == 1


def test_neighbouring_places_are_connected(planner):
    assert planner.search("Hasan Abdal", "Panja Sahib")["minutes"] <= 5
    assert planner.search("Hazro Jct", "Hazro Bazaar")["minutes"] <= 5


# ---------- branch and bound ----------
def test_shortcut_search_equals_trying_every_order(planner):
    """The pruned search must give exactly the same best plan as brute force."""
    import random
    from itertools import permutations
    rng = random.Random(5)
    for _ in range(60):
        chosen = rng.sample(list(planner.places), rng.randint(2, 5))
        depart = rng.choice([420, 540, 660, 780])
        budget = rng.choice([180, 300, 480, 660])
        trip = {"start": rng.choice(planner.starts), "depart": depart, "budget": budget, "end_limit": depart + budget,
                "interests": rng.sample(planner.interests_list, 2), "objective": rng.choice(["minutes", "km"]),
                "blocked": frozenset(), "round_trip": rng.random() < 0.5}
        best = None
        for order in permutations(chosen):
            state = {"clock": depart, "here": trip["start"], "km": 0, "score": 0, "stops": []}
            for name in order:
                state, _ = planner.try_stop(state, name, trip)
            r = planner.finish(state, [], trip)
            key = (-r["score"], r["end"] if trip["objective"] == "minutes" else r["km_total"])
            best = key if best is None or key < best else best
        got, _ = planner.best_order(chosen, trip)
        assert (-got["score"], got["end"] if trip["objective"] == "minutes" else got["km_total"]) == best
