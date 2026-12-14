"""scoring.py - how much a place is "worth" to the visitor.

Two scorers are available and the planner can use either:

  "rules" - baseline: 1 point per place + 2 per interest it matches.
  "model" - a Logistic Regression model (ml/train_model.py) that predicts the
            probability the visitor will like the place (rating >= 4).
            Score = 5 x probability. The model is TRAINED ON SYNTHETIC DATA
            (see ml/REPORT.md) because no real ratings exist yet.

The model is stored as plain numbers in backend/ml/model.json (scaler mean/scale,
coefficients, intercept), so the web server needs no scikit-learn at run time.
"""
import json
import math
import os

BACKEND = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
MODEL_PATH = os.environ.get("MODEL_PATH", os.path.join(BACKEND, "ml", "model.json"))

SCORERS = ["rules", "model"]


def score_rules(place, interests, context=None):
    """Rule-based baseline: 1 point per place + 2 for every matching interest."""
    matches = [t for t in place["tags"] if t in interests]
    return 1 + 2 * len(matches)


def feature_vector(vocab, place, interests, drive_minutes):
    """Feature order must match ml/train_model.py -> FEATURES."""
    tags = set(place["tags"])
    wanted = set(interests)
    row = {}
    for i in vocab:
        row[f"match_{i}"] = 1.0 if (i in tags and i in wanted) else 0.0
    for i in vocab:
        row[f"tag_{i}"] = 1.0 if i in tags else 0.0
    matches = len(tags & wanted)
    row["match_count"] = float(matches)
    row["match_ratio"] = matches / len(wanted) if wanted else 0.0
    row["no_interests"] = 0.0 if wanted else 1.0
    row["visit_minutes"] = float(place["visit_minutes"])
    row["drive_minutes"] = float(drive_minutes)
    return row


class ModelScorer:
    """Inference for the exported logistic-regression pipeline."""

    def __init__(self, path=MODEL_PATH):
        with open(path, encoding="utf-8") as f:
            m = json.load(f)
        self.meta = m
        self.features = m["features"]
        self.vocab = m["interest_vocab"]
        self.mean = m["scaler_mean"]
        self.scale = m["scaler_scale"]
        self.coef = m["coef"]
        self.intercept = m["intercept"]

    def probability(self, place, interests, drive_minutes=0.0):
        row = feature_vector(self.vocab, place, interests, drive_minutes)
        z = self.intercept
        for name, mu, sd, w in zip(self.features, self.mean, self.scale, self.coef):
            z += w * ((row[name] - mu) / (sd if sd else 1.0))
        return 1.0 / (1.0 + math.exp(-z))

    def __call__(self, place, interests, context=None):
        drive = (context or {}).get("drive_minutes", 0.0)
        return 5.0 * self.probability(place, interests, drive)


_model = None


def load_model():
    """Returns the ModelScorer, or None if ml/model.json has not been trained yet."""
    global _model
    if _model is None and os.path.isfile(MODEL_PATH):
        _model = ModelScorer(MODEL_PATH)
    return _model


def get_scorer(name):
    """Returns (score_function, upper_bound_per_place_or_None)."""
    if name == "rules":
        return score_rules, None
    if name == "model":
        model = load_model()
        if model is None:
            raise ValueError("The ML model has not been trained yet. Run: python ml/train_model.py")
        return model, 5.0
    raise ValueError(f"Unknown scorer: {name}. Use 'rules' or 'model'.")


def model_info():
    model = load_model()
    if model is None:
        return {"available": False}
    m = model.meta
    return {"available": True, "algorithm": m["algorithm"], "target": m["target"],
            "synthetic_data": m["synthetic_data"], "rows": m["rows"], "test_metrics": m["test_metrics"],
            "baselines": m.get("baselines", {}), "trained_at": m.get("trained_at")}
