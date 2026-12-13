# test_benchmark.py - the evaluation script must find no problems (run: pytest -v)
from benchmark import is_valid_path, load_planner, run


def test_benchmark_finds_no_problems():
    planner = load_planner()
    rows, problems = run(planner, scenarios=3, closures=3, repeats=1)
    assert problems == []                      # valid paths, UCS and A* optimal, algorithms agree
    assert len(rows) > 0 and all(r["valid_path"] for r in rows)


def test_astar_expands_no_more_nodes_than_ucs_on_average():
    planner = load_planner()
    rows, _ = run(planner, scenarios=3, closures=3, repeats=1)
    def avg(method):
        found = [r["expanded"] for r in rows if r["method"] == method and r["found"]]
        return sum(found) / len(found)
    assert avg("A*") <= avg("UCS")


def test_path_validator_rejects_bad_paths():
    planner = load_planner()
    ok = planner.search("Attock City", "Kund Park", "A*")
    assert is_valid_path(planner, "Attock City", "Kund Park", ok["path"], "minutes", frozenset(), ok["cost"])
    # skips a road that does not exist
    assert not is_valid_path(planner, "Attock City", "Kund Park", ["Attock City", "Kund Park"], "minutes", frozenset(), 10)
    # right path, wrong cost
    assert not is_valid_path(planner, "Attock City", "Kund Park", ok["path"], "minutes", frozenset(), ok["cost"] + 1)
    # uses a closed road
    closed = planner.parse_closed([[ok["path"][0], ok["path"][1]]])
    assert not is_valid_path(planner, "Attock City", "Kund Park", ok["path"], "minutes", closed, ok["cost"])