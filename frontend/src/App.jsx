import { useCallback, useEffect, useState } from "react";
import { Route, Routes, useNavigate } from "react-router-dom";
import { api, keyToPair } from "./api";
import Layout, { PageHead } from "./components/Layout";
import ComparePanel from "./components/ComparePanel";
import SavedTrips from "./components/SavedTrips";
import Dashboard from "./pages/Dashboard";
import Planner from "./pages/Planner";
import Places from "./pages/Places";
import Algorithms from "./pages/Algorithms";
import Settings from "./pages/Settings";
import Login from "./pages/Login";
import { AuthProvider, useAuth } from "./auth";
import { useSettings } from "./settings";

export default function App() {
  return <AuthProvider><Gate /></AuthProvider>;
}

// Shows the login page until the visitor signs in or chooses to continue as a guest.
function Gate() {
  const { user, guest, checking } = useAuth();
  if (checking) return <p className="boot">Loading…</p>;
  if (!user && !guest) return <Login />;
  return <Workspace key={user ? user.id : "guest"} />;   // new key = fresh state for a different account
}

function Workspace() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [settings, updateSettings, resetSettings] = useSettings();
  const [setup, setSetup] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState({ start: settings.defaultStart, depart: settings.defaultDepart, hours: settings.defaultHours, interests: [], places: [], objective: settings.defaultObjective, closed: [] });
  const [plan, setPlan] = useState(null);
  const [lastRequest, setLastRequest] = useState(null);
  const [savedTripId, setSavedTripId] = useState(null);
  const [trips, setTrips] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  const notify = (msg) => { setToast(msg); setTimeout(() => setToast(""), 2600); };
  const refreshTrips = useCallback(() => api.trips().then(setTrips).catch(() => {}), []);
  const loadSetup = useCallback(() =>
    api.setup()
      .then((s) => { setSetup(s); setForm((f) => ({ ...f, start: f.start || s.starts[0]?.name || "" })); })
      .catch(() => setLoadError("Could not load the places. Is the Flask server running on port 5000?")), []);

  useEffect(() => { loadSetup(); refreshTrips(); }, [loadSetup, refreshTrips]);

  const scrollToResults = () =>
    setTimeout(() => document.getElementById("results")?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }), 150);

  async function build(autoPick) {
    const places = autoPick ? [] : form.places;
    if (autoPick) setForm((f) => ({ ...f, places: [] }));
    const payload = {
      start: form.start, depart: form.depart, hours: form.hours, interests: form.interests, places,
      objective: form.objective, closed_roads: form.closed.map(keyToPair),
    };
    setBusy(true); setError("");
    try {
      const out = await api.plan(payload);
      if (out.plan.auto_picked) {
        const names = [...out.plan.stops, ...out.plan.skipped].map((s) => s.name);
        setForm((f) => ({ ...f, places: names }));
      }
      setPlan(out.plan); setLastRequest(payload); setSavedTripId(null);
      scrollToResults();
    } catch (e) {
      setError(e.message || "Something went wrong talking to the server.");
    } finally { setBusy(false); }
  }

  async function saveTrip(title) {
    try {
      const out = await api.saveTrip(title, lastRequest, plan);
      setSavedTripId(out.trip.id); refreshTrips(); notify("Trip saved to the database");
    } catch (e) { notify(e.message); }
  }

  async function openTrip(id) {
    try {
      const t = await api.trip(id);
      setPlan(t.plan); setLastRequest(t.request); setSavedTripId(id);
      const { closed_roads = [], objective = "minutes", ...rest } = t.request;
      setForm((f) => ({
        ...f, ...rest, objective, closed: closed_roads.map((r) => r.join("|")),
        places: t.request.places?.length ? t.request.places : t.plan.stops.map((s) => s.name),
      }));
      navigate("/planner");
      scrollToResults();
    } catch (e) { notify(e.message); }
  }

  async function deleteTrip(id) {
    try { await api.deleteTrip(id); if (savedTripId === id) setSavedTripId(null); refreshTrips(); notify("Trip deleted"); }
    catch (e) { notify(e.message); }
  }

  const applyDefaults = () => setForm((f) => ({
    ...f, start: settings.defaultStart || setup?.starts[0]?.name || f.start, depart: settings.defaultDepart,
    hours: settings.defaultHours, objective: settings.defaultObjective }));

  async function deleteAllTrips() {
    try { await Promise.all(trips.map((t) => api.deleteTrip(t.id))); setSavedTripId(null); refreshTrips(); notify("All saved trips deleted"); }
    catch (e) { notify(e.message); }
  }

  const rate = (rating) => api.feedback({ trip_id: savedTripId, rating, request: lastRequest }).catch(() => {});

  return (
    <Layout tripCount={trips.length} toast={toast} user={user} onLogout={logout}>
      <Routes>
        <Route path="/" element={<Dashboard trips={trips} onOpenTrip={openTrip} />} />
        <Route path="/planner" element={
          <Planner setup={setup} loadError={loadError} form={form} setForm={setForm} busy={busy} error={error}
                   plan={plan} savedTripId={savedTripId} onBuild={build} onSave={saveTrip} onRate={rate} />} />
        <Route path="/compare" element={
          <>
            <PageHead title="Compare algorithms" sub="Run BFS, DFS, UCS, GBFS and A* on the same drive and see how they differ." />
            {setup ? <ComparePanel setup={setup} objective={form.objective} closed={form.closed} />
              : <p className="message error">{loadError || "Loading…"}</p>}
          </>} />
        <Route path="/trips" element={
          <>
            <PageHead title="Saved trips" sub="Stored in the database, so they are still here after a refresh." />
            <SavedTrips trips={trips} onOpen={openTrip} onDelete={deleteTrip} />
          </>} />
        <Route path="/places" element={<Places interests={setup?.interests || []} notify={notify} onChanged={loadSetup} canEdit={!!user} />} />
        <Route path="/algorithms" element={<Algorithms />} />
        <Route path="/settings" element={
          <Settings settings={settings} update={updateSettings} reset={resetSettings} setup={setup} trips={trips}
                    notify={notify} onDeleteAllTrips={deleteAllTrips} onApplyDefaults={applyDefaults} user={user} onLogout={logout} />} />
        <Route path="*" element={<PageHead title="Page not found" sub="Use the menu on the left." />} />
      </Routes>
    </Layout>
  );
}