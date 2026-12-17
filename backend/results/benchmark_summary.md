# Benchmark summary

- Cases (start, goal, objective, road setting): **4200**; searches run: **21000** (5 algorithms each)
- Cases with **no path** (all five algorithms agreed): **196**
- Invalid paths returned: **0**
- Run time is the median of repeated runs in milliseconds, on the machine that ran this script.
- Problems found: **0**

## All roads open, Fastest (cost = minutes)

| Algorithm | Reachable cases | Optimal | Avg extra cost vs optimal | Avg nodes expanded | Avg time (ms) |
|---|---|---|---|---|---|
| BFS | 100 of 100 | 34.0% | 15.9% | 24.8 | 0.047 |
| DFS | 100 of 100 | 8.0% | 492.9% | 23.3 | 0.042 |
| UCS | 100 of 100 | 100.0% | 0.0% | 23.5 | 0.409 |
| GBFS | 100 of 100 | 40.0% | 11.3% | 5.0 | 0.015 |
| A* | 100 of 100 | 100.0% | 0.0% | 19.7 | 0.385 |

## All roads open, Shortest (cost = km)

| Algorithm | Reachable cases | Optimal | Avg extra cost vs optimal | Avg nodes expanded | Avg time (ms) |
|---|---|---|---|---|---|
| BFS | 100 of 100 | 33.0% | 13.1% | 24.8 | 0.046 |
| DFS | 100 of 100 | 9.0% | 559.1% | 23.3 | 0.040 |
| UCS | 100 of 100 | 100.0% | 0.0% | 22.5 | 0.387 |
| GBFS | 100 of 100 | 36.0% | 7.5% | 5.0 | 0.016 |
| A* | 100 of 100 | 100.0% | 0.0% | 14.6 | 0.285 |

## With random road closures (3 roads closed per scenario), Fastest (cost = minutes)

| Algorithm | Reachable cases | Optimal | Avg extra cost vs optimal | Avg nodes expanded | Avg time (ms) |
|---|---|---|---|---|---|
| BFS | 1902 of 2000 | 40.9% | 14.0% | 24.4 | 0.043 |
| DFS | 1902 of 2000 | 8.9% | 453.4% | 23.0 | 0.038 |
| UCS | 1902 of 2000 | 100.0% | 0.0% | 23.1 | 0.358 |
| GBFS | 1902 of 2000 | 46.6% | 10.1% | 5.1 | 0.015 |
| A* | 1902 of 2000 | 100.0% | 0.0% | 19.3 | 0.345 |

## With random road closures (3 roads closed per scenario), Shortest (cost = km)

| Algorithm | Reachable cases | Optimal | Avg extra cost vs optimal | Avg nodes expanded | Avg time (ms) |
|---|---|---|---|---|---|
| BFS | 1902 of 2000 | 34.6% | 12.4% | 24.4 | 0.043 |
| DFS | 1902 of 2000 | 9.7% | 511.0% | 23.0 | 0.038 |
| UCS | 1902 of 2000 | 100.0% | 0.0% | 22.1 | 0.330 |
| GBFS | 1902 of 2000 | 38.3% | 6.9% | 5.1 | 0.015 |
| A* | 1902 of 2000 | 100.0% | 0.0% | 14.5 | 0.248 |

