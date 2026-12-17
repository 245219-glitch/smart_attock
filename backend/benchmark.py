# benchmark.py - evaluation of the five search strategies (for the report).
#
# Runs BFS, DFS, UCS, GBFS and A* on many start/goal cases, for both objectives
# (fastest / shortest), with all roads open and with random road closures
# (which also creates "no path" cases). For every run it checks that the path
# is valid and records cost, nodes expanded and run time.
#
# Run:   python benchmark.py
# Output: results/benchmark_cases.csv   every single run
#         results/benchmark_summary.md  tables to paste into the report

import argparse
import csv
import json
import os
import random
import statistics

from planner import OBJECTIVES, Planner

BASE = os.path.dirname(os.path.abspath(__file__))


def load_planner():
    with open(os.path.join(BASE, "data", "places.json"), encoding="utf-8") as f:
        data = json.load(f)
    return Planner(data["nodes"], data["places"], data["roads"], data["interests"])


def is_valid_path(planner, start, goal, path, objective, blocked, reported_cost):
    """A returned path is valid when it starts at the start, ends at the goal,
    never repeats a node, only uses real open roads, and its cost adds up."""
    if not path or path[0] != start or path[-1] != goal:
        return False
    if len(set(path)) != len(path):
        return False
    for a, b in zip(path, path[1:]):
        key = frozenset((a, b))
        if key not in planner.road_set or key in blocked:
            return False
    return abs(planner.get_g(path, objective) - reported_cost) < 1e-9


def run(planner, scenarios=20, closures=3, repeats=15, seed=2026):
    rng = random.Random(seed)
    all_roads = [[a, b] for a, b, _, _ in planner.roads]
    settings = [("open", frozenset())]
    for i in range(1, scenarios + 1):
        settings.append((f"closed-{i}", planner.parse_closed(rng.sample(all_roads, closures))))

    rows, problems = [], []
    for label, blocked in settings:
        group = "open" if label == "open" else "closed"
        for start in planner.starts:
            for goal in planner.places:
                for objective in OBJECTIVES:
                    runs = {m: planner.search(start, goal, m, objective, blocked) for m in planner.METHODS}

                    # all five searches are complete, so they must agree on reachability
                    if len({r["found"] for r in runs.values()}) != 1:
                        problems.append(f"{label} {start}->{goal} {objective}: algorithms disagree on reachability")
                    best = min((r["cost"] for r in runs.values() if r["found"]), default=None)

                    for m, r in runs.items():
                        # median run time over several repeats (one run is too noisy)
                        times = [planner.search(start, goal, m, objective, blocked)["time_ms"] for _ in range(repeats)]
                        valid = (not r["found"]) or is_valid_path(planner, start, goal, r["path"], objective, blocked, r["cost"])
                        optimal = r["found"] and abs(r["cost"] - best) < 1e-9
                        if not valid:
                            problems.append(f"{label} {start}->{goal} {objective} {m}: INVALID PATH {r['path']}")
                        if m in ("UCS", "A*") and r["found"] and not optimal:
                            problems.append(f"{label} {start}->{goal} {objective} {m}: not optimal")
                        rows.append({
                            "setting": group, "scenario": label, "start": start, "goal": goal,
                            "objective": objective, "closed_roads": len(blocked), "method": m,
                            "found": r["found"], "valid_path": valid, "optimal": optimal,
                            "cost": r["cost"], "minutes": r["minutes"], "km": r["km"],
                            "expanded": r["expanded"], "time_ms": round(statistics.median(times), 4),
                            "path": " > ".join(r["path"]) if r["path"] else "",
                        })
    return rows, problems


def summarise(rows, problems):
    out = []
    n_cases = len({(r["scenario"], r["start"], r["goal"], r["objective"]) for r in rows})
    no_path = len({(r["scenario"], r["start"], r["goal"], r["objective"]) for r in rows if not r["found"]})
    invalid = sum(1 for r in rows if not r["valid_path"])
    out.append("# Benchmark summary\n")
    out.append(f"- Cases (start, goal, objective, road setting): **{n_cases}**; searches run: **{len(rows)}** (5 algorithms each)")
    out.append(f"- Cases with **no path** (all five algorithms agreed): **{no_path}**")
    out.append(f"- Invalid paths returned: **{invalid}**")
    out.append(f"- Run time is the median of repeated runs in milliseconds, on the machine that ran this script.")
    out.append(f"- Problems found: **{len(problems)}**" + ("" if not problems else "\n  - " + "\n  - ".join(problems[:20])))
    out.append("")

    for setting, title in (("open", "All roads open"), ("closed", "With random road closures (3 roads closed per scenario)")):
        for objective, name in (("minutes", "Fastest (cost = minutes)"), ("km", "Shortest (cost = km)")):
            sub = [r for r in rows if r["setting"] == setting and r["objective"] == objective]
            if not sub:
                continue
            out.append(f"## {title}, {name}\n")
            out.append("| Algorithm | Reachable cases | Optimal | Avg extra cost vs optimal | Avg nodes expanded | Avg time (ms) |")
            out.append("|---|---|---|---|---|---|")
            # best cost for each case, taken from the five algorithms
            best = {}
            for r in sub:
                if r["found"]:
                    k = (r["scenario"], r["start"], r["goal"])
                    best[k] = min(best.get(k, float("inf")), r["cost"])
            for m in ("BFS", "DFS", "UCS", "GBFS", "A*"):
                mine = [r for r in sub if r["method"] == m]
                found = [r for r in mine if r["found"]]
                if found:
                    opt = sum(1 for r in found if r["optimal"])
                    extra = statistics.mean((r["cost"] - best[(r["scenario"], r["start"], r["goal"])])
                                            / best[(r["scenario"], r["start"], r["goal"])] * 100 for r in found)
                    out.append(f"| {m} | {len(found)} of {len(mine)} | {opt / len(found) * 100:.1f}% | {extra:.1f}% | "
                               f"{statistics.mean(r['expanded'] for r in found):.1f} | "
                               f"{statistics.mean(r['time_ms'] for r in found):.3f} |")
                else:
                    out.append(f"| {m} | 0 of {len(mine)} | - | - | - | - |")
            out.append("")
    return "\n".join(out)


def web_summary(rows, problems):
    """The "all roads open" numbers for the AI lab page."""
    out = {"searches": len(rows), "invalid": sum(1 for r in rows if not r["valid_path"]),
           "problems": len(problems), "open": {}}
    for objective in OBJECTIVES:
        sub = [r for r in rows if r["setting"] == "open" and r["objective"] == objective and r["found"]]
        best = {}
        for r in sub:
            k = (r["start"], r["goal"])
            best[k] = min(best.get(k, float("inf")), r["cost"])
        table = []
        for m in Planner.METHODS:
            mine = [r for r in sub if r["method"] == m]
            table.append({"method": m, "cases": len(mine),
                          "optimal_pct": round(100 * sum(1 for r in mine if r["optimal"]) / len(mine), 1),
                          "extra_pct": round(statistics.mean((r["cost"] / best[(r["start"], r["goal"])] - 1) * 100 for r in mine), 1),
                          "expanded": round(statistics.mean(r["expanded"] for r in mine), 1),
                          "time_ms": round(statistics.mean(r["time_ms"] for r in mine), 3)})
        out["open"][objective] = table
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--scenarios", type=int, default=20, help="number of random road-closure scenarios")
    ap.add_argument("--closures", type=int, default=3, help="roads closed in each scenario")
    ap.add_argument("--repeats", type=int, default=15, help="timing repeats per run")
    ap.add_argument("--seed", type=int, default=2026)
    args = ap.parse_args()

    planner = load_planner()
    rows, problems = run(planner, args.scenarios, args.closures, args.repeats, args.seed)

    os.makedirs(os.path.join(BASE, "results"), exist_ok=True)
    csv_path = os.path.join(BASE, "results", "benchmark_cases.csv")
    with open(csv_path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader()
        w.writerows(rows)

    summary = summarise(rows, problems)
    md_path = os.path.join(BASE, "results", "benchmark_summary.md")
    with open(md_path, "w", encoding="utf-8") as f:
        f.write(summary + "\n")
    with open(os.path.join(BASE, "results", "benchmark_summary.json"), "w", encoding="utf-8") as f:
        json.dump(web_summary(rows, problems), f, indent=1)          # read by the website

    print(summary)
    print("\nSaved:", csv_path)
    print("Saved:", md_path)


if __name__ == "__main__":
    main()
