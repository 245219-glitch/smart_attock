import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";
import Navbar from "./components/Navbar";
import Hero from "./components/Hero";
import PlannerForm from "./components/PlannerForm";
import MapView from "./components/MapView";
import Results from "./components/Results";
import SavedTrips from "./components/SavedTrips";
import ComparePanel from "./components/ComparePanel";
import HowItWorks from "./components/HowItWorks";

const DEFAULT_FORM = {
  start: "", depart: "09:00", hours: "8", interests: [], places: [],
  method: "A*", metric: "minutes", closed_roads: [], return_to_start: true, scorer: "rules",
};

export default function App() {
  const [setup, setSetup] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState(DEFAULT_FORM);
  const [plan, setPlan] = useState(null);
  const [lastRequest, setLastRequest] = useState(null);
  const [savedTripId, setSavedTripId] = useState(null);
  const [trips, setTrips] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const toastTimer = useRef(null);

  const notify = (msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2600);
  };
  const refreshTrips = useCallback(() => api.trips().then(setTrips).catch(() => {}), []);

  useEffect(() => {
    api.setup()
      .then((s) => {
        setSetup(s);
        setForm((f) => ({ ...f, start: s.starts[0]?.name || "",
                          closed_roads: s.roads.filter((r) => r.closed).map((r) => r.id) }));
      })
      .catch(() => setLoadError("Could not load the places. Is the Flask server running?"));
    refreshTrips();
    return () => clearTimeout(toastTimer.current);
  }, [refreshTrips]);

  const scrollToResults = () =>
    setTimeout(() => document.getElementById("results")?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }), 60);

  const toggleRoad = (id) => setForm((f) => ({
    ...f, closed_roads: f.closed_roads.includes(id) ? f.closed_roads.filter((r) => r !== id) : [...f.closed_roads, id],
  }));

  async function build(autoPick) {
    const places = autoPick ? [] : form.places;
    if (autoPick) setForm((f) => ({ ...f, places: [] }));
    const payload = {
      start: form.start, depart: form.depart, hours: Number(form.hours), interests: form.interests, places,
      method: form.method, metric: form.metric, closed_roads: form.closed_roads,
      return_to_start: form.return_to_start, scorer: form.scorer,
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
      const out = await api.saveTrip(title, lastRequest);
      setSavedTripId(out.trip.id); refreshTrips(); notify("Trip saved");
    } catch (e) { notify(e.message); }
  }

  async function openTrip(id) {
    try {
      const t = await api.trip(id);
      setPlan(t.plan); setLastRequest(t.request); setSavedTripId(id);
      setForm((f) => ({
        ...f, ...t.request, hours: String(t.request.hours ?? f.hours),
        places: t.request.places?.length ? t.request.places : t.plan.stops.map((s) => s.name),
        closed_roads: t.plan.settings?.closed_roads ?? f.closed_roads,
      }));
      scrollToResults();
    } catch (e) { notify(e.message); }
  }

  async function deleteTrip(id) {
    try {
      await api.deleteTrip(id);
      if (savedTripId === id) setSavedTripId(null);
      refreshTrips();
      notify("Trip deleted");
    } catch (e) { notify(e.message); }
  }

  const rate = (rating) => api.feedback({
    trip_id: savedTripId, rating, request: lastRequest, stops: plan ? plan.stops.map((s) => s.name) : [],
  }).catch(() => {});

  return (
    <>
      <Navbar tripCount={trips.length} />
      <Hero placeCount={setup?.places.length} roadCount={setup?.roads.length} />

      <main className="planner" id="plan">
        {loadError && <p className="message error load-error">{loadError}</p>}

        {setup && (
          <>
            <PlannerForm setup={setup} state={form} setState={setForm} busy={busy} error={error}
                         onSubmit={() => build(false)} onAutoPick={() => build(true)} onToggleRoad={toggleRoad} />
            <MapView setup={setup} selected={form.places} plan={plan}
                     closedRoads={form.closed_roads} onToggleRoad={toggleRoad} />
          </>
        )}

        {plan && <Results key={JSON.stringify(lastRequest)} plan={plan} saved={savedTripId !== null}
                          onSave={saveTrip} onRate={rate} />}
      </main>

      {setup && <ComparePanel setup={setup} closedRoads={form.closed_roads} />}
      <SavedTrips trips={trips} onOpen={openTrip} onDelete={deleteTrip} />

      <HowItWorks model={setup?.model} />

      <footer className="foot">
        <p>Smart Tourism · AI Lab project · BFS, DFS, UCS, Greedy and A* search with React, Flask and SQLite ·
          Map tiles © OpenStreetMap contributors</p>
      </footer>

      <div className={"toast" + (toast ? " show" : "")} role="status">{toast}</div>
    </>
  );
}
