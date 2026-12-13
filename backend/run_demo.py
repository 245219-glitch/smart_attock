# Console demo of the A* planner (good for an "Output SS" screenshot).
from app import app, get_planner

with app.app_context():
    p = get_planner()
    trace = []
    path, cost, explored = p.a_star("Attock City", "Taxila Museum", trace=trace)
    for t in trace:
        print("Exploring", t["node"], "path:", t["path"], "g =", t["g"], "h =", t["h"], "f =", t["f"])
    print("Path:", path, "| cost:", cost, "min | explored:", explored)
    plan = p.plan_trip("Attock City", ["Attock Fort", "Attock Khurd", "Kund Park", "Taxila Museum"],
                       "09:00", 9, ["history", "photography"])
    for s in plan["stops"]:
        print(s["order"], s["name"], "| arrive", s["arrive"], "| leave", s["leave"], "| drive", s["travel_minutes"], "min")
    print("Summary:", plan["summary"])

# ---- competing objectives and a closed road ----
print()
print("=== Fastest vs shortest: Attock City to Hasan Abdal ===")
for objective in ("minutes", "km"):
    r = p.search("Attock City", "Hasan Abdal", "A*", objective)
    print(objective, "->", r["minutes"], "min,", r["km"], "km via", r["path"])
closed = p.parse_closed([["Attock City", "Motorway Jct"]])
r = p.search("Attock City", "Hasan Abdal", "A*", "minutes", closed)
print("Motorway closed ->", r["minutes"], "min,", r["km"], "km via", r["path"])

# ---- unreachable goal: a place that no road connects to ----
print()
print("=== Unreachable goal ===")
p.graph["Island Fort"] = {}
p.nodes["Island Fort"] = {"lat": 33.95, "lng": 72.10, "kind": "place"}
for method in p.METHODS:
    r = p.search("Attock City", "Island Fort", method)
    print(method, "| found:", r["found"], "| nodes expanded:", r["expanded"])