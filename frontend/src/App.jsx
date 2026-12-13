import { useCallback, useEffect, useState } from "react";
import { api, keyToPair } from "./api";
import Navbar from "./components/Navbar";
import Hero from "./components/Hero";
import PlannerForm from "./components/PlannerForm";
import MapView from "./components/MapView";
import Results from "./components/Results";
import ComparePanel from "./components/ComparePanel";
import SavedTrips from "./components/SavedTrips";
import HowItWorks from "./components/HowItWorks";

export default function App() {
  const [setup, setSetup] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState({ start: "", depart: "09:00", hours: "8", interests: [], places: [], objective: "minutes", closed: [] });
  const [plan, setPlan] = useState(null);
  const [lastRequest, setLastRequest] = useState(null);
  const [savedTripId, setSavedTripId] = useState(null);
  const [trips, setTrips] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  const notify = (msg) => { setToast(msg); setTimeout(() => setToast(""), 2600); };
  const refreshTrips = useCallback(() => api.trips().then(setTrips).catch(() => {}), []);

  useEffect(() => {
    api.setup()
      .then((s) => { setSetup(s); setForm((f) => ({ ...f, start: s.starts[0]?.name || "" })); })
      .catch(() => setLoadError("Could not load the places. Is the Flask server running on port 5000?"));
    refreshTrips();
  }, [refreshTrips]);

  const scrollToResults = () =>
    setTimeout(() => document.getElementById("results")?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }), 60);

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
      scrollToResults();
    } catch (e) { notify(e.message); }
  }

  async function deleteTrip(id) {
    try { await api.deleteTrip(id); if (savedTripId === id) setSavedTripId(null); refreshTrips(); notify("Trip deleted"); }
    catch (e) { notify(e.message); }
  }

  const rate = (rating) => api.feedback({ trip_id: savedTripId, rating, request: lastRequest }).catch(() => {});

  return (
    <>
      <Navbar tripCount={trips.length} />
      <Hero placeCount={setup?.places.length} />
      <main className="planner" id="plan">
        {loadError && <p className="message error load-error">{loadError}</p>}
        {setup && (
          <>
            <PlannerForm setup={setup} state={form} setState={setForm} busy={busy} error={error}
                         onSubmit={() => build(false)} onAutoPick={() => build(true)} />
            <MapView setup={setup} selected={form.places} plan={plan} closed={form.closed} />
          </>
        )}
        {plan && <Results plan={plan} saved={savedTripId !== null} onSave={saveTrip} onRate={rate} />}
      </main>
      {setup && <ComparePanel setup={setup} objective={form.objective} closed={form.closed} />}
      <SavedTrips trips={trips} onOpen={openTrip} onDelete={deleteTrip} />
      <HowItWorks />
      <footer className="foot"><p>Smart Attock · AI Lab project · A* search with React, Flask and SQLite · Map data © OpenStreetMap contributors</p></footer>
      <div className={"toast" + (toast ? " show" : "")} role="status">{toast}</div>
    </>
  );
}