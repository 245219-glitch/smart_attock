import { useState } from "react";
import { cap, roadKey } from "../api";
import { Icons } from "./Icons";

export default function PlannerForm({ setup, state, setState, onSubmit, onAutoPick, busy, error }) {
  const { start, depart, hours, interests, places, objective, closed } = state;
  const [q, setQ] = useState("");
  const MAX = 8;                                   // the planner tries every order of up to 8 places
  const shown = setup.places.filter((p) => (p.name + " " + p.tags.join(" ")).toLowerCase().includes(q.trim().toLowerCase()));
  const patch = (p) => setState((s) => ({ ...s, ...p }));
  const toggle = (key, value) =>
    setState((s) => ({
      ...s,
      [key]: s[key].includes(value) ? s[key].filter((v) => v !== value) : [...s[key], value],
    }));

  return (
    <form className="panel form" onSubmit={(e) => { e.preventDefault(); onSubmit(); }} noValidate>
      <h2>Plan your day</h2>
      <p className="form-sub">Four quick choices, then we do the routing.</p>

      <div className="field">
        <label htmlFor="start">Where are you starting?</label>
        <select id="start" value={start} onChange={(e) => patch({ start: e.target.value })}>
          {setup.starts.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
        </select>
      </div>

      <div className="row">
        <div className="field">
          <label htmlFor="depart">Leaving at</label>
          <input id="depart" type="time" value={depart} onChange={(e) => patch({ depart: e.target.value })} />
        </div>
        <div className="field grow">
          <label htmlFor="hours">Time available: <output>{hours} hours</output></label>
          <input id="hours" type="range" min="2" max="12" step="0.5" value={hours}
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

      <fieldset className="field">
        <legend>Places to visit <span className="legend-count">{places.length} selected</span></legend>
        <p className="hint">Tick up to {MAX}. Leave them all empty and we will choose up to {MAX} places that match your interests.</p>
        <input className="place-search" type="search" placeholder="Search places or interests" aria-label="Search places"
               value={q} onChange={(e) => setQ(e.target.value)} />
        <ul className="places">
          {shown.length === 0 && <li className="hint">No place matches “{q}”.</li>}
          {shown.map((p) => {
            const Icon = Icons[p.tags[0]] || Icons.history;
            return (
              <li key={p.name}>
                <label className={"place" + (places.includes(p.name) ? " on" : "")}>
                  <input type="checkbox" checked={places.includes(p.name)} disabled={!places.includes(p.name) && places.length >= MAX} onChange={() => toggle("places", p.name)} />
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
        </ul>
      </fieldset>


      <fieldset className="field">
        <legend>Route priority</legend>
        <div className="seg">
          {setup.objectives.map((o) => (
            <label key={o.value} className={objective === o.value ? "on" : ""}>
              <input type="radio" name="objective" value={o.value} checked={objective === o.value}
                     onChange={() => patch({ objective: o.value })} />
              <b>{o.label}</b><small>{o.hint}</small>
            </label>
          ))}
        </div>
      </fieldset>

      <details className="closures">
        <summary>Road closures <span className="legend-count">{closed.length} closed</span></summary>
        <p className="hint">Close a road to test the planner. It must find another way, or leave the place out if no route exists.</p>
        <ul className="roads">
          {setup.roads.map((r) => {
            const key = roadKey(r);
            return (
              <li key={key}>
                <label className={closed.includes(key) ? "shut" : ""}>
                  <input type="checkbox" checked={closed.includes(key)} onChange={() => toggle("closed", key)} />
                  <span>{r.a} ↔ {r.b}</span>
                  <small>{r.minutes} min · {r.km} km</small>
                </label>
              </li>
            );
          })}
        </ul>
        {closed.length > 0 && (
          <button type="button" className="btn ghost small" onClick={() => patch({ closed: [] })}>Reopen all roads</button>
        )}
      </details>

      <div className="actions">
        <button className="btn primary" type="submit" disabled={busy}>{busy ? "Routing…" : "Build my trip"}</button>
        <button className="btn ghost" type="button" disabled={busy} onClick={onAutoPick}>Choose places for me</button>
      </div>
      <p className={"message" + (error ? " error" : "")} role="status" aria-live="polite">{error}</p>
    </form>
  );
}