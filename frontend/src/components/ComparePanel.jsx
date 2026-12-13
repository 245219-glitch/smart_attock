import { useState } from "react";
import { api, METHOD_NAMES } from "../api";

const NOTES = {
  BFS: "Fewest roads, ignores cost",
  DFS: "Goes deep, takes the first path it finds",
  UCS: "Cheapest route, no heuristic",
  GBFS: "Follows the estimate h(n) only",
  "A*": "Cheapest route, guided by h(n)",
};

function Bar({ value, max }) {
  const pct = max ? Math.max(4, Math.round((value / max) * 100)) : 0;
  return (
    <span className="bar-cell">
      <span className="bar-track"><span className="bar-fill" style={{ width: pct + "%" }} /></span>
      <span>{value}</span>
    </span>
  );
}

export default function ComparePanel({ setup, closedRoads }) {
  const [start, setStart] = useState(setup.starts[0].name);
  const [goal, setGoal] = useState(setup.places[0].name);
  const [metric, setMetric] = useState("minutes");
  const [useClosures, setUseClosures] = useState(true);
  const [result, setResult] = useState(null);
  const [bench, setBench] = useState(null);
  const [heur, setHeur] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const closed = useClosures ? closedRoads : [];
  const unit = metric === "minutes" ? "min" : "km";

  async function run() {
    setError(""); setBusy("compare");
    try { setResult(await api.compare({ start, goal, metric, closed_roads: closed })); }
    catch (e) { setError(e.message); setResult(null); }
    finally { setBusy(""); }
  }

  async function runBench() {
    setError(""); setBusy("bench");
    try {
      const [b, h] = await Promise.all([api.benchmark({ metric, closed_roads: closed }), api.heuristic()]);
      setBench(b); setHeur(h.results);
    } catch (e) { setError(e.message); }
    finally { setBusy(""); }
  }

  const rows = result?.results || [];
  const maxExp = Math.max(1, ...rows.map((r) => r.expanded));
  const benchMax = bench ? Math.max(1, ...bench.results.map((r) => r.mean_expanded)) : 1;

  return (
    <section className="compare" id="compare">
      <div className="compare-inner">
        <h2>Compare search algorithms</h2>
        <p className="sub">Run BFS, DFS, uniform-cost, greedy best-first and A* on the same trip and compare path cost,
          nodes expanded and run time. Every strategy uses the same graph-search loop; only the choice of the next path differs.</p>

        <div className="compare-controls">
          <label>From
            <select value={start} onChange={(e) => setStart(e.target.value)}>
              {setup.starts.map((s) => <option key={s.name}>{s.name}</option>)}
            </select>
          </label>
          <label>To
            <select value={goal} onChange={(e) => setGoal(e.target.value)}>
              {setup.places.map((p) => <option key={p.name}>{p.name}</option>)}
            </select>
          </label>
          <label>Cost
            <select value={metric} onChange={(e) => setMetric(e.target.value)}>
              <option value="minutes">Fastest (minutes)</option>
              <option value="km">Shortest (km)</option>
            </select>
          </label>
          <label className="check inline">
            <input type="checkbox" checked={useClosures} onChange={(e) => setUseClosures(e.target.checked)} />
            <span>Use the planner's {closedRoads.length} road closure{closedRoads.length === 1 ? "" : "s"}</span>
          </label>
          <button className="btn primary" onClick={run} disabled={!!busy}>{busy === "compare" ? "Running…" : "Compare"}</button>
          <button className="btn ghost" onClick={runBench} disabled={!!busy}>
            {busy === "bench" ? "Measuring…" : "Benchmark all trips"}</button>
        </div>
        {error && <p className="message error">{error}</p>}

        {result && !result.reachable && (
          <p className="message error">No path: with the current road closures no open road connects {result.start} to {result.goal}.
            Every algorithm explored what it could reach and stopped.</p>
        )}

        {result && (
          <div className="table-wrap">
            <table className="compare-table">
              <thead><tr>
                <th>Algorithm</th><th>Result</th><th>Cost ({unit})</th><th>Minutes</th><th>Km</th>
                <th>Nodes expanded</th><th>Paths generated</th><th>Time (ms)</th><th>Route</th>
              </tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.method} className={r.optimal ? "best" : ""}>
                    <td><b>{METHOD_NAMES[r.method]}</b><small>{NOTES[r.method]}</small></td>
                    <td>{!r.found ? <span className="badge skip nopath">No path</span>
                         : r.optimal ? <span className="badge open">Optimal</span>
                         : <span className="badge wait">Not optimal</span>}</td>
                    <td>{r.cost ?? "–"}</td>
                    <td>{r.minutes ?? "–"}</td>
                    <td>{r.km ?? "–"}</td>
                    <td><Bar value={r.expanded} max={maxExp} /></td>
                    <td>{r.generated}</td>
                    <td>{r.time_ms}</td>
                    <td className="route-cell">{r.path ? r.path.join(" › ") : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {bench && (
          <div className="bench">
            <h3>Benchmark: every start × every place ({bench.pairs} trips, {bench.unreachable_pairs} unreachable)</h3>
            <p className="hint">Cost = {bench.metric === "minutes" ? "minutes" : "km"}. Optimal is checked against exact
              Dijkstra costs. Time is the median of {bench.repeats} runs per trip on the server.</p>
            <div className="table-wrap">
              <table className="compare-table">
                <thead><tr>
                  <th>Algorithm</th><th>Valid paths</th><th>Found</th><th>No path</th><th>Optimal</th>
                  <th>Above optimal</th><th>Mean nodes expanded</th><th>Median time (ms)</th>
                </tr></thead>
                <tbody>
                  {bench.results.map((r) => (
                    <tr key={r.method}>
                      <td><b>{METHOD_NAMES[r.method]}</b></td>
                      <td>{r.valid_pct}%</td><td>{r.found}</td><td>{r.no_path}</td>
                      <td>{r.optimal_pct}%</td><td>{r.mean_excess_pct}%</td>
                      <td><Bar value={r.mean_expanded} max={benchMax} /></td>
                      <td>{r.median_ms}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {heur && (
              <ul className="heur">
                {heur.map((h) => (
                  <li key={h.metric}>
                    <b>Heuristic for {h.metric}:</b>{" "}
                    {h.admissible ? "never overestimates" : "OVERESTIMATES"} and {h.consistent ? "is consistent" : "is NOT consistent"}{" "}
                    across {h.pairs_checked} node pairs (h/h* average {h.mean_h_over_true}, max {h.max_h_over_true}).
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
