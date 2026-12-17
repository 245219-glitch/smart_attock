# simulate_data.py - builds the training dataset.
#
# IMPORTANT (say this in the report): the app has no real visitor ratings yet,
# so the ratings here are SIMULATED. Random trip requests are run through the
# real planner, and a rating (1-5 stars) is then assigned by an explicit
# "visitor satisfaction" rule plus random noise (see simulated_rating).
# The model therefore learns that rule, not real tourist taste. When real
# ratings are collected through the app's star widget, they can replace this file.
#
# Run:  python -m ml.simulate_data --n 3000

import argparse
import csv
import json
import os
import random

from planner import OBJECTIVES, Planner
from ml.features import FEATURES, plan_features

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_PATH = os.path.join(BASE, "ml", "data", "plans_synthetic.csv")


def load_planner():
    with open(os.path.join(BASE, "data", "places.json"), encoding="utf-8") as f:
        d = json.load(f)
    return Planner(d["nodes"], d["places"], d["roads"], d["interests"])


def simulated_rating(f, rng):
    """The assumed visitor-satisfaction rule (documented so it can be criticised):
       + happier when the visited places match the interests
       + happier when most requested places fit in the day
       - unhappy about waiting for places to open
       - unhappy about long driving (over 2.5 hours)
       - unhappy when the day is packed (over 92% of the time budget used)
       + random noise, then rounded to 1..5 stars."""
    if f["n_visited"] == 0:
        return 1
    s = 1.7
    s += 1.8 * f["match_ratio"] if f["n_interests"] > 0 else 0.4
    s += 1.2 * f["visited_ratio"]
    s -= 0.010 * f["wait_minutes"]
    s -= 0.006 * max(0.0, f["travel_minutes"] - 150)
    if f["time_used_ratio"] > 0.92:
        s -= 0.6
    s += rng.gauss(0, 0.45)
    return int(min(5, max(1, round(s))))


def generate(n=3000, seed=2026):
    rng = random.Random(seed)
    planner = load_planner()
    places = list(planner.places)
    roads = [[a, b] for a, b, _, _ in planner.roads]
    rows = []
    while len(rows) < n:
        request = {
            "start": rng.choice(planner.starts),
            "depart": f"{rng.randint(6, 12):02d}:{rng.choice(['00', '30'])}",
            "hours": rng.choice([3, 4, 5, 6, 7, 8, 9, 10, 12]),
            "interests": rng.sample(planner.interests_list, rng.randint(0, 3)),
            "places": rng.sample(places, rng.randint(1, 5)),
            "objective": rng.choice(OBJECTIVES),
            "closed_roads": rng.sample(roads, rng.choice([0, 0, 0, 1, 2, 3])),
            "round_trip": rng.random() < 0.8,
        }
        try:
            plan = planner.plan_trip(request["start"], request["places"], request["depart"],
                                     request["hours"], request["interests"],
                                     request["objective"], request["closed_roads"], request["round_trip"])
        except ValueError:
            continue
        f = plan_features(plan, request)
        f["rating"] = simulated_rating(f, rng)
        rows.append(f)
    return rows


def save(rows, path=DATA_PATH):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=FEATURES + ["rating"])
        w.writeheader()
        w.writerows(rows)
    return path


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--n", type=int, default=3000)
    ap.add_argument("--seed", type=int, default=2026)
    a = ap.parse_args()
    data = generate(a.n, a.seed)
    print("Saved", len(data), "rows to", save(data))
    counts = {k: sum(1 for r in data if r["rating"] == k) for k in range(1, 6)}
    print("Rating counts:", counts)
