"""Search strategies: path validity, optimality, no-path handling, closures, heuristic."""
import pytest

from smart_tourism.ai.analysis import check_heuristic, true_costs_from, validate_path
from smart_tourism.ai.graph import METRICS
from smart_tourism.ai.search import METHODS, search


def all_pairs(graph):
    starts = [n for n, v in graph.nodes.items() if v["kind"] == "start"]
    places = [n for n, v in graph.nodes.items() if v["kind"] == "place"]
    return [(s, p) for s in starts for p in places]


@pytest.mark.parametrize("metric", METRICS)
@pytest.mark.parametrize("method", METHODS)
def test_every_strategy_returns_valid_paths(graph, method, metric):
    closed = graph.default_closed
    for s, p in all_pairs(graph):
        r = search(graph, s, p, method, metric, closed)
        reachable = p in true_costs_from(graph, s, metric, closed)
        assert r["found"] == reachable, (s, p)
        assert validate_path(graph, r, closed), (s, p)
        assert r["expanded"] >= 1 and r["time_ms"] >= 0


@pytest.mark.parametrize("metric", METRICS)
@pytest.mark.parametrize("method", ["UCS", "A*"])
def test_ucs_and_astar_are_optimal(graph, method, metric):
    for s, p in all_pairs(graph):
        exact = true_costs_from(graph, s, metric)
        r = search(graph, s, p, method, metric)
        if r["found"]:
            assert r["cost"] == pytest.approx(exact[p], abs=1e-6), (s, p)


@pytest.mark.parametrize("metric", METRICS)
def test_astar_never_expands_more_than_ucs(graph, metric):
    total_a = total_u = 0
    for s, p in all_pairs(graph):
        a = search(graph, s, p, "A*", metric)
        u = search(graph, s, p, "UCS", metric)
        assert a["expanded"] <= u["expanded"], (s, p)
        total_a += a["expanded"]; total_u += u["expanded"]
    assert total_a < total_u                     # the heuristic actually helps


def test_bfs_finds_fewest_roads(tiny):
    r = search(tiny, "S", "G", "BFS")
    assert r["path"] == ["S", "G"]               # 1 road, but 40 minutes
    assert search(tiny, "S", "G", "UCS")["cost"] == 24


def test_fastest_and_shortest_can_differ(graph):
    fast = search(graph, "Attock City", "Golra Railway Museum", "A*", "minutes")
    short = search(graph, "Attock City", "Golra Railway Museum", "A*", "km")
    assert fast["path"] != short["path"]
    assert fast["minutes"] < short["minutes"] and short["km"] < fast["km"]


# ---------------------------------------------------------------- no path
@pytest.mark.parametrize("method", METHODS)
def test_unreachable_goal_returns_no_path(tiny, method):
    r = search(tiny, "S", "X", method)
    assert r["found"] is False and r["path"] is None and r["cost"] is None
    assert r["expanded"] == 4                    # explored the whole component, then gave up


@pytest.mark.parametrize("method", METHODS)
def test_closures_can_cut_off_a_goal(tiny, method):
    r = search(tiny, "S", "G", method, closed=[2, 4, 5])
    assert r["found"] is False


def test_default_closure_makes_makhad_unreachable(graph):
    assert search(graph, "Attock City", "Makhad Sharif")["found"] is False
    assert search(graph, "Attock City", "Makhad Sharif", closed=[])["found"] is True


@pytest.mark.parametrize("method", METHODS)
def test_closed_roads_are_never_used(tiny, method):
    r = search(tiny, "S", "G", method, closed=[1])
    assert r["found"] and 1 not in r["road_ids"]


def test_obstacle_forces_a_detour(graph):
    road = next(r for r in graph.roads.values() if {r["a"], r["b"]} == {"Golra Mor", "Islamabad"})
    base = search(graph, "Islamabad", "Golra Railway Museum")
    detour = search(graph, "Islamabad", "Golra Railway Museum",
                    closed=set(graph.default_closed) | {road["id"]})
    assert road["id"] in base["road_ids"] and road["id"] not in detour["road_ids"]
    assert detour["cost"] > base["cost"]


def test_bad_arguments(graph):
    with pytest.raises(ValueError):
        search(graph, "Attock City", "Kund Park", "Dijkstra")
    with pytest.raises(ValueError):
        search(graph, "Attock City", "Kund Park", metric="hours")
    with pytest.raises(ValueError):
        search(graph, "Nowhere", "Kund Park")


# ---------------------------------------------------------------- heuristic
@pytest.mark.parametrize("metric", METRICS)
def test_heuristic_never_overestimates(graph, metric):
    report = check_heuristic(graph, metric)            # all roads open: the strictest case
    assert report["pairs_checked"] == len(graph.adj) * (len(graph.adj) - 1)
    assert report["admissible"], report["overestimates"]
    assert report["max_h_over_true"] <= 1.0


@pytest.mark.parametrize("metric", METRICS)
def test_heuristic_is_consistent(graph, metric):
    assert check_heuristic(graph, metric)["consistent"]
    assert check_heuristic(graph, metric, graph.default_closed)["consistent"]


def test_heuristic_check_detects_an_overestimate(tiny):
    tiny.roads[1]["minutes"] = 0.5               # far faster than 120 km/h: h would overestimate
    assert check_heuristic(tiny, "minutes")["admissible"] is False


# ---------------------------------------------------------------- step-by-step trace (animation)
@pytest.mark.parametrize("method", METHODS)
def test_trace_matches_the_search(graph, method):
    r = search(graph, "Attock City", "Golra Railway Museum", method, trace=True)
    steps = r["steps"]
    assert len(steps) == r["expanded"]
    assert [s["node"] for s in steps] == r["order"]
    assert steps[-1]["goal_reached"] and steps[-1]["path"] == r["path"]
    for i, s in enumerate(steps):
        expanded_so_far = set(r["order"][:i + 1])
        assert not any(f["node"] in expanded_so_far for f in s["frontier"])


@pytest.mark.parametrize("metric", METRICS)
def test_astar_expands_in_non_decreasing_f(graph, metric):
    """With a consistent heuristic, A* takes nodes off the frontier in order of f."""
    steps = search(graph, "Rawalpindi", "Kund Park", "A*", metric, trace=True)["steps"]
    fs = [s["f"] for s in steps]
    assert all(b >= a - 0.02 for a, b in zip(fs, fs[1:]))


def test_trace_of_an_unreachable_goal(graph):
    r = search(graph, "Islamabad", "Makhad Sharif", "A*", trace=True)
    assert r["found"] is False and len(r["steps"]) == r["expanded"]
    assert r["steps"][-1]["frontier"] == []
