import { duration } from "../../lib/format";
import { Icons } from "../common/Icons";

function Stat({ icon: Icon, label, value, sub }) {
  return (
    <div className="stat">
      <Icon width="20" height="20" />
      <div><dt>{label}</dt><dd>{value}{sub && <small>{sub}</small>}</dd></div>
    </div>
  );
}

export default function TripStats({ summary: s }) {
  return (
    <dl className="stats">
      <Stat icon={Icons.flag} label={s.back_home ? "Back home by" : "Last stop ends"} value={s.finish} />
      <Stat icon={Icons.car} label="Driving" value={duration(s.travel_minutes)} sub={`${s.travel_km} km`} />
      <Stat icon={Icons.pin} label="At the places" value={duration(s.visit_minutes)} sub={`${s.places_visited} of ${s.places_requested} places`} />
      <Stat icon={Icons.hourglass} label="Waiting" value={duration(s.wait_minutes)} />
    </dl>
  );
}
