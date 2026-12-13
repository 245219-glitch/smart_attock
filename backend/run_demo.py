# run_demo.py - console demo of the search strategies and the planner.
#   python run_demo.py
from app import create_app, get_planner
from search import METHODS, search

app = create_app()
with app.app_context():
    p = get_planner()
    start, goal = "Attock City", "Golra Railway Museum"
    print(f"=== {start} -> {goal} ===")
    for metric in ("minutes", "km"):
        for m in METHODS:
            r = search(p.graph, start, goal, m, metric)
            print(f"{metric:7} {m:4}  cost={r['cost']:>7}  expanded={r['expanded']:>2}  "
                  f"time={r['time_ms']:.3f} ms  path={' > '.join(r['path'])}")

    print("\n=== Unreachable goal (road to Makhad Sharif closed by flooding) ===")
    r = search(p.graph, "Attock City", "Makhad Sharif")
    print("found:", r["found"], "| expanded:", r["expanded"])

    print("\n=== Day plan ===")
    plan = p.plan_trip("Attock City", ["Attock Fort", "Attock Khurd", "Kund Park", "Taxila Museum", "Makhad Sharif"],
                       "09:00", 9, ["history", "photography"])
    for s in plan["stops"]:
        print(s["order"], s["name"], "| arrive", s["arrive"], "| leave", s["leave"], "| drive", s["travel_minutes"], "min")
    if plan["return_leg"]:
        print("Back at", plan["start"]["name"], plan["return_leg"]["arrive"])
    for s in plan["skipped"]:
        print("Skipped", s["name"], "-", s["reason"])
    print("Summary:", plan["summary"])
