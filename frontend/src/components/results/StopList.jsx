import { cap, duration } from "../../lib/format";

export default function StopList({ plan }) {
  return (
    <ol className="timeline">
      <li className="begin">
        <span className="num start">S</span>
        <strong>Leave {plan.start.name} at {plan.depart}</strong>
      </li>
      {plan.stops.map((stop) => (
        <li key={stop.name}>
          <div className="leg">
            {duration(stop.travel_minutes)} drive, {stop.travel_km} km{stop.via.length > 0 && ` via ${stop.via.join(", ")}`}
          </div>
          <article className="stop-card">
            <span className="num">{stop.order}</span>
            <h3>{stop.name}</h3>
            <p className="times">Arrive {stop.arrive}, leave {stop.leave}</p>
            {stop.wait_minutes > 0
              ? <span className="badge wait">Opens at {stop.opens}. You wait {duration(stop.wait_minutes)}.</span>
              : <span className="badge open">Open until {stop.closes}</span>}
            <p className="desc">{stop.description}</p>
            <div className="tags">
              {stop.tags.map((t) => <span key={t} className={stop.matched.includes(t) ? "tag match" : "tag"}>{cap(t)}</span>)}
            </div>
          </article>
        </li>
      ))}
      {plan.return_leg && (
        <li className="begin end">
          <div className="leg">
            {duration(plan.return_leg.travel_minutes)} drive home, {plan.return_leg.travel_km} km
            {plan.return_leg.route_names.length > 2 && ` via ${plan.return_leg.route_names.slice(1, -1).join(", ")}`}
          </div>
          <span className="num start">S</span>
          <strong>Back at {plan.start.name} at {plan.return_leg.arrive}</strong>
        </li>
      )}
    </ol>
  );
}
