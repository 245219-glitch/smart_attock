# test_api.py - test cases for the Flask API (run: pytest -v)

def test_health(client):
    r = client.get("/api/health")
    assert r.status_code == 200 and r.json["places"] == 25


def test_plan_ok(client):
    r = client.post("/api/plan", json={"start": "Attock City", "depart": "09:00", "hours": 9,
                                       "interests": ["history"], "places": ["Attock Fort"]})
    assert r.status_code == 200 and r.json["ok"] is True
    assert r.json["plan"]["stops"][0]["name"] == "Attock Fort"


def test_plan_bad_hours_returns_400(client):
    r = client.post("/api/plan", json={"start": "Attock City", "depart": "09:00", "hours": 99,
                                       "interests": [], "places": ["Attock Fort"]})
    assert r.status_code == 400 and r.json["ok"] is False


def test_plan_with_no_json_returns_400(client):
    assert client.post("/api/plan").status_code == 400


def test_compare_returns_five_strategies(client):
    r = client.post("/api/compare", json={"start": "Attock City", "goal": "Taxila Museum"})
    assert r.status_code == 200
    assert [x["method"] for x in r.json["results"]] == ["BFS", "DFS", "UCS", "GBFS", "A*"]


def test_compare_bad_input_returns_400(client):
    assert client.post("/api/compare", json={"start": "x", "goal": "Kund Park"}).status_code == 400
    assert client.post("/api/compare", json={"start": "Attock City", "goal": "x"}).status_code == 400


def test_save_list_delete_trip(client):
    asked = {"start": "Attock City", "depart": "09:00", "hours": 9, "interests": [], "places": ["Attock Fort"]}
    h = {"X-Guest-Id": "guest-browser-000001"}
    saved = client.post("/api/trips", json={"title": "T", "request": asked}, headers=h)
    assert saved.status_code == 201
    trip_id = saved.json["trip"]["id"]
    assert trip_id in [t["id"] for t in client.get("/api/trips", headers=h).json]
    assert client.delete(f"/api/trips/{trip_id}", headers=h).status_code == 200
    assert client.get(f"/api/trips/{trip_id}", headers=h).status_code == 404


def test_feedback_rating_validation(client):
    assert client.post("/api/feedback", json={"rating": 5}).status_code == 201
    assert client.post("/api/feedback", json={"rating": 9}).status_code == 400
    assert client.post("/api/feedback", json={"rating": "x"}).status_code == 400


def test_setup_contains_roads_nodes_and_objectives(client):
    s = client.get("/api/setup").json
    assert len(s["roads"]) >= 30 and "Motorway Jct" in s["nodes"]
    assert [o["value"] for o in s["objectives"]] == ["minutes", "km"]


def test_plan_with_objective_and_closed_roads(client):
    body = {"start": "Attock City", "depart": "09:00", "hours": 9, "interests": [],
            "places": ["Attock Fort", "Kund Park"], "objective": "km",
            "closed_roads": [["Attock Bridge Jct", "Attock Fort"], ["Attock Khurd", "Attock Fort"]]}
    r = client.post("/api/plan", json=body)
    assert r.status_code == 200
    plan = r.json["plan"]
    assert [s["name"] for s in plan["stops"]] == ["Kund Park"]
    assert plan["summary"]["objective"] == "km" and plan["summary"]["closed_roads"] == 2


def test_plan_rejects_bad_objective_and_bad_road(client):
    base = {"start": "Attock City", "depart": "09:00", "hours": 9, "interests": [], "places": ["Attock Fort"]}
    assert client.post("/api/plan", json={**base, "objective": "cheapest"}).status_code == 400
    assert client.post("/api/plan", json={**base, "closed_roads": [["A", "B"]]}).status_code == 400


def test_compare_respects_objective_and_closures(client):
    r = client.post("/api/compare", json={"start": "Attock City", "goal": "Hasan Abdal", "objective": "km"})
    rows = {x["method"]: x for x in r.json["results"]}
    assert rows["A*"]["km"] == 34 and rows["A*"]["optimal"]
    r = client.post("/api/compare", json={"start": "Attock City", "goal": "Hasan Abdal",
                                          "closed_roads": [["Attock City", "Motorway Jct"]]})
    assert r.json["results"][4]["minutes"] == 46
    assert client.post("/api/compare", json={"start": "Attock City", "goal": "Hasan Abdal",
                                             "objective": "x"}).status_code == 400


def test_saving_works_out_the_plan_itself(client):
    """A made-up plan from the browser is ignored, so it can never break the trip list."""
    h = {"X-Guest-Id": "guest-browser-000002"}
    asked = {"start": "Attock City", "depart": "09:00", "hours": 9, "interests": [], "places": ["Attock Fort"]}
    r = client.post("/api/trips", json={"request": asked, "plan": {"summary": "broken"}}, headers=h)
    assert r.status_code == 201 and r.json["trip"]["stops"] == ["Attock Fort"]
    assert client.get("/api/trips", headers=h).status_code == 200
    assert client.post("/api/trips", json={"request": {"start": "x"}}, headers=h).status_code == 400
    assert client.post("/api/trips", json={"request": asked}).status_code == 401          # no guest id


def test_odd_input_is_a_400_and_never_a_crash(client):
    base = {"start": "Attock City", "depart": "09:00", "hours": 8, "interests": [], "places": ["Attock Fort"]}
    for bad in ({"hours": "nan"}, {"depart": "99:99"}, {"depart": None}, {"places": [["x"]]}, {"places": "Attock Fort"},
                {"interests": 5}, {"closed_roads": 5}, {"start": ["x"]}, {"objective": []}):
        r = client.post("/api/plan", json={**base, **bad})
        assert r.status_code == 400 and r.json["code"], bad
    assert client.post("/api/plan", json=[1, 2]).status_code == 400
    assert client.post("/api/auth/register", json={"name": 1, "email": 2, "password": 3}).status_code == 400
    assert client.post("/api/compare", json={"start": [], "goal": {}}).status_code == 400


def test_compare_includes_replay_steps(client):
    rows = client.post("/api/compare", json={"start": "Attock City", "goal": "Taxila Museum"}).json["results"]
    for r in rows:
        assert [s["node"] for s in r["steps"]] == r["order"] and r["steps"][0]["parent"] is None


def test_results_feed_the_website(client):
    r = client.get("/api/results").json
    assert [x["method"] for x in r["benchmark"]["open"]["minutes"]] == ["BFS", "DFS", "UCS", "GBFS", "A*"]
    assert r["benchmark"]["invalid"] == 0 and r["ml"]["winner"]
