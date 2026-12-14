// SearchPlayer - replays one route search step by step on the map.
import { useEffect, useMemo, useState } from "react";
import { api } from "../../api/client";
import { usePlanner } from "../../context/PlannerContext";
import { METHOD_NAMES, METHOD_RULES } from "../../lib/labels";
import { SelectField } from "../common/Field";
import { Icons } from "../common/Icons";
import { ErrorBox } from "../common/Status";
import TraceMap from "../map/TraceMap";

const SPEEDS = [{ value: "1200", label: "Slow" }, { value: "600", label: "Normal" }, { value: "250", label: "Fast" }];

export default function SearchPlayer({ setup }) {
  const { form } = usePlanner();
  const [start, setStart] = useState("Attock City");
  const [goal, setGoal] = useState("Golra Railway Museum");
  const [method, setMethod] = useState("A*");
  const [metric, setMetric] = useState("minutes");
  const [useClosures, setUseClosures] = useState(true);
  const [result, setResult] = useState(null);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState("600");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const steps = result?.steps || [];
  const last = steps.length - 1;
  const done = result !== null && index >= last;

  // cumulative visited set for the current frame
  const step = useMemo(() => {
    if (!steps.length) return null;
    const s = steps[Math.min(index, last)];
    return { ...s, visitedNodes: steps.slice(0, index + 1).map((x) => x.node) };
  }, [steps, index, last]);

  useEffect(() => {
    if (!playing) return undefined;
    if (index >= last) { setPlaying(false); return undefined; }
    const t = setTimeout(() => setIndex((i) => i + 1), Number(speed));
    return () => clearTimeout(t);
  }, [playing, index, last, speed]);

  async function run() {
    setBusy(true); setError(""); setPlaying(false);
    try {
      const out = await api.trace({ start, goal, method, metric, closed_roads: useClosures ? form.closed_roads : [] });
      setResult(out.result); setIndex(0); setPlaying(true);
    } catch (e) { setError(e.message); setResult(null); }
    finally { setBusy(false); }
  }

  const nodeOptions = [...setup.starts.map((s) => s.name), ...setup.places.map((p) => p.name)];
  const unit = metric === "minutes" ? "min" : "km";

  return (
    <div className="lab-split">
      <div className="lab-side">
        <div className="lab-controls">
          <SelectField id="tr-start" label="From" value={start} onChange={setStart} options={nodeOptions} />
          <SelectField id="tr-goal" label="To" value={goal} onChange={setGoal} options={nodeOptions} />
          <SelectField id="tr-method" label="Algorithm" value={method} onChange={setMethod}
                       options={setup.methods.map((m) => ({ value: m, label: METHOD_NAMES[m] }))} />
          <SelectField id="tr-metric" label="Cost" value={metric} onChange={setMetric}
                       options={[{ value: "minutes", label: "Fastest (minutes)" }, { value: "km", label: "Shortest (km)" }]} />
          <label className="check">
            <input type="checkbox" checked={useClosures} onChange={(e) => setUseClosures(e.target.checked)} />
            <span>Use the planner's road closures ({form.closed_roads.length})</span>
          </label>
          <button className="btn primary" onClick={run} disabled={busy || start === goal}>
            {busy ? "Searching…" : "Run the search"}
          </button>
          <ErrorBox>{error}</ErrorBox>
        </div>

        {result && (
          <div className="player">
            <div className="player-buttons">
              <button className="icon-btn" onClick={() => { setPlaying(false); setIndex(0); }} aria-label="Back to the start"><Icons.reset width="18" height="18" /></button>
              <button className="icon-btn" onClick={() => { setPlaying(false); setIndex((i) => Math.max(0, i - 1)); }} aria-label="Previous step"><Icons.prev width="18" height="18" /></button>
              <button className="icon-btn main" onClick={() => { if (done) setIndex(0); setPlaying((p) => !p); }} aria-label={playing ? "Pause" : "Play"}>
                {playing ? <Icons.pause width="20" height="20" /> : <Icons.play width="20" height="20" />}
              </button>
              <button className="icon-btn" onClick={() => { setPlaying(false); setIndex((i) => Math.min(last, i + 1)); }} aria-label="Next step"><Icons.next width="18" height="18" /></button>
              <select aria-label="Speed" value={speed} onChange={(e) => setSpeed(e.target.value)}>
                {SPEEDS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </div>
            <input type="range" min="0" max={Math.max(last, 0)} value={index} aria-label="Step"
                   onChange={(e) => { setPlaying(false); setIndex(Number(e.target.value)); }} />
            <p className="player-count">Step {Math.min(index + 1, steps.length)} of {steps.length}</p>

            {step && (
              <div className="step-card">
                <p className="step-rule">{METHOD_NAMES[method]} {METHOD_RULES[method]}.</p>
                <p className="step-now">
                  {step.goal_reached ? "Goal reached: " : "Expanding "}<b>{step.node}</b>
                  {method !== "BFS" && method !== "DFS" && <> · g = {step.g}, h = {step.h}, f = {step.f}</>}
                </p>
                <h4>Frontier now ({step.frontier.length}{step.frontier.length === 40 ? "+" : ""})</h4>
                {step.frontier.length === 0 ? <p className="hint">Empty.</p> : (
                  <table className="mini-table">
                    <thead><tr><th>Next</th><th>Node</th><th>g</th>{method !== "BFS" && method !== "DFS" && <><th>h</th><th>priority</th></>}</tr></thead>
                    <tbody>
                      {step.frontier.slice(0, 6).map((f, i) => (
                        <tr key={f.node}><td>{i + 1}</td><td>{f.node}</td><td>{f.g}</td>
                          {method !== "BFS" && method !== "DFS" && <><td>{f.h}</td><td>{f.priority}</td></>}</tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {done && (
              <p className={"status " + (result.found ? "ok" : "error")}>
                {result.found
                  ? <>Found a route costing <b>{result.cost} {unit}</b> ({result.minutes} min, {result.km} km) after
                      expanding {result.expanded} nodes in {result.time_ms} ms.</>
                  : <>No path: no open road connects {start} to {goal}. The search expanded every node it could
                      reach ({result.expanded}) and stopped.</>}
              </p>
            )}
          </div>
        )}
      </div>

      <TraceMap setup={setup} start={start} goal={goal} step={step} done={done} finalCoords={result?.coords || []} />
    </div>
  );
}
