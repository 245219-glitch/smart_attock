// lib/labels.js - names and short explanations shown in the interface.

export const METHOD_NAMES = {
  "A*": "A* search",
  UCS: "Uniform-cost search",
  GBFS: "Greedy best-first",
  BFS: "Breadth-first search",
  DFS: "Depth-first search",
};

export const METHOD_HINTS = {
  "A*": "Optimal and guided by a straight-line estimate. Recommended.",
  UCS: "Optimal, but explores without any estimate.",
  GBFS: "Follows the estimate only. Fast, not always the best route.",
  BFS: "Fewest roads, ignores minutes and km.",
  DFS: "Takes the first route it finds. Usually a long one.",
};

export const METHOD_RULES = {
  "A*": "takes the path with the smallest f = g + h (cost so far + straight-line estimate)",
  UCS: "takes the path with the smallest g (cost so far)",
  GBFS: "takes the path whose end looks closest to the goal (smallest h)",
  BFS: "takes the oldest path in the queue (first in, first out)",
  DFS: "takes the newest path on the stack (last in, first out)",
};

export const METRIC_NAMES = { minutes: "Fastest (minutes)", km: "Shortest (km)" };

export const ORDERING_HINTS = {
  exact: "Tries visiting orders with pruning and proves the best plan.",
  greedy: "Always drives to the nearest place that still fits. Fast, no guarantee.",
  annealing: "Shuffles the order, sometimes accepting worse moves early to escape dead ends.",
  genetic: "Breeds a population of orders with crossover and mutation.",
};

export const SKIP_KINDS = [
  { prefix: "No path", kind: "nopath", label: "No path" },
  { prefix: "Closed on arrival", kind: "closed", label: "Closed" },
  { prefix: "Too little time", kind: "time", label: "No time" },
  { prefix: "Not enough time", kind: "time", label: "No time" },
];

export function skipKind(reason) {
  return SKIP_KINDS.find((k) => reason.startsWith(k.prefix)) || { kind: "other", label: "Left out" };
}
