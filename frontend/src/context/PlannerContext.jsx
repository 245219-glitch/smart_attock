// PlannerContext - the trip form, the current plan and saved trips.
// Kept above the pages, so moving between pages never loses the user's work.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "../api/client";
import { useAuth } from "./AuthContext";
import { useSetup } from "./SetupContext";
import { useToast } from "./ToastContext";

const PlannerContext = createContext(null);

const BLANK_FORM = {
  start: "", depart: "09:00", hours: "8", interests: [], places: [],
  method: "A*", metric: "minutes", closed_roads: [], return_to_start: true,
  scorer: "rules", ordering: "exact",
};

/** The form as the API expects it. */
export function toPayload(form, overrides = {}) {
  return {
    start: form.start, depart: form.depart, hours: Number(form.hours), interests: form.interests,
    places: form.places, method: form.method, metric: form.metric, closed_roads: form.closed_roads,
    return_to_start: form.return_to_start, scorer: form.scorer, ordering: form.ordering, ...overrides,
  };
}

export function PlannerProvider({ children }) {
  const { setup } = useSetup();
  const { user } = useAuth();
  const notify = useToast();
  const homeStart = user?.home_start || "";

  const defaults = useMemo(() => (setup ? {
    ...BLANK_FORM,
    start: (homeStart && setup.starts.some((s) => s.name === homeStart) ? homeStart : setup.starts[0]?.name) || "",
    closed_roads: setup.roads.filter((r) => r.closed).map((r) => r.id),
  } : BLANK_FORM), [setup, homeStart]);

  const [form, setForm] = useState(BLANK_FORM);
  const [plan, setPlan] = useState(null);
  const [lastRequest, setLastRequest] = useState(null);
  const [savedTripId, setSavedTripId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [trips, setTrips] = useState([]);

  // a new home start fills the form, but never wipes places the user already picked
  useEffect(() => { setForm((f) => (f.places.length ? { ...f, start: defaults.start } : defaults)); }, [defaults]);

  // trips belong to the account when signed in, to this browser otherwise
  const refreshTrips = useCallback(() => api.trips().then(setTrips).catch(() => setTrips([])), []);
  useEffect(() => { refreshTrips(); setSavedTripId(null); }, [refreshTrips, user?.id]);

  // ---------------------------------------------------------------- form helpers
  const patch = useCallback((p) => setForm((f) => ({ ...f, ...p })), []);
  const toggleIn = useCallback((key, value) => setForm((f) => ({
    ...f, [key]: f[key].includes(value) ? f[key].filter((v) => v !== value) : [...f[key], value],
  })), []);
  const toggleRoad = useCallback((id) => toggleIn("closed_roads", id), [toggleIn]);
  const resetClosures = useCallback(() => patch({ closed_roads: defaults.closed_roads }), [patch, defaults]);

  /** Fill the form from a sample or saved request (missing fields keep their defaults). */
  const loadRequest = useCallback((req) => {
    setForm({ ...defaults, ...req, hours: String(req.hours ?? defaults.hours),
              closed_roads: req.closed_roads ?? defaults.closed_roads });
  }, [defaults]);

  // ---------------------------------------------------------------- planning
  const build = useCallback(async ({ autoPick = false, request = null } = {}) => {
    const payload = request || toPayload(form, autoPick ? { places: [] } : {});
    setBusy(true); setError("");
    try {
      const out = await api.plan(payload);
      if (out.plan.auto_picked) {
        patch({ places: [...out.plan.stops, ...out.plan.skipped].map((s) => s.name) });
      }
      setPlan(out.plan); setLastRequest(payload); setSavedTripId(null);
      return out.plan;
    } catch (e) {
      setError(e.message || "Something went wrong talking to the server.");
      return null;
    } finally {
      setBusy(false);
    }
  }, [form, patch]);

  const runSample = useCallback((req) => {
    const merged = { ...defaults, ...req, hours: String(req.hours) };
    setForm(merged);
    return build({ request: toPayload(merged) });
  }, [defaults, build]);

  // ---------------------------------------------------------------- saved trips
  const saveTrip = useCallback(async (title) => {
    try {
      const out = await api.saveTrip(title, lastRequest);
      setSavedTripId(out.trip.id); refreshTrips(); notify("Trip saved");
    } catch (e) { notify(e.message); }
  }, [lastRequest, refreshTrips, notify]);

  const openTrip = useCallback(async (id) => {
    try {
      const t = await api.trip(id);
      loadRequest({ ...t.request,
                    places: t.request.places?.length ? t.request.places : t.plan.stops.map((s) => s.name),
                    closed_roads: t.plan.settings?.closed_roads });
      setPlan(t.plan); setLastRequest(t.request); setSavedTripId(id);
      return true;
    } catch (e) { notify(e.message); return false; }
  }, [loadRequest, notify]);

  const deleteTrip = useCallback(async (id) => {
    try {
      await api.deleteTrip(id);
      if (savedTripId === id) setSavedTripId(null);
      refreshTrips(); notify("Trip deleted");
    } catch (e) { notify(e.message); }
  }, [savedTripId, refreshTrips, notify]);

  const rate = useCallback((rating) => api.feedback({
    trip_id: savedTripId, rating, request: lastRequest, stops: plan ? plan.stops.map((s) => s.name) : [],
  }).catch(() => {}), [savedTripId, lastRequest, plan]);

  const value = {
    form, patch, toggleIn, toggleRoad, resetClosures, loadRequest, defaults,
    plan, lastRequest, busy, error, build, runSample,
    trips, saved: savedTripId !== null, saveTrip, openTrip, deleteTrip, rate,
  };
  return <PlannerContext.Provider value={value}>{children}</PlannerContext.Provider>;
}

export const usePlanner = () => useContext(PlannerContext);
