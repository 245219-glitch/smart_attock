import { usePlanner } from "../../context/PlannerContext";
import { cap } from "../../lib/format";
import { Icons } from "../common/Icons";

export default function InterestPicker({ interests }) {
  const { form, toggleIn } = usePlanner();
  return (
    <fieldset className="field">
      <legend>What do you enjoy?</legend>
      <div className="chips">
        {interests.map((i) => {
          const Icon = Icons[i] || Icons.spark;
          return (
            <label key={i} className="chip">
              <input type="checkbox" checked={form.interests.includes(i)} onChange={() => toggleIn("interests", i)} />
              <span><Icon width="16" height="16" />{cap(i)}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
