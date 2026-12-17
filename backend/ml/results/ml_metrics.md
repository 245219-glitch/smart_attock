# ML results: plan rating model

**Data:** SIMULATED visitor ratings (1-5 stars) on plans produced by the real planner. The model learns the simulation rule in `ml/simulate_data.py`, not real tourist taste.

- Rows: 3000 (train 2100, validation 450, test 450)
- Hyper-parameters chosen on the validation set; test set used once for the numbers below.
- The scaler is fitted on training data only (inside each pipeline), so there is no leakage.

| Model | Chosen setting | Val MAE | Val RMSE | Test MAE | Test RMSE | Test R² | Within 1 star |
|---|---|---|---|---|---|---|---|
| Baseline (predict the mean) | - | 0.858 | 1.096 | 0.914 | 1.160 | -0.000 | 58.7% |
| Linear Regression | - | 0.454 | 0.574 | 0.490 | 0.610 | 0.723 | 90.0% |
| KNN | k=25 | 0.476 | 0.612 | 0.472 | 0.612 | 0.722 | 87.8% |
| Decision Tree | max_depth=5 | 0.485 | 0.625 | 0.469 | 0.620 | 0.714 | 87.8% |
| ANN (MLP) | hidden=(32, 16) | 0.468 | 0.586 | 0.458 | 0.577 | 0.753 | 90.7% |

**Selected model (lowest validation RMSE): Linear Regression (-)**

Most influential features (|coefficient| (standardised)):

- match_ratio: 0.732
- visited_ratio: 0.522
- travel_minutes: 0.426
- total_minutes: 0.306
- hours_available: 0.288
- wait_minutes: 0.280
- time_used_ratio: 0.254
- n_interests: 0.143

MAE and RMSE are in stars (1-5). Lower is better; the baseline shows the error of always guessing the average.
