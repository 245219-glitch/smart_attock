"""Flask API: planning, comparison, metrics, trip ownership, admin protection."""
A = {"X-Client-Id": "client-aaaaaaaa"}
B = {"X-Client-Id": "client-bbbbbbbb"}
ADMIN = {"Authorization": "Bearer test-admin-token"}
REQ = {"start": "Attock City", "places": ["Attock Fort", "Kund Park"], "depart": "09:00", "hours": 6,
       "interests": ["history"]}


def test_health_and_setup(client):
    assert client.get("/api/health").get_json()["ok"]
    s = client.get("/api/setup").get_json()
    assert len(s["places"]) >= 20 and len(s["roads"]) >= 50
    assert s["methods"] == ["BFS", "DFS", "UCS", "GBFS", "A*"]
    assert [o["key"] for o in s["orderings"]] == ["exact", "greedy", "annealing", "genetic"]
    assert any(r["closed"] for r in s["roads"])
    assert s["model"]["available"] and s["model"]["synthetic_data"] is True


def test_plan_and_errors(client):
    r = client.post("/api/plan", json=REQ)
    assert r.status_code == 200 and r.get_json()["plan"]["summary"]["places_visited"] == 2
    r = client.post("/api/plan", json={**REQ, "hours": 99})
    assert r.status_code == 400 and "between" in r.get_json()["error"]
    r = client.post("/api/plan", data="not json", content_type="application/json")
    assert r.status_code == 400


def test_plan_no_path(client):
    r = client.post("/api/plan", json={**REQ, "places": ["Makhad Sharif"]})
    plan = r.get_json()["plan"]
    assert r.status_code == 200 and plan["stops"] == []
    assert plan["skipped"][0]["reason"].startswith("No path")


def test_compare(client):
    r = client.post("/api/compare/routes", json={"start": "Attock City", "goal": "Taxila Museum", "metric": "km"})
    rows = r.get_json()["results"]
    assert [x["method"] for x in rows] == ["BFS", "DFS", "UCS", "GBFS", "A*"]
    assert next(x for x in rows if x["method"] == "A*")["optimal"]
    assert all("time_ms" in x and "expanded" in x for x in rows)


def test_compare_unreachable(client):
    out = client.post("/api/compare/routes", json={"start": "Islamabad", "goal": "Makhad Sharif"}).get_json()
    assert out["reachable"] is False and not any(x["found"] for x in out["results"])


def test_benchmark_and_heuristic_endpoints(client):
    out = client.post("/api/benchmark/routes", json={"metric": "minutes"}).get_json()
    by = {r["method"]: r for r in out["results"]}
    assert all(r["valid_pct"] == 100 for r in by.values())
    assert by["A*"]["optimal_pct"] == 100 and by["UCS"]["optimal_pct"] == 100
    assert by["A*"]["mean_expanded"] < by["UCS"]["mean_expanded"]
    h = client.get("/api/heuristic-check").get_json()["results"]
    assert all(x["admissible"] and x["consistent"] for x in h)


def test_trips_are_private_and_replanned_by_server(client):
    fake = {"summary": {"hacked": True}, "start": {"name": "x"}, "stops": []}
    r = client.post("/api/trips", json={"title": "Day out", "request": REQ, "plan": fake}, headers=A)
    assert r.status_code == 201
    tid = r.get_json()["trip"]["id"]
    full = client.get(f"/api/trips/{tid}", headers=A).get_json()
    assert "hacked" not in full["plan"]["summary"] and full["plan"]["summary"]["places_visited"] == 2
    assert len(client.get("/api/trips", headers=A).get_json()) == 1
    assert client.get("/api/trips", headers=B).get_json() == []
    assert client.get(f"/api/trips/{tid}", headers=B).status_code == 404
    assert client.delete(f"/api/trips/{tid}", headers=B).status_code == 404
    assert client.delete(f"/api/trips/{tid}", headers=A).status_code == 200
    assert client.post("/api/trips", json={"request": REQ}).status_code == 400     # no browser id


def test_trip_with_invalid_request_is_rejected(client):
    r = client.post("/api/trips", json={"request": {**REQ, "start": "Mars"}}, headers=A)
    assert r.status_code == 400


def test_feedback(client):
    assert client.post("/api/feedback", json={"rating": 9}).status_code == 400
    r = client.post("/api/feedback", json={"rating": 5, "request": REQ, "stops": ["Attock Fort", "<script>"]})
    assert r.status_code == 201
    assert client.get("/api/feedback").status_code == 401             # not signed in
    rows = client.get("/api/feedback", headers=ADMIN).get_json()
    assert rows[0]["request"]["stops"] == ["Attock Fort"]


def test_admin_place_edit(client):
    assert client.put("/api/places/Kund Park", json={"visit_minutes": 30}).status_code == 401
    assert client.put("/api/places/Kund Park", json={"visit_minutes": 30},
                      headers={"Authorization": "Bearer wrong"}).status_code == 401
    r = client.put("/api/places/Kund Park", json={"visit_minutes": 30}, headers=ADMIN)
    assert r.status_code == 200 and r.get_json()["place"]["visit_minutes"] == 30
    assert client.put("/api/places/Kund Park", json={"open": "20:00"}, headers=ADMIN).status_code == 400
    assert client.put("/api/places/Kund Park", json={"open": "99:99"}, headers=ADMIN).status_code == 400
    plan = client.post("/api/plan", json={**REQ, "places": ["Kund Park"]}).get_json()["plan"]
    assert plan["stops"][0]["visit_minutes"] == 30                    # planner picked up the change


def test_unknown_api_route_is_json_404(client):
    r = client.get("/api/nope")
    assert r.status_code == 404 and r.get_json()["ok"] is False


def test_admin_disabled_without_token(tmp_path):
    from smart_tourism import create_app
    app = create_app({"SQLALCHEMY_DATABASE_URI": "sqlite:///" + str(tmp_path / "x.db"), "ADMIN_TOKEN": ""})
    c = app.test_client()
    assert c.get("/api/feedback", headers={"Authorization": "Bearer "}).status_code == 401


def test_trace_endpoint(client):
    out = client.post("/api/trace", json={"start": "Wah Cantt", "goal": "Faisal Mosque", "method": "A*"}).get_json()
    r = out["result"]
    assert r["found"] and len(r["steps"]) == r["expanded"] and r["coords"]
    assert client.post("/api/trace", json={"start": "Mars", "goal": "Faisal Mosque"}).status_code == 400


def test_compare_orderings_endpoint(client):
    out = client.post("/api/compare/orderings", json={**REQ, "places": ["Attock Fort", "Kund Park",
                                                                         "Taxila Museum", "Wah Garden"]}).get_json()
    rows = {r["key"]: r for r in out["results"]}
    assert set(rows) == {"exact", "greedy", "annealing", "genetic"}
    assert rows["exact"]["optimal"]
    assert all(r["score"] <= rows["exact"]["score"] + 1e-6 for r in rows.values())
    assert client.post("/api/compare/orderings", json={**REQ, "hours": 0}).status_code == 400


def test_plan_with_each_ordering(client):
    for key in ("exact", "greedy", "annealing", "genetic"):
        plan = client.post("/api/plan", json={**REQ, "ordering": key}).get_json()["plan"]
        assert plan["settings"]["ordering"] == key
        assert "finish_min" in plan["summary"] and "arrive_min" in plan["stops"][0]


def test_ordering_benchmark_endpoint(client):
    out = client.get("/api/benchmark/orderings").get_json()
    rows = {r["key"]: r for r in out["results"]}
    assert rows["exact"]["optimal_pct"] == 100 and out["trips"] == 20
