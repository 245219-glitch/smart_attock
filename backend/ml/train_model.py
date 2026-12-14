"""train_model.py - trains the place-preference model used by the "model" scorer.

Task      : binary classification - will this visitor like this place (rating >= 4)?
Algorithm : Logistic Regression (scikit-learn), with StandardScaler in a Pipeline.
Data      : SYNTHETIC. The app's feedback table is empty, so visitor ratings are
            simulated (see generate_synthetic below). Every row carries
            source="synthetic" and the report says so. If real ratings exist in the
            database they are added with source="real" (--db).

Method (no leakage):
  1. stratified 80/20 train/test split
  2. preprocessing (StandardScaler) is fitted inside the Pipeline on the training
     set only; C is chosen by 5-fold cross-validation on the training set only
  3. the test set is used once, for the final metrics
Reported: accuracy, precision, recall, F1, ROC AUC and the confusion matrix, next
to two baselines (majority class and a "likes it if any interest matches" rule).

Outputs (in backend/ml/):
  data/ratings_dataset.csv  the full labelled dataset (with the source column)
  model.json                scaler + coefficients for pure-Python inference
  REPORT.md                 metrics and confusion matrix

Run from the backend folder:  python ml/train_model.py [--db smart_tourism.db]
"""
import argparse
import csv
import json
import math
import os
import random
import sqlite3
import sys
from datetime import datetime, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
BACKEND = os.path.dirname(HERE)
sys.path.insert(0, BACKEND)

from smart_tourism.ai.analysis import true_costs_from  # noqa: E402
from smart_tourism.ai.graph import RoadGraph  # noqa: E402
from smart_tourism.ai.scoring import feature_vector  # noqa: E402  (same features at training and serving)

SEED = 42
N_VISITORS = 1500
PLACES_PER_VISITOR = 4


def load_graph():
    with open(os.path.join(BACKEND, "data", "places.json"), encoding="utf-8") as f:
        data = json.load(f)
    return data, RoadGraph(data["nodes"], data["roads"])


def feature_names(vocab):
    return ([f"match_{i}" for i in vocab] + [f"tag_{i}" for i in vocab] +
            ["match_count", "match_ratio", "no_interests", "visit_minutes", "drive_minutes"])


# ------------------------------------------------------------------ synthetic data
# The hidden "true" preference used to simulate visitors. The model never sees
# these numbers; it has to learn them back from the labelled rows.
INTEREST_STRENGTH = {"history": 1.2, "nature": 1.3, "photography": 0.7, "religious": 1.5,
                     "family": 1.1, "adventure": 1.4, "food": 1.6}
TAG_APPEAL = {"photography": 0.25, "nature": 0.15, "food": 0.2, "history": 0.05,
              "family": 0.1, "religious": 0.0, "adventure": -0.1}


def generate_synthetic(data, graph, rng):
    vocab = data["interests"]
    starts = [n for n, v in data["nodes"].items() if v["kind"] == "start"]
    places = data["places"]
    open_graph_costs = {s: true_costs_from(graph, s, "minutes", frozenset()) for s in starts}
    rows = []
    for visitor in range(N_VISITORS):
        k = rng.choices([0, 1, 2, 3], weights=[1, 4, 4, 2])[0]
        interests = rng.sample(vocab, k)
        start = rng.choice(starts)
        for name in rng.sample(sorted(places), PLACES_PER_VISITOR):
            p = places[name]
            drive = open_graph_costs[start].get(name, 240.0)
            matches = [t for t in p["tags"] if t in interests]
            latent = (-0.4
                      + sum(INTEREST_STRENGTH[t] for t in matches)
                      + sum(TAG_APPEAL.get(t, 0) for t in p["tags"])
                      - 0.008 * drive
                      - 0.004 * abs(p["visit_minutes"] - 60)
                      + (0.4 if not interests else 0.0)
                      + rng.gauss(0, 0.9))                       # personal taste / noise
            rating = int(min(5, max(1, round(3 + 1.1 * latent))))
            row = feature_vector(vocab, p, interests, drive)
            row.update({"source": "synthetic", "visitor": visitor, "start": start, "place": name,
                        "interests": "|".join(interests), "rating": rating, "liked": int(rating >= 4)})
            rows.append(row)
    return rows


def load_real_feedback(db_path, data, graph):
    """Each rated plan gives one row per stop; label = trip rating >= 4."""
    if not db_path or not os.path.isfile(db_path):
        return []
    vocab = data["interests"]
    con = sqlite3.connect(db_path)
    try:
        fb = con.execute("SELECT id, rating, request_json FROM feedback").fetchall()
    except sqlite3.Error:
        return []
    finally:
        con.close()
    rows = []
    for fid, rating, req_json in fb:
        req = json.loads(req_json or "{}")
        start, stops = req.get("start"), req.get("stops") or []
        if start not in graph.adj:
            continue
        costs = true_costs_from(graph, start, "minutes", frozenset())
        interests = [i for i in req.get("interests", []) if i in vocab]
        for name in stops:
            if name not in data["places"]:
                continue
            row = feature_vector(vocab, data["places"][name], interests, costs.get(name, 240.0))
            row.update({"source": "real", "visitor": f"fb{fid}", "start": start, "place": name,
                        "interests": "|".join(interests), "rating": rating, "liked": int(rating >= 4)})
            rows.append(row)
    return rows


# ------------------------------------------------------------------ training
def metrics(y_true, y_pred, y_prob=None):
    from sklearn.metrics import (accuracy_score, confusion_matrix, f1_score, precision_score,
                                 recall_score, roc_auc_score)
    out = {"accuracy": accuracy_score(y_true, y_pred),
           "precision": precision_score(y_true, y_pred, zero_division=0),
           "recall": recall_score(y_true, y_pred, zero_division=0),
           "f1": f1_score(y_true, y_pred, zero_division=0),
           "confusion_matrix": confusion_matrix(y_true, y_pred, labels=[0, 1]).tolist()}
    if y_prob is not None:
        out["roc_auc"] = roc_auc_score(y_true, y_prob)
    return {k: (round(v, 4) if isinstance(v, float) else v) for k, v in out.items()}


def train(rows, features):
    import numpy as np
    from sklearn.linear_model import LogisticRegression
    from sklearn.model_selection import GridSearchCV, StratifiedKFold, train_test_split
    from sklearn.pipeline import Pipeline
    from sklearn.preprocessing import StandardScaler

    X = np.array([[r[f] for f in features] for r in rows], dtype=float)
    y = np.array([r["liked"] for r in rows], dtype=int)
    X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.2, stratify=y, random_state=SEED)

    pipe = Pipeline([("scale", StandardScaler()),            # fitted on training folds only
                     ("clf", LogisticRegression(max_iter=2000))])
    grid = GridSearchCV(pipe, {"clf__C": [0.01, 0.1, 1.0, 10.0], "clf__class_weight": [None, "balanced"]}, scoring="f1",
                        cv=StratifiedKFold(5, shuffle=True, random_state=SEED))
    grid.fit(X_tr, y_tr)
    best = grid.best_estimator_

    prob = best.predict_proba(X_te)[:, 1]
    pred = (prob >= 0.5).astype(int)
    test = metrics(y_te, pred, prob)
    train_m = metrics(y_tr, best.predict(X_tr))

    majority = int(round(y_tr.mean()))                        # baseline 1
    base_major = metrics(y_te, np.full_like(y_te, majority))
    mi = features.index("match_count")                        # baseline 2
    base_rule = metrics(y_te, (X_te[:, mi] >= 1).astype(int))

    scaler, clf = best.named_steps["scale"], best.named_steps["clf"]
    return {
        "best_C": grid.best_params_["clf__C"],
        "class_weight": grid.best_params_["clf__class_weight"] or "none", "cv_f1": round(grid.best_score_, 4),
        "train_metrics": train_m, "test_metrics": test,
        "baselines": {"majority_class": base_major, "any_interest_match_rule": base_rule},
        "n_train": int(len(y_tr)), "n_test": int(len(y_te)),
        "positive_rate": round(float(y.mean()), 4),
        "scaler_mean": scaler.mean_.tolist(), "scaler_scale": scaler.scale_.tolist(),
        "coef": clf.coef_[0].tolist(), "intercept": float(clf.intercept_[0]),
    }


def write_report(path, model, rows):
    t, cm = model["test_metrics"], model["test_metrics"]["confusion_matrix"]
    n_syn = sum(r["source"] == "synthetic" for r in rows)
    n_real = len(rows) - n_syn
    coef = sorted(zip(model["features"], model["coef"]), key=lambda x: -abs(x[1]))
    b = model["baselines"]
    lines = [
        "# Place-preference model - evaluation report", "",
        "> **Data notice:** this model is trained on **synthetic (simulated) data**. "
        f"{n_syn} of {len(rows)} rows are synthetic and {n_real} come from real user ratings. "
        "The numbers below show that the pipeline works; they say nothing about real visitors.", "",
        "## Set-up", "",
        f"- Task: binary classification, `liked = rating >= 4` (positive rate {model['positive_rate']:.0%})",
        "- Algorithm: **Logistic Regression** (scikit-learn) in a Pipeline with StandardScaler",
        f"- Split: stratified 80/20, random_state={SEED} -> {model['n_train']} train / {model['n_test']} test rows",
        "- Preprocessing fitted on the training set only (inside the Pipeline)",
        f"- C and class weighting chosen by 5-fold CV (F1) on the training set: C = {model['best_C']}, "
        f"class_weight = {model['class_weight']} "
        f"(CV F1 = {model['cv_f1']})",
        f"- Features ({len(model['features'])}): {', '.join(model['features'])}", "",
        "## Test-set results", "",
        "| Model | Accuracy | Precision | Recall | F1 | ROC AUC |", "|---|---|---|---|---|---|",
        f"| **Logistic Regression** | {t['accuracy']} | {t['precision']} | {t['recall']} | {t['f1']} | {t['roc_auc']} |",
        f"| Baseline: any interest matches | {b['any_interest_match_rule']['accuracy']} | "
        f"{b['any_interest_match_rule']['precision']} | {b['any_interest_match_rule']['recall']} | "
        f"{b['any_interest_match_rule']['f1']} | - |",
        f"| Baseline: majority class | {b['majority_class']['accuracy']} | {b['majority_class']['precision']} | "
        f"{b['majority_class']['recall']} | {b['majority_class']['f1']} | - |", "",
        f"Training-set accuracy {model['train_metrics']['accuracy']} vs test {t['accuracy']} "
        "(a small gap means little over-fitting).", "",
        "## Confusion matrix (test set)", "",
        "| | Predicted: not liked | Predicted: liked |", "|---|---|---|",
        f"| **Actual: not liked** | {cm[0][0]} (TN) | {cm[0][1]} (FP) |",
        f"| **Actual: liked** | {cm[1][0]} (FN) | {cm[1][1]} (TP) |", "",
        "## Largest coefficients (standardised features)", "",
        "| Feature | Weight |", "|---|---|"] + [f"| {f} | {w:+.3f} |" for f, w in coef[:10]] + [
        "", "## How the synthetic data was made", "",
        f"{N_VISITORS} simulated visitors, each with 0-3 random interests and a random starting point, "
        f"rate {PLACES_PER_VISITOR} random places. A hidden score adds a weight for each matching interest, "
        "a small appeal per place tag, a penalty for long drives (true shortest drive time from the road "
        "graph) and for very long or short visits, plus Gaussian noise for personal taste. The score is "
        "turned into a 1-5 rating. The generator and its weights are in `ml/train_model.py`.", "",
        "## How it is used", "",
        "Choosing **Learned model** in the planner scores each stop as 5 x P(liked). The rules scorer "
        "(1 + 2 per matching interest) stays the default. With class_weight=balanced the probabilities are "
        "shifted towards 'liked', so they are used only to rank places, not as calibrated chances. Retrain with real ratings: "
        "`python ml/train_model.py --db smart_tourism.db`.", ""]
    with open(path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--db", default=os.path.join(BACKEND, "smart_tourism.db"),
                    help="SQLite database with real feedback to add (optional)")
    args = ap.parse_args()

    rng = random.Random(SEED)
    data, graph = load_graph()
    vocab = data["interests"]
    features = feature_names(vocab)
    rows = generate_synthetic(data, graph, rng) + load_real_feedback(args.db, data, graph)

    os.makedirs(os.path.join(HERE, "data"), exist_ok=True)
    cols = ["source", "visitor", "start", "place", "interests"] + features + ["rating", "liked"]
    with open(os.path.join(HERE, "data", "ratings_dataset.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=cols)
        w.writeheader()
        for r in rows:
            w.writerow({c: r[c] for c in cols})

    result = train(rows, features)
    model = {"algorithm": "LogisticRegression", "target": "liked = rating >= 4",
             "synthetic_data": any(r["source"] == "synthetic" for r in rows),
             "rows": {"synthetic": sum(r["source"] == "synthetic" for r in rows),
                      "real": sum(r["source"] == "real" for r in rows)},
             "interest_vocab": vocab, "features": features,
             "trained_at": datetime.now(timezone.utc).strftime("%Y-%m-%d"), **result}
    for v in model["scaler_scale"]:
        assert math.isfinite(v)
    with open(os.path.join(HERE, "model.json"), "w", encoding="utf-8") as f:
        json.dump(model, f, indent=1)
    write_report(os.path.join(HERE, "REPORT.md"), model, rows)
    t = model["test_metrics"]
    print(f"Rows: {model['rows']}  best C={model['best_C']}")
    print(f"Test  accuracy={t['accuracy']} precision={t['precision']} recall={t['recall']} "
          f"f1={t['f1']} auc={t['roc_auc']}")
    print("Confusion matrix [[TN, FP], [FN, TP]]:", t["confusion_matrix"])
    print("Wrote ml/model.json, ml/REPORT.md and ml/data/ratings_dataset.csv")


if __name__ == "__main__":
    main()
