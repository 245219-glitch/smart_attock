"""run_demo.py - console trace of the route searches and the ordering strategies.

Run from the backend folder:  python scripts/run_demo.py
"""
import _path  # noqa: F401

from smart_tourism import create_app
from smart_tourism.ai import METHODS, ORDERINGS, search
from smart_tourism.api.helpers import get_planner

TRIP = dict(start="Attock City", selected=["Attock Fort", "Attock Khurd", "Kund Park", "Taxila Museum",
                                           "Wah Garden", "Makhad Sharif"],
            depart_text="09:00", hours=9, interests=["history", "photography"])

app = create_app()
with app.app_context():
    p = get_planner()
    start, goal = "Attock City", "Golra Railway Museum"
    print(f"=== Route search: {start} -> {goal} ===")
    for metric in ("minutes", "km"):
        for m in METHODS:
            r = search(p.graph, start, goal, m, metric)
            print(f"{metric:7} {m:4}  cost={r['cost']:>7}  expanded={r['expanded']:>2}  "
                  f"time={r['time_ms']:.3f} ms  path={' > '.join(r['path'])}")

    print("\n=== Unreachable goal (road to Makhad Sharif closed by flooding) ===")
    r = search(p.graph, "Attock City", "Makhad Sharif")
    print("found:", r["found"], "| expanded:", r["expanded"])

    print("\n=== Stop ordering strategies on the same trip ===")
    for row in p.compare_orderings(**TRIP)["results"]:
        print(f"{row['label']:26} score={row['score']:>5}  finish={row['finish']:>9}  "
              f"stops={', '.join(row['stops'])}  ({row['work']} {row['work_unit']}, {row['time_ms']} ms)")

    print("\n=== Day plan (A*, branch and bound) ===")
    plan = p.plan_trip(**TRIP)
    for s in plan["stops"]:
        print(s["order"], s["name"], "| arrive", s["arrive"], "| leave", s["leave"], "| drive", s["travel_minutes"], "min")
    if plan["return_leg"]:
        print("Back at", plan["start"]["name"], plan["return_leg"]["arrive"])
    for s in plan["skipped"]:
        print("Skipped", s["name"], "-", s["reason"])
