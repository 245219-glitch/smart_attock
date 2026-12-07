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
