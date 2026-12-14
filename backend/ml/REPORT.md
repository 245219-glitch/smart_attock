# Place-preference model - evaluation report

> **Data notice:** this model is trained on **synthetic (simulated) data**. 6000 of 6000 rows are synthetic and 0 come from real user ratings. The numbers below show that the pipeline works; they say nothing about real visitors.

## Set-up

- Task: binary classification, `liked = rating >= 4` (positive rate 32%)
- Algorithm: **Logistic Regression** (scikit-learn) in a Pipeline with StandardScaler
- Split: stratified 80/20, random_state=42 -> 4800 train / 1200 test rows
- Preprocessing fitted on the training set only (inside the Pipeline)
- C and class weighting chosen by 5-fold CV (F1) on the training set: C = 1.0, class_weight = balanced (CV F1 = 0.6639)
- Features (19): match_history, match_nature, match_photography, match_religious, match_family, match_adventure, match_food, tag_history, tag_nature, tag_photography, tag_religious, tag_family, tag_adventure, tag_food, match_count, match_ratio, no_interests, visit_minutes, drive_minutes

## Test-set results

| Model | Accuracy | Precision | Recall | F1 | ROC AUC |
|---|---|---|---|---|---|
| **Logistic Regression** | 0.74 | 0.5774 | 0.715 | 0.6389 | 0.8066 |
| Baseline: any interest matches | 0.6825 | 0.5043 | 0.7617 | 0.6068 | - |
| Baseline: majority class | 0.6783 | 0.0 | 0.0 | 0.0 | - |

Training-set accuracy 0.755 vs test 0.74 (a small gap means little over-fitting).

## Confusion matrix (test set)

| | Predicted: not liked | Predicted: liked |
|---|---|---|
| **Actual: not liked** | 612 (TN) | 202 (FP) |
| **Actual: liked** | 110 (FN) | 276 (TP) |

## Largest coefficients (standardised features)

| Feature | Weight |
|---|---|
| match_count | +0.724 |
| drive_minutes | -0.679 |
| match_history | +0.402 |
| match_adventure | +0.291 |
| match_food | +0.290 |
| match_nature | +0.290 |
| match_religious | +0.282 |
| tag_nature | +0.240 |
| match_family | +0.182 |
| no_interests | +0.176 |

## How the synthetic data was made

1500 simulated visitors, each with 0-3 random interests and a random starting point, rate 4 random places. A hidden score adds a weight for each matching interest, a small appeal per place tag, a penalty for long drives (true shortest drive time from the road graph) and for very long or short visits, plus Gaussian noise for personal taste. The score is turned into a 1-5 rating. The generator and its weights are in `ml/train_model.py`.

## How it is used

Choosing **Learned model** in the planner scores each stop as 5 x P(liked). The rules scorer (1 + 2 per matching interest) stays the default. With class_weight=balanced the probabilities are shifted towards 'liked', so they are used only to rank places, not as calibrated chances. Retrain with real ratings: `python ml/train_model.py --db smart_tourism.db`.
