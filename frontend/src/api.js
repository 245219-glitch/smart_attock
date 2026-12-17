// api.js - every call to the Flask backend lives here.
const read = (k) => { try { return localStorage.getItem(k) || ""; } catch { return ""; } };
const write = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* storage blocked */ } };

const TOKEN_KEY = "smart-attock-token";
export const getToken = () => read(TOKEN_KEY);
export const setToken = (t) => write(TOKEN_KEY, t);

// A random id for this browser, so trips saved without an account stay private to it.
const GUEST_KEY = "smart-attock-guest-id";
let guestId = read(GUEST_KEY);
if (!/^[A-Za-z0-9-]{16,64}$/.test(guestId)) {
  guestId = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  write(GUEST_KEY, guestId);
}

/** Carries the server's error code so the page can show it in the chosen language. */
export class ApiError extends Error {
  constructor(status, data) {
    super((data && data.error) || `Request failed (${status})`);
    this.status = status;
    this.code = (data && data.code) || (status === 0 || status >= 500 ? "offline" : "unknown");
    this.params = (data && data.params) || {};
  }
}

async function request(url, method = "GET", body) {
  const token = getToken();
  let res;
  try {
    res = await fetch(url, {
      method,
      body: body === undefined ? undefined : JSON.stringify(body),
      headers: {
        "Content-Type": "application/json", "X-Guest-Id": guestId,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  } catch { throw new ApiError(0); }
  let data = null;
  try { data = await res.json(); } catch { /* empty body */ }
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

export const api = {
  authConfig: () => request("/api/auth/config"),
  register: (name, email, password) => request("/api/auth/register", "POST", { name, email, password }),
  login: (email, password) => request("/api/auth/login", "POST", { email, password }),
  google: (credential) => request("/api/auth/google", "POST", { credential }),
  logoutAll: () => request("/api/auth/logout-all", "POST"),
  me: () => request("/api/auth/me"),
  setup: () => request("/api/setup"),
  plan: (payload) => request("/api/plan", "POST", payload),
  compare: (start, goal, extra = {}) => request("/api/compare", "POST", { start, goal, ...extra }),
  trips: () => request("/api/trips"),
  trip: (id) => request(`/api/trips/${id}`),
  saveTrip: (title, req) => request("/api/trips", "POST", { title, request: req }),
  deleteTrip: (id) => request(`/api/trips/${id}`, "DELETE"),
  stats: () => request("/api/stats"),
  results: () => request("/api/results"),
  places: () => request("/api/places"),
  updatePlace: (name, data) => request(`/api/places/${encodeURIComponent(name)}`, "PUT", data),
  feedback: (data) => request("/api/feedback", "POST", data),
};

// a road is identified by "A|B" so it can be stored in the form state
export const roadKey = (r) => `${r.a}|${r.b}`;
export const keyToPair = (k) => k.split("|");
export const isClosed = (closed, a, b) => closed.includes(`${a}|${b}`) || closed.includes(`${b}|${a}`);
