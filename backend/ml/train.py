# train.py - trains and compares the permitted ML models, saves the best one.
#
# Models (all from the permitted list): Linear Regression, KNN, Decision Tree,
# Artificial Neural Network (MLP). A "predict the mean" baseline is added only
# as a yardstick, not as a candidate.
#
# Split: 70% train / 15% validation / 15% test.
#   * hyper-parameters are chosen on the VALIDATION set,
#   * the TEST set is used once, at the end, to report honest numbers,
#   * the scaler lives inside each Pipeline and is fitted on training data only,
#     so nothing from validation/test leaks into preprocessing.
#
# Run:  python -m ml.train

import csv
import json
import os
import warnings

import joblib
import numpy as np
from sklearn.dummy import DummyRegressor
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.neighbors import KNeighborsRegressor
from sklearn.neural_network import MLPRegressor
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LinearRegression
from sklearn.tree import DecisionTreeRegressor

from ml.features import FEATURES
from ml.simulate_data import DATA_PATH

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODEL_PATH = os.path.join(BASE, "ml", "models", "rating_model.joblib")
RESULTS_DIR = os.path.join(BASE, "ml", "results")
SEED = 2026


def load_dataset(path=DATA_PATH):
    with open(path, encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    X = np.array([[float(r[name]) for name in FEATURES] for r in rows])
    y = np.array([float(r["rating"]) for r in rows])
    return X, y


def split_data(X, y, seed=SEED):
    """70 / 15 / 15 train / validation / test."""
    X_train, X_rest, y_train, y_rest = train_test_split(X, y, test_size=0.30, random_state=seed)
    X_val, X_test, y_val, y_test = train_test_split(X_rest, y_rest, test_size=0.50, random_state=seed)
    return X_train, X_val, X_test, y_train, y_val, y_test


def candidate_models():
    """name -> list of (parameter text, unfitted pipeline)."""
    def pipe(model):
        return Pipeline([("scale", StandardScaler()), ("model", model)])

    return {
        "Linear Regression": [("-", pipe(LinearRegression()))],
        "KNN": [(f"k={k}", pipe(KNeighborsRegressor(n_neighbors=k, weights="distance")))
                for k in (3, 5, 9, 15, 25)],
        "Decision Tree": [(f"max_depth={d}", pipe(DecisionTreeRegressor(max_depth=d, min_samples_leaf=5, random_state=SEED)))
                          for d in (3, 5, 8, 12, None)],
        "ANN (MLP)": [(f"hidden={h}", pipe(MLPRegressor(hidden_layer_sizes=h, max_iter=2000, early_stopping=True,
                                                         random_state=SEED)))
                      for h in ((16,), (32, 16))],
    }


def metrics(model, X, y):
    pred = np.clip(model.predict(X), 1, 5)
    return {
        "mae": float(mean_absolute_error(y, pred)),
        "rmse": float(np.sqrt(mean_squared_error(y, pred))),
        "r2": float(r2_score(y, pred)),
        "within1": float(np.mean(np.abs(pred - y) <= 1) * 100),   # % of predictions within one star
    }


def run(X, y):
    X_train, X_val, X_test, y_train, y_val, y_test = split_data(X, y)
    results = []

    baseline = DummyRegressor(strategy="mean").fit(X_train, y_train)
    results.append({"name": "Baseline (predict the mean)", "params": "-", "model": baseline,
                    "val": metrics(baseline, X_val, y_val), "test": metrics(baseline, X_test, y_test),
                    "baseline": True})

    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        for name, options in candidate_models().items():
            best = None
            for params, pipeline in options:
                pipeline.fit(X_train, y_train)               # fit on TRAIN only
                val = metrics(pipeline, X_val, y_val)        # choose on VALIDATION
                if best is None or val["rmse"] < best["val"]["rmse"]:
                    best = {"name": name, "params": params, "model": pipeline, "val": val}
            best["test"] = metrics(best["model"], X_test, y_test)   # TEST used once
            best["baseline"] = False
            results.append(best)

    sizes = {"train": len(y_train), "val": len(y_val), "test": len(y_test)}
    return results, sizes, (X_test, y_test)


def importances(result):
    """What the winning model pays attention to (for the report)."""
    model = result["model"].named_steps["model"]
    if hasattr(model, "feature_importances_"):
        values, label = model.feature_importances_, "importance"
    elif hasattr(model, "coef_"):
        values, label = np.abs(model.coef_), "|coefficient| (standardised)"
    else:
        return None, []
    order = np.argsort(values)[::-1][:8]
    return label, [(FEATURES[i], float(values[i])) for i in order]


def write_report(results, sizes, y, winner, path):
    lines = ["# ML results: plan rating model\n"]
    lines.append("**Data:** SIMULATED visitor ratings (1-5 stars) on plans produced by the real planner. "
                 "The model learns the simulation rule in `ml/simulate_data.py`, not real tourist taste.\n")
    lines.append(f"- Rows: {sizes['train'] + sizes['val'] + sizes['test']} "
                 f"(train {sizes['train']}, validation {sizes['val']}, test {sizes['test']})")
    lines.append("- Hyper-parameters chosen on the validation set; test set used once for the numbers below.")
    lines.append("- The scaler is fitted on training data only (inside each pipeline), so there is no leakage.\n")
    lines.append("| Model | Chosen setting | Val MAE | Val RMSE | Test MAE | Test RMSE | Test R² | Within 1 star |")
    lines.append("|---|---|---|---|---|---|---|---|")
    for r in results:
        lines.append(f"| {r['name']} | {r['params']} | {r['val']['mae']:.3f} | {r['val']['rmse']:.3f} | "
                     f"{r['test']['mae']:.3f} | {r['test']['rmse']:.3f} | {r['test']['r2']:.3f} | {r['test']['within1']:.1f}% |")
    lines.append(f"\n**Selected model (lowest validation RMSE): {winner['name']} ({winner['params']})**\n")
    label, top = importances(winner)
    if top:
        lines.append(f"Most influential features ({label}):\n")
        for name, value in top:
            lines.append(f"- {name}: {value:.3f}")
    lines.append("\nMAE and RMSE are in stars (1-5). Lower is better; the baseline shows the error of always guessing the average.")
    with open(path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")


def write_charts(results, winner, X_test, y_test):
    try:
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
    except ImportError:
        return []
    out = []
    names = [r["name"].replace(" (predict the mean)", "") for r in results]
    fig, ax = plt.subplots(figsize=(7.5, 4))
    ax.bar(names, [r["test"]["rmse"] for r in results], color=["#9AA7AD"] + ["#26449B"] * (len(results) - 1))
    ax.set_ylabel("Test RMSE (stars, lower is better)")
    ax.set_title("Model comparison on unseen test data")
    plt.xticks(rotation=15)
    fig.tight_layout()
    p = os.path.join(RESULTS_DIR, "model_comparison.png"); fig.savefig(p, dpi=160); plt.close(fig); out.append(p)

    pred = np.clip(winner["model"].predict(X_test), 1, 5)
    jitter = np.random.default_rng(SEED).uniform(-0.15, 0.15, len(y_test))
    fig, ax = plt.subplots(figsize=(5.5, 5))
    ax.scatter(y_test + jitter, pred, s=10, alpha=0.45, color="#26449B")
    ax.plot([1, 5], [1, 5], color="#F0A21A", lw=2)
    ax.set_xlabel("Actual rating (simulated)"); ax.set_ylabel("Predicted rating")
    ax.set_title(f"{winner['name']}: predicted vs actual (test set)")
    fig.tight_layout()
    p = os.path.join(RESULTS_DIR, "predicted_vs_actual.png"); fig.savefig(p, dpi=160); plt.close(fig); out.append(p)
    return out


def main():
    X, y = load_dataset()
    results, sizes, (X_test, y_test) = run(X, y)
    candidates = [r for r in results if not r["baseline"]]
    winner = min(candidates, key=lambda r: r["val"]["rmse"])

    os.makedirs(os.path.dirname(MODEL_PATH), exist_ok=True)
    os.makedirs(RESULTS_DIR, exist_ok=True)
    import sklearn
    joblib.dump({"model": winner["model"], "name": winner["name"], "params": winner["params"],
                 "features": FEATURES, "rows": int(sum(sizes.values())), "data": "simulated",
                 "sklearn": sklearn.__version__, "test": winner["test"]}, MODEL_PATH)

    report = os.path.join(RESULTS_DIR, "ml_metrics.md")
    write_report(results, sizes, y, winner, report)
    with open(os.path.join(RESULTS_DIR, "ml_metrics.json"), "w", encoding="utf-8") as f:   # read by the website
        json.dump({"sizes": sizes, "winner": winner["name"], "data": "simulated",
                   "models": [{"name": r["name"], "params": r["params"], "baseline": r["baseline"],
                               "val": r["val"], "test": r["test"]} for r in results]}, f, indent=1)
    charts = write_charts(results, winner, X_test, y_test)

    print(open(report, encoding="utf-8").read())
    print("Saved model :", MODEL_PATH)
    print("Saved report:", report)
    for c in charts:
        print("Saved chart :", c)


if __name__ == "__main__":
    main()
