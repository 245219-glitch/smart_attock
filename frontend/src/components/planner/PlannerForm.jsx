import { usePlanner } from "../../context/PlannerContext";
import { ErrorBox } from "../common/Status";
import InterestPicker from "./InterestPicker";
import PlacePicker from "./PlacePicker";
import RoadClosures from "./RoadClosures";
import RouteSettings from "./RouteSettings";
import TripBasics from "./TripBasics";

export default function PlannerForm({ setup, onPlanned }) {
  const { form, busy, error, build } = usePlanner();

  const submit = async (autoPick) => {
    const plan = await build({ autoPick });
    if (plan) onPlanned?.();
  };

  return (
    <form className="panel form" onSubmit={(e) => { e.preventDefault(); submit(false); }} noValidate>
      <h2>Your day</h2>
      <p className="form-sub">Where you start, how long you have and what you enjoy. The planner does the routing.</p>

      <TripBasics setup={setup} />
      <InterestPicker interests={setup.interests} />
      <PlacePicker places={setup.places} max={setup.max_places} />
      <RouteSettings setup={setup} />
      <RoadClosures roads={setup.roads} />

      <div className="actions">
        <button className="btn primary" type="submit" disabled={busy}>{busy ? "Planning…" : "Build my trip"}</button>
        <button className="btn ghost" type="button" disabled={busy || form.interests.length === 0}
                title={form.interests.length === 0 ? "Pick at least one interest first" : ""}
                onClick={() => submit(true)}>Choose places for me</button>
      </div>
      <ErrorBox>{error}</ErrorBox>
    </form>
  );
}
