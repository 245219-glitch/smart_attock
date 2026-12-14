// RouteComparison - all five route searches on the same trip.
import { useState } from "react";
import { api } from "../../api/client";
import { usePlanner } from "../../context/PlannerContext";
import { METHOD_HINTS, METHOD_NAMES } from "../../lib/labels";
import Bar from "../common/Bar";
import { SelectField } from "../common/Field";
import { ErrorBox } from "../common/Status";

export default function RouteComparison({ setup }) {
  const { form } = usePlanner();
  const [start, setStart] = useState(setup.starts[0].name);
  const [goal, setGoal] = useState("Golra Railway Museum");
  const [metric, setMetric] = useState("minutes");
  const [useClosures, setUseClosures] = useState(true);
  const [out, setOut] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true); setError("");
    try { setOut(await api.compareRoutes({ start, goal, metric, closed_roads: useClosures ? form.closed_roads : [] })); }
    catch (e) { setError(e.message); setOut(null); }
    finally { setBusy(false); }
  }

  const rows = out?.results || [];
  const maxExp = Math.max(1, ...rows.map((r) => r.expanded));
  const unit = metric === "minutes" ? "min" : "km";

  return (
    <div className="lab-section">
      <div className="lab-controls inline">
        <SelectField id="rc-start" label="From" value={start} onChange={setStart} options={setup.starts.map((s) => s.name)} />
        <SelectField id="rc-goal" label="To" value={goal} onChange={setGoal} options={setup.places.map((p) => p.name)} />
        <SelectField id="rc-metric" label="Cost" value={metric} onChange={setMetric}
                     options={[{ value: "minutes", label: "Fastest (minutes)" }, { value: "km", label: "Shortest (km)" }]} />
        <label className="check">
          <input type="checkbox" checked={useClosures} onChange={(e) => setUseClosures(e.target.checked)} />
          <span>Planner's closures ({form.closed_roads.length})</span>
        </label>
        <button className="btn primary" onClick={run} disabled={busy}>{busy ? "Running…" : "Compare"}</button>
      </div>
      <ErrorBox>{error}</ErrorBox>
      {out && !out.reachable && (
        <p className="status error">No path: with these closures no open road connects {out.start} to {out.goal}.
          Every algorithm explored what it could reach and stopped.</p>
      )}
      {out && (
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr>
              <th>Algorithm</th><th>Result</th><th>Cost ({unit})</th><th>Minutes</th><th>Km</th>
              <th>Nodes expanded</th><th>Paths generated</th><th>Time (ms)</th><th>Route</th>
            </tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.method} className={r.optimal ? "best" : ""}>
                  <td><b>{METHOD_NAMES[r.method]}</b><small>{METHOD_HINTS[r.method]}</small></td>
                  <td>{!r.found ? <span className="badge skip nopath">No path</span>
                       : r.optimal ? <span className="badge open">Optimal</span>
                       : <span className="badge wait">Not optimal</span>}</td>
                  <td>{r.cost ?? "–"}</td><td>{r.minutes ?? "–"}</td><td>{r.km ?? "–"}</td>
                  <td><Bar value={r.expanded} max={maxExp} /></td>
                  <td>{r.generated}</td><td>{r.time_ms}</td>
                  <td className="route-cell">{r.path ? r.path.join(" › ") : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
