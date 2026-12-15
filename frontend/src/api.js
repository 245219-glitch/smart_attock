// api.js - every call to the Flask backend lives here.
async function request(url, options) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  let data = null;
  try { data = await res.json(); } catch { /* empty body */ }
  if (!res.ok) throw new Error((data && data.error) || `Request failed (${res.status})`);
  return data;
}

export const api = {
  setup: () => request("/api/setup"),
  plan: (payload) => request("/api/plan", { method: "POST", body: JSON.stringify(payload) }),
  compare: (start, goal, extra = {}) =>
    request("/api/compare", { method: "POST", body: JSON.stringify({ start, goal, ...extra }) }),
  trips: () => request("/api/trips"),
  trip: (id) => request(`/api/trips/${id}`),
  saveTrip: (title, req, plan) =>
    request("/api/trips", { method: "POST", body: JSON.stringify({ title, request: req, plan }) }),
  deleteTrip: (id) => request(`/api/trips/${id}`, { method: "DELETE" }),
  stats: () => request("/api/stats"),
  places: () => request("/api/places"),
  updatePlace: (name, data) =>
    request(`/api/places/${encodeURIComponent(name)}`, { method: "PUT", body: JSON.stringify(data) }),
  feedback: (data) => request("/api/feedback", { method: "POST", body: JSON.stringify(data) }),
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

// a road is identified by "A|B" so it can be stored in the form state
export const roadKey = (r) => `${r.a}|${r.b}`;
export const keyToPair = (k) => k.split("|");