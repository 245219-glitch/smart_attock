// OrderingComparison - the four stop-ordering strategies on the same trip.
import { useState } from "react";
import { api } from "../../api/client";
import { toPayload, usePlanner } from "../../context/PlannerContext";
import { SAMPLE_TRIPS } from "../../data/sampleTrips";
import { ORDERING_HINTS } from "../../lib/labels";
import Bar from "../common/Bar";
import { SelectField } from "../common/Field";
import { ErrorBox } from "../common/Status";

export default function OrderingComparison() {
  const { form, defaults } = usePlanner();
  const [source, setSource] = useState("taxila");
  const [out, setOut] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const options = [
    { value: "planner", label: "The trip in my planner" },
    ...SAMPLE_TRIPS.map((t) => ({ value: t.id, label: `Sample: ${t.title}` })),
  ];

  async function run() {
    const sample = SAMPLE_TRIPS.find((t) => t.id === source);
    const payload = sample ? toPayload({ ...defaults, ...sample.request }) : toPayload(form);
    setBusy(true); setError("");
    try { setOut(await api.compareOrderings(payload)); }
    catch (e) { setError(e.message); setOut(null); }
    finally { setBusy(false); }
  }

  const rows = out?.results || [];
  const maxScore = Math.max(1, ...rows.map((r) => r.score));
  const maxTime = Math.max(0.001, ...rows.map((r) => r.time_ms));

  return (
    <div className="lab-section">
      <p className="lab-intro">Choosing which places to visit, and in what order, is a search of its own: ten places
        can be ordered 3.6 million ways. Here four strategies tackle the same trip. Score is the interest value of the
        plan; higher is better, and ties go to the earlier finish.</p>
      <div className="lab-controls inline">
        <SelectField id="oc-trip" label="Trip to test" value={source} onChange={setSource} options={options} />
        <button className="btn primary" onClick={run} disabled={busy}>{busy ? "Running…" : "Compare strategies"}</button>
      </div>
      <ErrorBox>{error}</ErrorBox>
      {out && (
        <>
          <p className="hint">{out.places_requested} places requested{out.auto_picked && " (picked from your interests)"}:
            {" "}{out.selected.join(", ")}.</p>
          <div className="ordering-grid">
            {rows.map((r) => (
              <article key={r.key} className={"ordering-card" + (r.optimal ? " best" : "")}>
                <header>
                  <h3>{r.label}</h3>
                  {r.optimal ? <span className="badge open">Best plan</span>
                             : <span className="badge wait">{r.score_gap_pct > 0 ? `${r.score_gap_pct}% lower score` : "Finishes later"}</span>}
                </header>
                <p className="hint">{ORDERING_HINTS[r.key]}</p>
                <dl className="ordering-stats">
                  <div><dt>Score</dt><dd><Bar value={r.score} max={maxScore} tone="olive" /></dd></div>
                  <div><dt>Time (ms)</dt><dd><Bar value={r.time_ms} max={maxTime} /></dd></div>
                  <div><dt>Places</dt><dd>{r.places_visited} · back by {r.finish}</dd></div>
                  <div><dt>Work</dt><dd>{r.work} {r.work_unit}</dd></div>
                </dl>
                <ol className="ordering-stops">{r.stops.map((s) => <li key={s}>{s}</li>)}</ol>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
