import { useCallback, useEffect, useRef, useState } from "react";
import { Link, Route, Routes, useNavigate } from "react-router-dom";
import { api, isClosed, keyToPair, roadKey } from "./api";
import { AuthProvider, useAuth } from "./auth";
import Layout, { PageHead } from "./components/Layout";
import { useI18n } from "./i18n";
import Credits from "./pages/Credits";
import Home from "./pages/Home";
import Lab from "./pages/Lab";
import Login from "./pages/Login";
import Places from "./pages/Places";
import Planner from "./pages/Planner";
import Settings from "./pages/Settings";
import Trips from "./pages/Trips";
import { MAX_PLACES } from "./components/PlannerForm";
import { lessMotion, SettingsProvider, useSettings } from "./settings";

export default function App() {
  return <SettingsProvider><AuthProvider><Workspace /></AuthProvider></SettingsProvider>;
}

const toRequest = (f) => ({
  start: f.start, depart: f.depart, hours: f.hours, interests: f.interests, places: f.places,
  objective: f.objective, closed_roads: f.closed.map(keyToPair), round_trip: f.roundTrip,
});
const fromDefaults = (s, setup) => ({
  start: setup?.starts.some((x) => x.name === s.defaultStart) ? s.defaultStart : setup?.starts[0].name || "",
  depart: s.defaultDepart, hours: s.defaultHours, objective: s.defaultObjective,
});

function Workspace() {
  const { user, checking } = useAuth();
  const { settings } = useSettings();
  const { t, error } = useI18n();
  const navigate = useNavigate();
  const [setup, setSetup] = useState(null);
  const [loadProblem, setLoadProblem] = useState(null);
  const [form, setForm] = useState({ ...fromDefaults(settings), interests: [], places: [], closed: [], roundTrip: true });
  const [made, setMade] = useState(null);             // { id, plan, request, key } for the plan on screen
  const [savedId, setSavedId] = useState(null);
  const [trips, setTrips] = useState([]);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);
  const [toast, setToast] = useState("");
  const timer = useRef(0);

  const notify = useCallback((text) => { clearTimeout(timer.current); setToast(text); timer.current = setTimeout(() => setToast(""), 3500); }, []);
  const refreshTrips = useCallback(() => api.trips().then(setTrips).catch(() => {}), []);
  const loadSetup = useCallback(() => api.setup().then((s) => {
    setSetup(s); setLoadProblem(null);
    setForm((f) => (f.start ? f : { ...f, ...fromDefaults(settings, s) }));
  }).catch(setLoadProblem), []);

  useEffect(() => { loadSetup(); }, [loadSetup]);
  useEffect(() => { if (!checking) { setTrips([]); setSavedId(null); refreshTrips(); } }, [user?.id, checking, refreshTrips]);

  const patch = useCallback((p) => setForm((f) => ({ ...f, ...p })), []);
  const toggle = useCallback((key, value) => setForm((f) => ({ ...f, [key]: f[key].includes(value) ? f[key].filter((v) => v !== value) : [...f[key], value] })), []);
  const toggleRoad = useCallback((r) => setForm((f) => ({
    ...f, closed: isClosed(f.closed, r.a, r.b) ? f.closed.filter((k) => k !== `${r.a}|${r.b}` && k !== `${r.b}|${r.a}`) : [...f.closed, roadKey(r)] })), []);

  const showResults = () => setTimeout(() => {
    const el = document.getElementById("results");
    el?.scrollIntoView({ behavior: lessMotion() ? "auto" : "smooth", block: "start" });
    el?.focus({ preventScroll: true });
  }, 60);
  const show = (plan, next, id) => { setForm(next); setMade({ id: `${Date.now()}`, plan, request: toRequest(next), key: JSON.stringify(toRequest(next)) }); setSavedId(id); };

  async function build(base = form) {
    setBusy(true); setProblem(null);
    try {
      const { plan } = await api.plan(toRequest(base));
      // when the planner chose the places, show its choice in the form
      const next = plan.auto_picked ? { ...base, places: [...plan.stops, ...plan.skipped].map((s) => s.name) } : base;
      show(plan, next, null);
      showResults();
    } catch (e) { setProblem(e); } finally { setBusy(false); }
  }
  function pickPlace(n) {
    if (!form.places.includes(n) && form.places.length >= MAX_PLACES) notify(t("home.full"));
    else toggle("places", n);
  }
  function quickDay(changes) {
    const next = { ...form, places: [], ...changes };
    setForm(next); navigate("/planner"); build(next);
  }
  async function saveTrip(title) {
    try { const r = await api.saveTrip(title, made.request); setSavedId(r.trip.id); refreshTrips(); notify(t("res.saved")); }
    catch (e) { notify(error(e)); }
  }
  async function openTrip(id) {
    try {
      const { plan, request: r } = await api.trip(id);
      show(plan, {
        start: r.start, depart: r.depart, hours: String(r.hours), interests: r.interests || [], objective: r.objective || "minutes",
        places: r.places?.length ? r.places : plan.stops.map((s) => s.name),
        closed: (r.closed_roads || []).map((x) => x.join("|")), roundTrip: !!plan.return || r.round_trip === true,
      }, id);
      setProblem(null); navigate("/planner"); showResults();
    } catch (e) { notify(error(e)); }
  }
  async function deleteTrips(ids, text) {
    const results = await Promise.allSettled(ids.map((id) => api.deleteTrip(id)));
    const failed = results.find((r) => r.status === "rejected");
    if (ids.includes(savedId)) setSavedId(null);
    refreshTrips(); notify(failed ? error(failed.reason) : text);
  }
  const rate = (rating) => api.feedback({ trip_id: savedId, rating, request: made.request }).then(() => true).catch((e) => { notify(error(e)); return false; });

  const stale = !!made && made.key !== JSON.stringify(toRequest(form));
  if (!setup) {
    return (
      <Layout tripCount={0} toast={toast}>
        <div className="page narrow">{loadProblem
          ? <div className="board empty"><p>{error(loadProblem)}</p><button className="btn primary" onClick={loadSetup}>{t("app.retry")}</button></div>
          : <p>{t("app.loading")}</p>}</div>
      </Layout>
    );
  }
  return (
    <Layout tripCount={trips.length} toast={toast}>
      <Routes>
        <Route path="/" element={<Home setup={setup} trips={trips} form={form} onPick={pickPlace} onOpenTrip={openTrip} onQuickDay={quickDay} />} />
        <Route path="/planner" element={<Planner setup={setup} form={form} patch={patch} toggle={toggle} toggleRoad={toggleRoad} busy={busy} problem={problem}
          plan={made?.plan} planId={made?.id} stale={stale} saved={savedId !== null} onBuild={build} onSave={saveTrip} onRate={rate} />} />
        <Route path="/lab" element={<Lab setup={setup} closed={form.closed} objective={form.objective} />} />
        <Route path="/trips" element={<Trips trips={trips} onOpen={openTrip} onDelete={(id) => deleteTrips([id], t("trips.deleted"))} />} />
        <Route path="/places" element={<Places interests={setup.interests} canEdit={!!user?.is_admin} notify={notify} onChanged={loadSetup}
          chosen={form.places} onPick={pickPlace} />} />
        <Route path="/credits" element={<Credits />} />
        <Route path="/login" element={<Login notify={notify} />} />
        <Route path="/settings" element={<Settings setup={setup} trips={trips} notify={notify} onApply={() => patch(fromDefaults(settings, setup))}
          onDeleteAll={() => deleteTrips(trips.map((x) => x.id), t("set.deletedAll"))} />} />
        <Route path="*" element={<div className="page narrow"><PageHead title={t("page.missing")} /><Link className="btn primary" to="/">{t("page.goHome")}</Link></div>} />
      </Routes>
    </Layout>
  );
}
