# test_ml.py - tests for the ML part (run: pytest -v)
import numpy as np
import pytest

from ml import predict as predict_module
from ml.features import FEATURES, plan_features, to_vector
from ml.simulate_data import generate, load_planner
from ml.train import candidate_models, run, split_data


@pytest.fixture(scope="module")
def small_data():
    rows = generate(300, seed=7)
    X = np.array([to_vector(r) for r in rows])
    y = np.array([r["rating"] for r in rows], dtype=float)
    return X, y


def test_features_have_one_value_per_name():
    planner = load_planner()
    request = {"interests": ["history"], "hours": 8, "depart": "09:00", "objective": "minutes"}
    plan = planner.plan_trip("Attock City", ["Attock Fort", "Kund Park"], "09:00", 8, ["history"])
    f = plan_features(plan, request)
    assert list(f) == FEATURES and len(to_vector(f)) == len(FEATURES)
    assert 0 <= f["visited_ratio"] <= 1 and f["n_requested"] == 2


def test_simulated_ratings_are_1_to_5_and_not_all_equal(small_data):
    _, y = small_data
    assert set(np.unique(y)) <= {1.0, 2.0, 3.0, 4.0, 5.0}
    assert len(np.unique(y)) >= 3


def test_split_sizes_add_up_and_do_not_overlap():
    X = np.arange(1000, dtype=float).reshape(-1, 1)          # each row has a unique value
    y = np.arange(1000, dtype=float)
    Xtr, Xva, Xte, *_ = split_data(X, y)
    assert len(Xtr) + len(Xva) + len(Xte) == 1000
    train, val, test = set(Xtr.ravel()), set(Xva.ravel()), set(Xte.ravel())
    assert not (train & val) and not (train & test) and not (val & test)


def test_scaler_is_fitted_on_training_data_only(small_data):
    """No leakage: the scaler's mean must equal the TRAIN mean, not the overall mean."""
    X, y = small_data
    Xtr, *_ = split_data(X, y)
    pipeline = candidate_models()["Linear Regression"][0][1].fit(Xtr, split_data(X, y)[3])
    assert np.allclose(pipeline.named_steps["scale"].mean_, Xtr.mean(axis=0))
    assert not np.allclose(pipeline.named_steps["scale"].mean_, X.mean(axis=0))


def test_models_beat_the_baseline_on_validation(small_data):
    X, y = small_data
    results, sizes, _ = run(X, y)
    baseline = next(r for r in results if r["baseline"])
    for r in results:
        if not r["baseline"]:
            assert r["val"]["rmse"] < baseline["val"]["rmse"], r["name"]
    assert sizes["train"] > sizes["val"] and sizes["train"] > sizes["test"]


def test_predict_returns_none_without_a_model(monkeypatch):
    monkeypatch.setattr(predict_module, "MODEL_PATH", "does_not_exist.joblib")
    monkeypatch.setattr(predict_module, "_tried", False)
    monkeypatch.setattr(predict_module, "_bundle", None)
    plan = load_planner().plan_trip("Attock City", ["Attock Fort"], "09:00", 8, [])
    assert predict_module.predict_rating(plan, {"hours": 8, "depart": "09:00"}) is None


def test_predict_gives_a_rating_between_1_and_5(monkeypatch, small_data):
    X, y = small_data
    results, _, _ = run(X, y)
    winner = min((r for r in results if not r["baseline"]), key=lambda r: r["val"]["rmse"])
    monkeypatch.setattr(predict_module, "_tried", True)
    monkeypatch.setattr(predict_module, "_bundle", {"model": winner["model"], "name": winner["name"]})
    plan = load_planner().plan_trip("Attock City", ["Attock Fort", "Kund Park"], "09:00", 8, ["history"])
    out = predict_module.predict_rating(plan, {"interests": ["history"], "hours": 8, "depart": "09:00"})
    assert 1 <= out["value"] <= 5 and out["model"] == winner["name"]


def test_plan_api_includes_predicted_rating_key(client):
    r = client.post("/api/plan", json={"start": "Attock City", "depart": "09:00", "hours": 9,
                                       "interests": ["history"], "places": ["Attock Fort"]})
    assert "predicted_rating" in r.json["plan"]