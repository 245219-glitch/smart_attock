import { useMemo } from "react";
import { usePlanner } from "../../context/PlannerContext";
import { Icons } from "../common/Icons";

export default function RoadClosures({ roads }) {
  const { form, toggleRoad, resetClosures } = usePlanner();
  const byId = useMemo(() => Object.fromEntries(roads.map((r) => [r.id, r])), [roads]);
  const open = roads.filter((r) => !form.closed_roads.includes(r.id));

  return (
    <fieldset className="field">
      <legend>Road closures <span className="legend-count">{form.closed_roads.length} closed</span></legend>
      <p className="hint">Closed roads are obstacles the search must avoid. Click a road on the map, or pick one here.</p>
      {form.closed_roads.length > 0 && (
        <ul className="closures">
          {form.closed_roads.map((id) => byId[id] && (
            <li key={id}>
              <Icons.block width="16" height="16" />
              <span><b>{byId[id].a} – {byId[id].b}</b>{byId[id].reason && <small>{byId[id].reason}</small>}</span>
              <button type="button" className="link-btn" onClick={() => toggleRoad(id)}>Reopen</button>
            </li>
          ))}
        </ul>
      )}
      <div className="closure-actions">
        <select aria-label="Close a road" value=""
                onChange={(e) => e.target.value && toggleRoad(Number(e.target.value))}>
          <option value="">Close a road…</option>
          {open.map((r) => <option key={r.id} value={r.id}>{r.a} – {r.b} ({r.km} km)</option>)}
        </select>
        <button type="button" className="btn ghost small" onClick={resetClosures}>Reset</button>
      </div>
    </fieldset>
  );
}
