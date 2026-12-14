import { duration, plural } from "../../lib/format";
import { useSetup } from "../../context/SetupContext";
import { Icons } from "../common/Icons";
import PlaceArt from "../common/PlaceArt";

export default function TripCard({ trip, onOpen, onDelete }) {
  const { setup } = useSetup();
  const first = setup?.places.find((p) => p.name === trip.stops[0]);
  return (
    <li className="trip-card reveal">
      <div className="trip-banner"><PlaceArt tag={first?.tags[0] || "nature"} name={trip.title} /></div>
      <h3>{trip.title}</h3>
      <p className="meta">
        <Icons.route width="15" height="15" />{trip.start} → {plural(trip.stops.length, "stop")}
        <span className="dotsep" /><Icons.clock width="15" height="15" />{duration(trip.summary.total_minutes || 0)}
      </p>
      <p className="stoplist">{trip.stops.join(" · ") || "No stops"}</p>
      <p className="trip-date">Saved {new Date(trip.created_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</p>
      <div className="trip-actions">
        <button className="btn ghost small" onClick={() => onOpen(trip.id)}>Open in planner</button>
        <button className="icon-btn danger" aria-label={`Delete ${trip.title}`} onClick={() => onDelete(trip.id)}>
          <Icons.trash width="18" height="18" />
        </button>
      </div>
    </li>
  );
}
