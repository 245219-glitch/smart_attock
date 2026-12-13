# Benchmark summary

- Cases (start, goal, objective, road setting): **1260**; searches run: **6300** (5 algorithms each)
- Cases with **no path** (all five algorithms agreed): **70**
- Invalid paths returned: **0**
- Run time is the median of repeated runs in milliseconds, on the machine that ran this script.
- Problems found: **0**

## All roads open, Fastest (cost = minutes)

| Algorithm | Reachable cases | Optimal | Avg extra cost vs optimal | Avg nodes expanded | Avg time (ms) |
|---|---|---|---|---|---|
| BFS | 30 of 30 | 60.0% | 4.3% | 11.8 | 0.043 |
| DFS | 30 of 30 | 16.7% | 121.8% | 10.9 | 0.035 |
| UCS | 30 of 30 | 100.0% | 0.0% | 11.4 | 0.273 |
| GBFS | 30 of 30 | 66.7% | 4.1% | 4.1 | 0.024 |
| A* | 30 of 30 | 100.0% | 0.0% | 9.8 | 0.281 |

## All roads open, Shortest (cost = km)

| Algorithm | Reachable cases | Optimal | Avg extra cost vs optimal | Avg nodes expanded | Avg time (ms) |
|---|---|---|---|---|---|
| BFS | 30 of 30 | 60.0% | 3.4% | 11.8 | 0.040 |
| DFS | 30 of 30 | 16.7% | 104.1% | 10.9 | 0.035 |
| UCS | 30 of 30 | 100.0% | 0.0% | 11.3 | 0.252 |
| GBFS | 30 of 30 | 73.3% | 2.0% | 4.1 | 0.026 |
| A* | 30 of 30 | 100.0% | 0.0% | 7.5 | 0.227 |

## With random road closures (3 roads closed per scenario), Fastest (cost = minutes)

| Algorithm | Reachable cases | Optimal | Avg extra cost vs optimal | Avg nodes expanded | Avg time (ms) |
|---|---|---|---|---|---|
| BFS | 565 of 600 | 77.2% | 2.9% | 11.6 | 0.041 |
| DFS | 565 of 600 | 20.9% | 93.3% | 10.8 | 0.036 |
| UCS | 565 of 600 | 100.0% | 0.0% | 11.2 | 0.241 |
| GBFS | 565 of 600 | 77.2% | 2.9% | 4.3 | 0.026 |
| A* | 565 of 600 | 100.0% | 0.0% | 9.7 | 0.248 |

## With random road closures (3 roads closed per scenario), Shortest (cost = km)

| Algorithm | Reachable cases | Optimal | Avg extra cost vs optimal | Avg nodes expanded | Avg time (ms) |
|---|---|---|---|---|---|
| BFS | 565 of 600 | 70.3% | 3.2% | 11.6 | 0.040 |
| DFS | 565 of 600 | 21.9% | 80.9% | 10.8 | 0.036 |
| UCS | 565 of 600 | 100.0% | 0.0% | 11.1 | 0.230 |
| GBFS | 565 of 600 | 80.2% | 1.6% | 4.3 | 0.026 |
| A* | 565 of 600 | 100.0% | 0.0% | 7.5 | 0.190 |

