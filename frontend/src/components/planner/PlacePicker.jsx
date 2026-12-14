import { useState } from "react";
import { usePlanner } from "../../context/PlannerContext";
import { cap } from "../../lib/format";
import { Icons } from "../common/Icons";

export default function PlacePicker({ places, max }) {
  const { form, toggleIn, patch } = usePlanner();
  const [filter, setFilter] = useState("");
  const full = form.places.length >= max;
  const query = filter.trim().toLowerCase();
  const shown = places.filter((p) => !query || (p.name + " " + p.tags.join(" ")).toLowerCase().includes(query));

  return (
    <fieldset className="field">
      <legend>Places to visit <span className="legend-count">{form.places.length} / {max}</span></legend>
      <p className="hint">Tick up to {max}. Leave them all empty and we will pick nearby places that match your interests.</p>
      <input className="filter" type="search" placeholder="Filter places or interests" value={filter}
             onChange={(e) => setFilter(e.target.value)} aria-label="Filter places" />
      <ul className="places">
        {shown.map((p) => {
          const Icon = Icons[p.tags[0]] || Icons.history;
          const on = form.places.includes(p.name);
          return (
            <li key={p.name}>
              <label className={"place" + (on ? " on" : "") + (full && !on ? " off" : "")}>
                <input type="checkbox" checked={on} disabled={full && !on} onChange={() => toggleIn("places", p.name)} />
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
      {form.places.length > 0 && (
        <button type="button" className="link-btn" onClick={() => patch({ places: [] })}>Clear selection</button>
      )}
    </fieldset>
  );
}
