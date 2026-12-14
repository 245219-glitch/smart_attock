// api/client.js - every call to the Flask backend lives here.

const CLIENT_KEY = "smart-tourism-client";
let memoryId = null;

// Anonymous id for this browser, so saved trips stay private to it.
function clientId() {
  try {
    let id = localStorage.getItem(CLIENT_KEY);
    if (!id) {
      id = crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem(CLIENT_KEY, id);
    }
    return id;
  } catch {
    memoryId = memoryId || "session-" + Math.random().toString(36).slice(2, 14);
    return memoryId;
  }
}

async function request(url, options = {}) {
  let res;
  try {
    res = await fetch(url, {
      ...options,
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-Client-Id": clientId(), ...(options.headers || {}) },
    });
  } catch {
    throw new Error("Cannot reach the server. Check your connection and try again.");
  }
  let data = null;
  try { data = await res.json(); } catch { /* empty body */ }
  if (!res.ok) {
    const err = new Error((data && data.error) || `Request failed (${res.status})`);
    err.status = res.status;
    if (res.status === 401) window.dispatchEvent(new Event("st:signed-out"));
    throw err;
  }
  return data;
}

const get = (url) => request(url);
const post = (url, body) => request(url, { method: "POST", body: JSON.stringify(body) });
const del = (url) => request(url, { method: "DELETE" });
const put = (url, body) => request(url, { method: "PUT", body: JSON.stringify(body) });
const patch = (url, body) => request(url, { method: "PATCH", body: JSON.stringify(body) });

export const api = {
  // planner
  setup: () => get("/api/setup"),
  plan: (payload) => post("/api/plan", payload),
  // algorithm lab
  trace: (body) => post("/api/trace", body),
  compareRoutes: (body) => post("/api/compare/routes", body),
  compareOrderings: (payload) => post("/api/compare/orderings", payload),
  benchmarkRoutes: (body) => post("/api/benchmark/routes", body),
  benchmarkOrderings: () => get("/api/benchmark/orderings"),
  heuristicCheck: () => get("/api/heuristic-check"),
  // saved trips and ratings
  trips: () => get("/api/trips"),
  trip: (id) => get(`/api/trips/${id}`),
  saveTrip: (title, req) => post("/api/trips", { title, request: req }),
  deleteTrip: (id) => del(`/api/trips/${id}`),
  feedback: (data) => post("/api/feedback", data),
  // accounts
  authConfig: () => get("/api/auth/config"),
  me: () => get("/api/auth/me"),
  login: (email, password) => post("/api/auth/login", { email, password }),
  register: (data) => post("/api/auth/register", data),
  logout: () => post("/api/auth/logout", {}),
  logoutEverywhere: () => post("/api/auth/logout-everywhere", {}),
  updateMe: (data) => patch("/api/auth/me", data),
  changePassword: (current, next) => post("/api/auth/password", { current, new: next }),
  requestGuide: (note) => post("/api/auth/guide-request", { note }),
  google: (credential, extra = {}) => post("/api/auth/google", { credential, ...extra }),
  googleLink: (credential) => post("/api/auth/google/link", { credential }),
  googleUnlink: () => post("/api/auth/google/unlink", {}),
  // guides and admins
  places: () => get("/api/places"),
  updatePlace: (name, data) => put(`/api/places/${encodeURIComponent(name)}`, data),
  adminOverview: () => get("/api/admin/overview"),
  adminUsers: (params = {}) => get("/api/admin/users?" + new URLSearchParams(params)),
  adminUpdateUser: (id, data) => patch(`/api/admin/users/${id}`, data),
  adminFeedback: () => get("/api/feedback"),
};
