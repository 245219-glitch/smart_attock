# ML results: plan rating model

**Data:** SIMULATED visitor ratings (1-5 stars) on plans produced by the real planner. The model learns the simulation rule in `ml/simulate_data.py`, not real tourist taste.

- Rows: 3000 (train 2100, validation 450, test 450)
- Hyper-parameters chosen on the validation set; test set used once for the numbers below.
- The scaler is fitted on training data only (inside each pipeline), so there is no leakage.

| Model | Chosen setting | Val MAE | Val RMSE | Test MAE | Test RMSE | Test R² | Within 1 star |
|---|---|---|---|---|---|---|---|
| Baseline (predict the mean) | - | 0.826 | 1.023 | 0.806 | 0.990 | -0.005 | 66.7% |
| Linear Regression | - | 0.448 | 0.561 | 0.425 | 0.540 | 0.701 | 93.1% |
| KNN | k=15 | 0.443 | 0.553 | 0.440 | 0.574 | 0.662 | 90.4% |
| Decision Tree | max_depth=8 | 0.437 | 0.549 | 0.435 | 0.573 | 0.663 | 91.6% |
| ANN (MLP) | hidden=(32, 16) | 0.438 | 0.553 | 0.455 | 0.572 | 0.665 | 91.6% |

**Selected model (lowest validation RMSE): Decision Tree (max_depth=8)**

Most influential features (importance):

- match_ratio: 0.614
- time_used_ratio: 0.165
- wait_minutes: 0.084
- visited_ratio: 0.074
- avg_matches: 0.015
- travel_minutes: 0.012
- total_km: 0.011
- total_minutes: 0.006

MAE and RMSE are in stars (1-5). Lower is better; the baseline shows the error of always guessing the average.
