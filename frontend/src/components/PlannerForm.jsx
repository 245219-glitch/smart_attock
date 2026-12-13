import { useMemo, useState } from "react";
import { cap, METHOD_NAMES } from "../api";
import { Icons } from "./Icons";

const METHOD_HINTS = {
  "A*": "Optimal and guided by a straight-line estimate. Recommended.",
  UCS: "Optimal, but explores without any estimate.",
  GBFS: "Follows the estimate only. Fast, not always the best route.",
  BFS: "Fewest roads, ignores minutes and km.",
  DFS: "Takes the first route it finds. Usually a long one.",
};

export default function PlannerForm({ setup, state, setState, onSubmit, onAutoPick, onToggleRoad, busy, error }) {
  const { start, depart, hours, interests, places, method, metric, closed_roads, return_to_start, scorer } = state;
  const [filter, setFilter] = useState("");
  const patch = (p) => setState((s) => ({ ...s, ...p }));
  const toggle = (key, value) =>
    setState((s) => ({
      ...s,
      [key]: s[key].includes(value) ? s[key].filter((v) => v !== value) : [...s[key], value],
    }));

  const roadsById = useMemo(() => Object.fromEntries(setup.roads.map((r) => [r.id, r])), [setup]);
  const defaults = useMemo(() => setup.roads.filter((r) => r.closed).map((r) => r.id), [setup]);
  const openRoads = setup.roads.filter((r) => !closed_roads.includes(r.id));
  const full = places.length >= setup.max_places;
  const shown = setup.places.filter((p) =>
    !filter || (p.name + " " + p.tags.join(" ")).toLowerCase().includes(filter.toLowerCase()));

  return (
    <form className="panel form" onSubmit={(e) => { e.preventDefault(); onSubmit(); }} noValidate>
      <h2>Plan your day</h2>
      <p className="form-sub">Choose where you start, how long you have and what you enjoy. The planner does the routing.</p>

      <div className="field">
        <label htmlFor="start">Where are you starting?</label>
        <select id="start" value={start} onChange={(e) => patch({ start: e.target.value })}>
          {setup.starts.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
        </select>
      </div>

      <div className="row">
        <div className="field">
          <label htmlFor="depart">Leaving at</label>
          <input id="depart" type="time" value={depart} required onChange={(e) => patch({ depart: e.target.value })} />
        </div>
        <div className="field grow">
          <label htmlFor="hours">Time available: <output>{hours} hours</output></label>
          <input id="hours" type="range" min="1" max="14" step="0.5" value={hours}
                 onChange={(e) => patch({ hours: e.target.value })} />
        </div>
      </div>

      <fieldset className="field">
        <legend>What do you enjoy?</legend>
        <div className="chips">
          {setup.interests.map((i) => {
            const Icon = Icons[i] || Icons.spark;
            return (
              <label key={i} className="chip">
                <input type="checkbox" checked={interests.includes(i)} onChange={() => toggle("interests", i)} />
                <span><Icon width="16" height="16" />{cap(i)}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="field settings">
        <legend>Route settings</legend>

        <div className="seg" role="radiogroup" aria-label="Optimise for">
          {[["minutes", "Fastest", "least drive time"], ["km", "Shortest", "fewest km"]].map(([v, label, sub]) => (
            <label key={v} className={"seg-opt" + (metric === v ? " on" : "")}>
              <input type="radio" name="metric" value={v} checked={metric === v} onChange={() => patch({ metric: v })} />
              <b>{label}</b><small>{sub}</small>
            </label>
          ))}
        </div>

        <div className="row two">
          <div className="field">
            <label htmlFor="method">Search algorithm</label>
            <select id="method" value={method} onChange={(e) => patch({ method: e.target.value })}>
              {setup.methods.map((m) => <option key={m} value={m}>{METHOD_NAMES[m] || m}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="scorer">Rank places by</label>
            <select id="scorer" value={scorer} onChange={(e) => patch({ scorer: e.target.value })}>
              <option value="rules">Interest match</option>
              <option value="model" disabled={!setup.model?.available}>Learned model (synthetic)</option>
            </select>
          </div>
        </div>
        <p className="hint">{METHOD_HINTS[method]}</p>

        <label className="check">
          <input type="checkbox" checked={return_to_start} onChange={(e) => patch({ return_to_start: e.target.checked })} />
          <span>Include the drive back to {start || "the start"} in my hours</span>
        </label>
      </fieldset>

      <fieldset className="field">
        <legend>Road closures <span className="legend-count">{closed_roads.length} closed</span></legend>
        <p className="hint">Closed roads are treated as obstacles. Click a road on the map, or pick one here.</p>
        {closed_roads.length > 0 && (
          <ul className="closures">
            {closed_roads.map((id) => {
              const r = roadsById[id];
              if (!r) return null;
              return (
                <li key={id}>
                  <Icons.block width="16" height="16" />
                  <span><b>{r.a} – {r.b}</b>{r.reason && <small>{r.reason}</small>}</span>
                  <button type="button" className="link-btn" onClick={() => onToggleRoad(id)}>Reopen</button>
                </li>
              );
            })}
          </ul>
        )}
        <div className="closure-actions">
          <select aria-label="Close a road" value="" onChange={(e) => e.target.value && onToggleRoad(Number(e.target.value))}>
            <option value="">Close a road…</option>
            {openRoads.map((r) => <option key={r.id} value={r.id}>{r.a} – {r.b} ({r.km} km)</option>)}
          </select>
          <button type="button" className="btn ghost small" onClick={() => patch({ closed_roads: defaults })}>Reset</button>
        </div>
      </fieldset>

      <fieldset className="field">
        <legend>Places to visit <span className="legend-count">{places.length} / {setup.max_places}</span></legend>
        <p className="hint">Tick up to {setup.max_places}. Leave them all empty and we will choose nearby places that match your interests.</p>
        <input className="filter" type="search" placeholder="Filter places or interests" value={filter}
               onChange={(e) => setFilter(e.target.value)} aria-label="Filter places" />
        <ul className="places scroll">
          {shown.map((p) => {
            const Icon = Icons[p.tags[0]] || Icons.history;
            const on = places.includes(p.name);
            return (
              <li key={p.name}>
                <label className={"place" + (on ? " on" : "") + (full && !on ? " off" : "")}>
                  <input type="checkbox" checked={on} disabled={full && !on} onChange={() => toggle("places", p.name)} />
                  <span className={"pthumb " + p.tags[0]} aria-hidden="true"><Icon /></span>
                  <span className="pinfo">
                    <b>{p.name}</b>
                    <small>{p.open} to {p.close}, about {p.visit_minutes} min</small>
                    <span className="tags">{p.tags.map((t) => <span key={t} className="tag">{cap(t)}</span>)}</span>
                  </span>
                  <span className="box" />
                </label>
              </li>
            );
          })}
          {shown.length === 0 && <li className="hint">No place matches “{filter}”.</li>}
        </ul>
        {places.length > 0 && (
          <button type="button" className="link-btn" onClick={() => patch({ places: [] })}>Clear selection</button>
        )}
      </fieldset>

      <div className="actions">
        <button className="btn primary" type="submit" disabled={busy}>{busy ? "Routing…" : "Build my trip"}</button>
        <button className="btn ghost" type="button" disabled={busy || interests.length === 0} onClick={onAutoPick}
                title={interests.length === 0 ? "Pick at least one interest first" : ""}>Choose places for me</button>
      </div>
      <p className={"message" + (error ? " error" : "")} role="status" aria-live="polite">{error}</p>
    </form>
  );
}
