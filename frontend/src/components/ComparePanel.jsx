import { useState } from "react";
import { api, keyToPair } from "../api";

const NOTES = {
  BFS: "Fewest roads, ignores minutes",
  DFS: "Goes deep, takes the first path it finds",
  UCS: "Cheapest route, no heuristic",
  GBFS: "Follows the estimate only",
  "A*": "Cheapest route, guided by h(n)",
};

export default function ComparePanel({ setup, objective, closed }) {
  const [start, setStart] = useState(setup.starts[0].name);
  const [goal, setGoal] = useState(setup.places[0].name);
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");

  async function run() {
    setError("");
    try {
      const out = await api.compare(start, goal, { objective, closed_roads: closed.map(keyToPair) });
      setRows(out.results);
    } catch (e) { setError(e.message); setRows(null); }
  }

  return (
    <section className="compare" id="compare">
      <div className="compare-inner">
        <h2>Compare search algorithms</h2>
        <p className="sub">
          Run BFS, DFS, UCS, Greedy Best-First and A* on the same trip and see the difference.
          Using: <b>{objective === "km" ? "shortest distance" : "fastest route"}</b>
          {closed.length > 0 ? `, ${closed.length} road${closed.length === 1 ? "" : "s"} closed` : ", all roads open"}.
        </p>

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
          <button className="btn primary" onClick={run}>Compare</button>
        </div>
        {error && <p className="message error">{error}</p>}

        {rows && !rows.some((r) => r.found) && (
          <p className="message error">No road route exists between {start} and {goal}{closed.length > 0 && " with the closed roads"}. All five algorithms searched everything they could reach and found no path.</p>
        )}

        {rows && (
          <div className="table-wrap">
            <table className="compare-table">
              <thead><tr>
                <th>Algorithm</th><th>Result</th><th>Minutes</th><th>Km</th><th>Nodes expanded</th><th>Time (ms)</th><th>Route</th>
              </tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.method} className={r.optimal ? "best" : ""}>
                    <td><b>{r.method}</b><small>{NOTES[r.method]}</small></td>
                    <td>{!r.found ? <span className="badge wait">No path</span>
                         : r.optimal ? <span className="badge open">Optimal</span>
                         : <span className="badge wait">Not optimal</span>}</td>
                    <td>{r.minutes ?? "–"}</td>
                    <td>{r.km ?? "–"}</td>
                    <td>{r.expanded}</td>
                    <td>{r.time_ms}</td>
                    <td>{r.path ? r.path.join(" > ") : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}