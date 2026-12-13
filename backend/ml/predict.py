# predict.py - loads the trained model (if there is one) and rates a plan.
# The app keeps working without a model: predict_rating() then returns None.

import os

import joblib
import numpy as np

from ml.features import plan_features, to_vector

MODEL_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "models", "rating_model.joblib")
_bundle = None
_tried = False


def load_model(force=False):
    global _bundle, _tried
    if _tried and not force:
        return _bundle
    _tried = True
    try:
        _bundle = joblib.load(MODEL_PATH)
    except Exception:          # no file yet, or saved with an incompatible library version
        _bundle = None
    return _bundle


def predict_rating(plan, request):
    """Returns {"value": 4.2, "model": "Decision Tree"} or None when no model is available."""
    bundle = load_model()
    if bundle is None:
        return None
    try:
        vector = np.array([to_vector(plan_features(plan, request))])
        value = float(np.clip(bundle["model"].predict(vector)[0], 1, 5))
    except Exception:
        return None
    return {"value": round(value, 1), "model": bundle["name"], "data": bundle.get("data", "simulated")}