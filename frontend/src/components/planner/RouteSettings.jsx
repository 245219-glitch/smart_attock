import { usePlanner } from "../../context/PlannerContext";
import { METHOD_HINTS, METHOD_NAMES, ORDERING_HINTS } from "../../lib/labels";

const METRICS = [["minutes", "Fastest", "least drive time"], ["km", "Shortest", "fewest km"]];

export default function RouteSettings({ setup }) {
  const { form, patch } = usePlanner();
  return (
    <fieldset className="field settings">
      <legend>Route settings</legend>

      <div className="seg" role="radiogroup" aria-label="Optimise for">
        {METRICS.map(([value, label, sub]) => (
          <label key={value} className={"seg-opt" + (form.metric === value ? " on" : "")}>
            <input type="radio" name="metric" value={value} checked={form.metric === value}
                   onChange={() => patch({ metric: value })} />
            <b>{label}</b><small>{sub}</small>
          </label>
        ))}
      </div>

      <div className="row two">
        <div className="field">
          <label htmlFor="method">Route search</label>
          <select id="method" value={form.method} onChange={(e) => patch({ method: e.target.value })}>
            {setup.methods.map((m) => <option key={m} value={m}>{METHOD_NAMES[m] || m}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="ordering">Stop ordering</label>
          <select id="ordering" value={form.ordering} onChange={(e) => patch({ ordering: e.target.value })}>
            {setup.orderings.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
          </select>
        </div>
      </div>
      <p className="hint">{METHOD_HINTS[form.method]} {ORDERING_HINTS[form.ordering]}</p>

      <div className="field">
        <label htmlFor="scorer">Rank places by</label>
        <select id="scorer" value={form.scorer} onChange={(e) => patch({ scorer: e.target.value })}>
          <option value="rules">Interest match</option>
          <option value="model" disabled={!setup.model?.available}>Learned model (synthetic data)</option>
        </select>
      </div>

      <label className="check">
        <input type="checkbox" checked={form.return_to_start}
               onChange={(e) => patch({ return_to_start: e.target.checked })} />
        <span>Include the drive back to {form.start || "the start"} in my hours</span>
      </label>
    </fieldset>
  );
}
