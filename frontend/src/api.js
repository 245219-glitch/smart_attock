// api.js - every call to the Flask backend lives here.

// Anonymous id for this browser, so saved trips are private to it.
function clientId() {
  const KEY = "smart-tourism-client";
  try {
    let id = localStorage.getItem(KEY);
    if (!id) {
      id = (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    if (!clientId.fallback) clientId.fallback = "session-" + Math.random().toString(36).slice(2, 14);
    return clientId.fallback;
  }
}

async function request(url, options = {}) {
  let res;
  try {
    res = await fetch(url, {
      ...options,
      headers: { "Content-Type": "application/json", "X-Client-Id": clientId(), ...(options.headers || {}) },
    });
  } catch {
    throw new Error("Cannot reach the server. Check your connection and try again.");
  }
  let data = null;
  try { data = await res.json(); } catch { /* empty body */ }
  if (!res.ok) throw new Error((data && data.error) || `Request failed (${res.status})`);
  return data;
}

const post = (url, body) => request(url, { method: "POST", body: JSON.stringify(body) });

export const api = {
  setup: () => request("/api/setup"),
  plan: (payload) => post("/api/plan", payload),
  trips: () => request("/api/trips"),
  trip: (id) => request(`/api/trips/${id}`),
  saveTrip: (title, req) => post("/api/trips", { title, request: req }),
  deleteTrip: (id) => request(`/api/trips/${id}`, { method: "DELETE" }),
  feedback: (data) => post("/api/feedback", data),
  compare: (body) => post("/api/compare", body),
  benchmark: (body) => post("/api/benchmark", body),
  heuristic: () => request("/api/heuristic-check"),
};

export function duration(totalMinutes) {
  const m = Math.round(totalMinutes);
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h === 0) return `${r} min`;
  if (r === 0) return `${h} h`;
  return `${h} h ${r} min`;
}

export const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);

export const METHOD_NAMES = {
  "A*": "A* search",
  UCS: "Uniform-cost search",
  GBFS: "Greedy best-first",
  BFS: "Breadth-first search",
  DFS: "Depth-first search",
};

export const METRIC_NAMES = { minutes: "Fastest (minutes)", km: "Shortest (km)" };
