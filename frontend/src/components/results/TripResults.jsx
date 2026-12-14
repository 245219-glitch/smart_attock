import { usePlanner } from "../../context/PlannerContext";
import { METHOD_NAMES, METRIC_NAMES } from "../../lib/labels";
import { plural } from "../../lib/format";
import DayTimeline from "./DayTimeline";
import RatingStars from "./RatingStars";
import SaveTripForm from "./SaveTripForm";
import SearchDetails from "./SearchDetails";
import SkippedPlaces from "./SkippedPlaces";
import StopList from "./StopList";
import TripStats from "./TripStats";

export default function TripResults() {
  const { plan, saved, saveTrip, rate, lastRequest } = usePlanner();
  if (!plan) return null;
  const set = plan.settings;
  const empty = plan.stops.length === 0;

  return (
    <section className="results" id="results" aria-live="polite" key={JSON.stringify(lastRequest)}>
      <div className="results-head">
        <div>
          <h2>Your trip</h2>
          <p className="sub">{plan.summary.places_visited} of {plan.summary.places_requested} places fit your day,
            starting from {plan.start.name} at {plan.depart}.</p>
        </div>
        <SaveTripForm saved={saved} disabled={empty} onSave={saveTrip} />
      </div>

      <p className="settings-line">
        <span>{METHOD_NAMES[set.method]}</span>
        <span>{METRIC_NAMES[set.metric]}</span>
        <span>{set.ordering_label}</span>
        <span>{plural(set.closed_roads.length, "road")} closed</span>
        <span>{set.scorer === "model" ? "Learned ranking" : "Interest ranking"}</span>
      </p>

      <TripStats summary={plan.summary} />

      {empty ? (
        <div className="empty"><p>None of the chosen places fit. The reasons are below: try leaving earlier, allowing
          more hours, reopening a road or choosing other places.</p></div>
      ) : (
        <>
          <DayTimeline plan={plan} />
          <StopList plan={plan} />
        </>
      )}

      <SkippedPlaces skipped={plan.skipped} />

      {plan.suggestions.length > 0 && (
        <section className="block">
          <h3>You might also enjoy</h3>
          <ul>{plan.suggestions.map((i) => <li key={i.name}><strong>{i.name}</strong>: {i.description}</li>)}</ul>
        </section>
      )}

      {!empty && <SearchDetails plan={plan} />}
      {!empty && <RatingStars onRate={rate} />}
    </section>
  );
}
