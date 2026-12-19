# test_api.py - test cases for the Flask API (run: pytest -v)

def test_health(client):
    r = client.get("/api/health")
    assert r.status_code == 200 and r.json["places"] == 25


def test_plan_ok(api):
    r = api.post("/api/plan", json={"start": "Attock City", "depart": "09:00", "hours": 9,
                                       "interests": ["history"], "places": ["Attock Fort"]})
    assert r.status_code == 200 and r.json["ok"] is True
    assert r.json["plan"]["stops"][0]["name"] == "Attock Fort"


def test_plan_bad_hours_returns_400(api):
    r = api.post("/api/plan", json={"start": "Attock City", "depart": "09:00", "hours": 99,
                                       "interests": [], "places": ["Attock Fort"]})
    assert r.status_code == 400 and r.json["ok"] is False


def test_plan_with_no_json_returns_400(api):
    assert api.post("/api/plan").status_code == 400


def test_compare_returns_five_strategies(api):
    r = api.post("/api/compare", json={"start": "Attock City", "goal": "Taxila Museum"})
    assert r.status_code == 200
    assert [x["method"] for x in r.json["results"]] == ["BFS", "DFS", "UCS", "GBFS", "A*"]


def test_compare_bad_input_returns_400(api):
    assert api.post("/api/compare", json={"start": "x", "goal": "Kund Park"}).status_code == 400
    assert api.post("/api/compare", json={"start": "Attock City", "goal": "x"}).status_code == 400


def test_save_list_delete_trip(api):
    asked = {"start": "Attock City", "depart": "09:00", "hours": 9, "interests": [], "places": ["Attock Fort"]}
    saved = api.post("/api/trips", json={"title": "T", "request": asked})
    assert saved.status_code == 201
    trip_id = saved.json["trip"]["id"]
    assert trip_id in [t["id"] for t in api.get("/api/trips").json]
    assert api.delete(f"/api/trips/{trip_id}").status_code == 200
    assert api.get(f"/api/trips/{trip_id}").status_code == 404


def test_feedback_rating_validation(api):
    assert api.post("/api/feedback", json={"rating": 5}).status_code == 201
    assert api.post("/api/feedback", json={"rating": 9}).status_code == 400
    assert api.post("/api/feedback", json={"rating": "x"}).status_code == 400


def test_setup_contains_roads_nodes_and_objectives(api):
    s = api.get("/api/setup").json
    assert len(s["roads"]) >= 30 and "Motorway Jct" in s["nodes"]
    assert [o["value"] for o in s["objectives"]] == ["minutes", "km"]


def test_plan_with_objective_and_closed_roads(api):
    body = {"start": "Attock City", "depart": "09:00", "hours": 9, "interests": [],
            "places": ["Attock Fort", "Kund Park"], "objective": "km",
            "closed_roads": [["Attock Bridge Jct", "Attock Fort"], ["Attock Khurd", "Attock Fort"]]}
    r = api.post("/api/plan", json=body)
    assert r.status_code == 200
    plan = r.json["plan"]
    assert [s["name"] for s in plan["stops"]] == ["Kund Park"]
    assert plan["summary"]["objective"] == "km" and plan["summary"]["closed_roads"] == 2


def test_plan_rejects_bad_objective_and_bad_road(api):
    base = {"start": "Attock City", "depart": "09:00", "hours": 9, "interests": [], "places": ["Attock Fort"]}
    assert api.post("/api/plan", json={**base, "objective": "cheapest"}).status_code == 400
    assert api.post("/api/plan", json={**base, "closed_roads": [["A", "B"]]}).status_code == 400


def test_compare_respects_objective_and_closures(api):
    r = api.post("/api/compare", json={"start": "Attock City", "goal": "Hasan Abdal", "objective": "km"})
    rows = {x["method"]: x for x in r.json["results"]}
    assert rows["A*"]["km"] == 34 and rows["A*"]["optimal"]
    r = api.post("/api/compare", json={"start": "Attock City", "goal": "Hasan Abdal",
                                          "closed_roads": [["Attock City", "Motorway Jct"]]})
    assert r.json["results"][4]["minutes"] == 46
    assert api.post("/api/compare", json={"start": "Attock City", "goal": "Hasan Abdal",
                                             "objective": "x"}).status_code == 400


def test_saving_works_out_the_plan_itself(api):
    """A made-up plan from the browser is ignored, so it can never break the trip list."""
    asked = {"start": "Attock City", "depart": "09:00", "hours": 9, "interests": [], "places": ["Attock Fort"]}
    r = api.post("/api/trips", json={"request": asked, "plan": {"summary": "broken"}})
    assert r.status_code == 201 and r.json["trip"]["stops"] == ["Attock Fort"]
    assert api.get("/api/trips").status_code == 200
    assert api.post("/api/trips", json={"request": {"start": "x"}}).status_code == 400


def test_odd_input_is_a_400_and_never_a_crash(api):
    base = {"start": "Attock City", "depart": "09:00", "hours": 8, "interests": [], "places": ["Attock Fort"]}
    for bad in ({"hours": "nan"}, {"depart": "99:99"}, {"depart": None}, {"places": [["x"]]}, {"places": "Attock Fort"},
                {"interests": 5}, {"closed_roads": 5}, {"start": ["x"]}, {"objective": []}):
        r = api.post("/api/plan", json={**base, **bad})
        assert r.status_code == 400 and r.json["code"], bad
    assert api.post("/api/plan", json=[1, 2]).status_code == 400
    assert api.client.post("/api/auth/register", json={"name": 1, "email": 2, "password": 3}).status_code == 400
    assert api.post("/api/compare", json={"start": [], "goal": {}}).status_code == 400


def test_compare_includes_replay_steps(api):
    rows = api.post("/api/compare", json={"start": "Attock City", "goal": "Taxila Museum"}).json["results"]
    for r in rows:
        assert [s["node"] for s in r["steps"]] == r["order"] and r["steps"][0]["parent"] is None


def test_results_feed_the_website(api):
    r = api.get("/api/results").json
    assert [x["method"] for x in r["benchmark"]["open"]["minutes"]] == ["BFS", "DFS", "UCS", "GBFS", "A*"]
    assert r["benchmark"]["invalid"] == 0 and r["ml"]["winner"]


# ---------- who may use what ----------
FEATURES = [("get", "/api/setup"), ("post", "/api/plan"), ("post", "/api/compare"), ("get", "/api/trips"),
            ("post", "/api/trips"), ("get", "/api/trips/1"), ("delete", "/api/trips/1"), ("post", "/api/feedback"),
            ("get", "/api/places"), ("get", "/api/stats"), ("get", "/api/results")]


def test_every_feature_needs_a_login(client):
    for method, url in FEATURES:
        r = getattr(client, method)(url, json={})
        assert r.status_code == 401 and r.json["code"] == "login_needed", url
        r = getattr(client, method)(url, json={}, headers={"Authorization": "Bearer forged"})
        assert r.status_code == 401, url


def test_preview_is_public_and_small(client):
    r = client.get("/api/preview")
    assert r.status_code == 200
    p = r.json
    assert len(p["starts"]) == 4 and "history" in p["interests"] and p["counts"]["places"] == 25
    assert 0 < len(p["places"]) <= 6 and "roads" not in p and "nodes" not in p