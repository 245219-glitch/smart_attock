# Benchmark summary

- Cases (start, goal, objective, road setting): **4200**; searches run: **21000** (5 algorithms each)
- Cases with **no path** (all five algorithms agreed): **196**
- Invalid paths returned: **0**
- Run time is the median of repeated runs in milliseconds, on the machine that ran this script.
- Problems found: **0**

## All roads open, Fastest (cost = minutes)

| Algorithm | Reachable cases | Optimal | Avg extra cost vs optimal | Avg nodes expanded | Avg time (ms) |
|---|---|---|---|---|---|
| BFS | 100 of 100 | 38.0% | 15.5% | 24.8 | 0.132 |
| DFS | 100 of 100 | 8.0% | 492.1% | 23.1 | 0.119 |
| UCS | 100 of 100 | 100.0% | 0.0% | 23.5 | 1.505 |
| GBFS | 100 of 100 | 42.0% | 11.5% | 5.1 | 0.052 |
| A* | 100 of 100 | 100.0% | 0.0% | 19.7 | 1.399 |

## All roads open, Shortest (cost = km)

| Algorithm | Reachable cases | Optimal | Avg extra cost vs optimal | Avg nodes expanded | Avg time (ms) |
|---|---|---|---|---|---|
| BFS | 100 of 100 | 37.0% | 12.3% | 24.8 | 0.132 |
| DFS | 100 of 100 | 9.0% | 559.2% | 23.1 | 0.123 |
| UCS | 100 of 100 | 100.0% | 0.0% | 22.4 | 1.384 |
| GBFS | 100 of 100 | 44.0% | 7.2% | 5.1 | 0.049 |
| A* | 100 of 100 | 100.0% | 0.0% | 14.6 | 1.025 |

## With random road closures (3 roads closed per scenario), Fastest (cost = minutes)

| Algorithm | Reachable cases | Optimal | Avg extra cost vs optimal | Avg nodes expanded | Avg time (ms) |
|---|---|---|---|---|---|
| BFS | 1902 of 2000 | 45.1% | 13.7% | 24.4 | 0.134 |
| DFS | 1902 of 2000 | 9.4% | 458.7% | 22.9 | 0.118 |
| UCS | 1902 of 2000 | 100.0% | 0.0% | 23.1 | 1.405 |
| GBFS | 1902 of 2000 | 49.3% | 10.3% | 5.2 | 0.052 |
| A* | 1902 of 2000 | 100.0% | 0.0% | 19.3 | 1.335 |

## With random road closures (3 roads closed per scenario), Shortest (cost = km)

| Algorithm | Reachable cases | Optimal | Avg extra cost vs optimal | Avg nodes expanded | Avg time (ms) |
|---|---|---|---|---|---|
| BFS | 1902 of 2000 | 39.1% | 11.9% | 24.4 | 0.133 |
| DFS | 1902 of 2000 | 10.0% | 522.1% | 22.9 | 0.117 |
| UCS | 1902 of 2000 | 100.0% | 0.0% | 22.1 | 1.274 |
| GBFS | 1902 of 2000 | 47.3% | 6.8% | 5.2 | 0.053 |
| A* | 1902 of 2000 | 100.0% | 0.0% | 14.5 | 0.979 |

