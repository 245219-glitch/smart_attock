// Benchmarks - every algorithm measured on many trips, plus the heuristic check.
import { useState } from "react";
import { api } from "../../api/client";
import { usePlanner } from "../../context/PlannerContext";
import { METHOD_NAMES } from "../../lib/labels";
import Bar from "../common/Bar";
import { SelectField } from "../common/Field";
import { ErrorBox } from "../common/Status";

export default function Benchmarks() {
  const { form } = usePlanner();
  const [metric, setMetric] = useState("minutes");
  const [routes, setRoutes] = useState(null);
  const [orders, setOrders] = useState(null);
  const [heur, setHeur] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true); setError("");
    try {
      const [r, o, h] = await Promise.all([
        api.benchmarkRoutes({ metric, closed_roads: form.closed_roads }), api.benchmarkOrderings(), api.heuristicCheck(),
      ]);
      setRoutes(r); setOrders(o); setHeur(h.results);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  const maxExp = routes ? Math.max(1, ...routes.results.map((r) => r.mean_expanded)) : 1;

  return (
    <div className="lab-section">
      <p className="lab-intro">One trip can be lucky. These tables run every algorithm on many trips and check the
        answers against exact costs, so you can see which strategies are reliable and how much work they do.</p>
      <div className="lab-controls inline">
        <SelectField id="bm-metric" label="Route cost" value={metric} onChange={setMetric}
                     options={[{ value: "minutes", label: "Fastest (minutes)" }, { value: "km", label: "Shortest (km)" }]} />
        <button className="btn primary" onClick={run} disabled={busy}>{busy ? "Measuring…" : "Run benchmarks"}</button>
      </div>
      <ErrorBox>{error}</ErrorBox>

      {routes && (
        <section className="bench">
          <h3>Route search: every start × every place ({routes.pairs} trips, {routes.unreachable_pairs} unreachable)</h3>
          <p className="hint">Optimal is checked against exact Dijkstra costs. Time is the median of {routes.repeats} runs.</p>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Algorithm</th><th>Valid paths</th><th>Found</th><th>No path</th><th>Optimal</th>
                <th>Above optimal</th><th>Mean nodes expanded</th><th>Median time (ms)</th></tr></thead>
              <tbody>
                {routes.results.map((r) => (
                  <tr key={r.method}>
                    <td><b>{METHOD_NAMES[r.method]}</b></td><td>{r.valid_pct}%</td><td>{r.found}</td><td>{r.no_path}</td>
                    <td>{r.optimal_pct}%</td><td>{r.mean_excess_pct}%</td>
                    <td><Bar value={r.mean_expanded} max={maxExp} /></td><td>{r.median_ms}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {orders && (
        <section className="bench">
          <h3>Stop ordering: {orders.trips} random trips</h3>
          <p className="hint">Each strategy is scored against branch and bound, which is exact.</p>
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Strategy</th><th>Best plan found</th><th>Mean score gap</th><th>Worst score gap</th>
                <th>Work per trip</th><th>Median time (ms)</th></tr></thead>
              <tbody>
                {orders.results.map((r) => (
                  <tr key={r.key}>
                    <td><b>{r.label}</b></td><td><Bar value={r.optimal_pct} max={100} tone="olive" suffix="%" /></td>
                    <td>{r.mean_score_gap_pct}%</td><td>{r.worst_score_gap_pct}%</td>
                    <td>{r.mean_work} <small>{r.work_unit}</small></td><td>{r.median_ms}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {heur && (
        <section className="bench">
          <h3>Heuristic check</h3>
          <ul className="heur">
            {heur.map((h) => (
              <li key={h.metric}>
                <span className={"badge " + (h.admissible && h.consistent ? "open" : "skip nopath")}>
                  {h.admissible && h.consistent ? "Passed" : "Failed"}</span>
                <span><b>{h.metric === "minutes" ? "Drive time" : "Distance"}:</b>{" "}
                  {h.admissible ? "never overestimates" : "overestimates"}{h.consistent ? " and is consistent" : ", not consistent"} across {h.pairs_checked} node pairs (h/h* average
                  {" "}{h.mean_h_over_true}, max {h.max_h_over_true}).</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
