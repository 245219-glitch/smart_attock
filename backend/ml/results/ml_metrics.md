# ML results: plan rating model

**Data:** SIMULATED visitor ratings (1-5 stars) on plans produced by the real planner. The model learns the simulation rule in `ml/simulate_data.py`, not real tourist taste.

- Rows: 3000 (train 2100, validation 450, test 450)
- Hyper-parameters chosen on the validation set; test set used once for the numbers below.
- The scaler is fitted on training data only (inside each pipeline), so there is no leakage.

| Model | Chosen setting | Val MAE | Val RMSE | Test MAE | Test RMSE | Test R² | Within 1 star |
|---|---|---|---|---|---|---|---|
| Baseline (predict the mean) | - | 0.878 | 1.062 | 0.846 | 1.034 | -0.002 | 65.6% |
| Linear Regression | - | 0.442 | 0.563 | 0.460 | 0.578 | 0.687 | 91.6% |
| KNN | k=25 | 0.466 | 0.595 | 0.476 | 0.606 | 0.656 | 90.4% |
| Decision Tree | max_depth=5 | 0.425 | 0.591 | 0.461 | 0.613 | 0.647 | 87.3% |
| ANN (MLP) | hidden=(32, 16) | 0.439 | 0.553 | 0.463 | 0.574 | 0.692 | 93.6% |

**Selected model (lowest validation RMSE): ANN (MLP) (hidden=(32, 16))**


MAE and RMSE are in stars (1-5). Lower is better; the baseline shows the error of always guessing the average.
