import { usePlanner } from "../../context/PlannerContext";

export default function TripBasics({ setup }) {
  const { form, patch } = usePlanner();
  return (
    <>
      <div className="field">
        <label htmlFor="start">Where are you starting?</label>
        <select id="start" value={form.start} onChange={(e) => patch({ start: e.target.value })}>
          {setup.starts.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
        </select>
      </div>
      <div className="row">
        <div className="field">
          <label htmlFor="depart">Leaving at</label>
          <input id="depart" type="time" value={form.depart} required onChange={(e) => patch({ depart: e.target.value })} />
        </div>
        <div className="field grow">
          <label htmlFor="hours">Time available: <output>{form.hours} hours</output></label>
          <input id="hours" type="range" min="1" max="14" step="0.5" value={form.hours}
                 onChange={(e) => patch({ hours: e.target.value })} />
        </div>
      </div>
    </>
  );
}
