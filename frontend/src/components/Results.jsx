import { useState } from "react";
import { cap, duration, METHOD_NAMES, METRIC_NAMES } from "../api";
import { Icons } from "./Icons";

function Stat({ icon: Icon, label, value, sub }) {
  return (
    <div className="stat">
      <Icon width="20" height="20" />
      <div><dt>{label}</dt><dd>{value}{sub && <small>{sub}</small>}</dd></div>
    </div>
  );
}

function Rating({ onRate }) {
  const [hover, setHover] = useState(0);
  const [value, setValue] = useState(0);
  const [done, setDone] = useState(false);
  if (done) return <p className="thanks">Thanks! Ratings are stored as real training data for the model.</p>;
  return (
    <div className="rating">
      <span>How good is this plan?</span>
      <div onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" aria-label={`${n} star${n > 1 ? "s" : ""}`}
                  className={n <= (hover || value) ? "on" : ""}
                  onMouseEnter={() => setHover(n)}
                  onClick={async () => { setValue(n); await onRate(n); setDone(true); }}>
            <Icons.star width="22" height="22" />
          </button>
        ))}
      </div>
    </div>
  );
}

function skipKind(reason) {
  if (reason.startsWith("No path")) return "nopath";
  if (reason.startsWith("Closed on arrival")) return "closed";
  if (reason.startsWith("Too little time") || reason.startsWith("Not enough time")) return "time";
  return "other";
}

const SKIP_LABEL = { nopath: "No path", closed: "Closed", time: "No time", other: "Left out" };

export default function Results({ plan, onSave, onRate, saved }) {
  const s = plan.summary;
  const set = plan.settings;
  const [title, setTitle] = useState("");
  const algo = METHOD_NAMES[set.method] || set.method;

  return (
    <section className="results show" id="results" aria-live="polite">
      <div className="results-head">
        <div>
          <h2>Your trip</h2>
          <p className="sub">
            {s.places_visited} of {s.places_requested} places fit your day, starting from {plan.start.name} at {plan.depart}.
          </p>
        </div>
        <form className="save" onSubmit={(e) => { e.preventDefault(); onSave(title); }}>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Name this trip" maxLength={120} aria-label="Trip name" />
          <button className="btn primary small" type="submit" disabled={saved || plan.stops.length === 0}>
            <Icons.save width="16" height="16" />{saved ? "Saved" : "Save trip"}
          </button>
        </form>
      </div>

      <p className="settings-line">
        <span>{algo}</span><span>{METRIC_NAMES[set.metric]}</span>
        <span>{set.closed_roads.length} road{set.closed_roads.length === 1 ? "" : "s"} closed</span>
        <span>{set.scorer === "model" ? "Ranked by learned model" : "Ranked by interest match"}</span>
      </p>

      <dl className="stats">
        <Stat icon={Icons.flag} label={s.back_home ? "Back home by" : "Last stop ends"} value={s.finish} />
        <Stat icon={Icons.car} label="Driving" value={duration(s.travel_minutes)} sub={`${s.travel_km} km`} />
        <Stat icon={Icons.pin} label="At the places" value={duration(s.visit_minutes)} />
        <Stat icon={Icons.hourglass} label="Waiting" value={duration(s.wait_minutes)} />
      </dl>

      {plan.stops.length === 0 ? (
        <div className="empty"><p>None of the chosen places fit. See the reasons below: try leaving earlier,
          allowing more hours, reopening a road or choosing different places.</p></div>
      ) : (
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
              <div className="stop-card">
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
              </div>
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
      )}

      {plan.skipped.length > 0 && (
        <div className="block skipped">
          <h3>Left out of this plan</h3>
          <ul className="skip-list">
            {plan.skipped.map((i) => {
              const kind = skipKind(i.reason);
              return (
                <li key={i.name}>
                  <span className={"badge skip " + kind}>{SKIP_LABEL[kind]}</span>
                  <span><strong>{i.name}. </strong>{i.reason}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {plan.suggestions.length > 0 && (
        <div className="block">
          <h3>You might also enjoy</h3>
          <ul>{plan.suggestions.map((i) => <li key={i.name}><strong>{i.name}</strong>: {i.description}</li>)}</ul>
        </div>
      )}

      {plan.stops.length > 0 && (
        <details className="astar">
          <summary>How {algo} chose each drive ({s.nodes_explored} nodes expanded, {s.search_ms} ms of search)</summary>
          <div className="table-wrap">
            <table>
              <thead><tr>{["From", "To", "Route found", "Minutes", "Km", "Nodes expanded", "Time (ms)"].map((h) => <th key={h}>{h}</th>)}</tr></thead>
              <tbody>
                {plan.stops.map((st) => (
                  <tr key={st.name}>
                    <td>{st.route_names[0]}</td><td>{st.name}</td>
                    <td>{st.route_names.join(" › ")}</td><td>{st.travel_minutes}</td><td>{st.travel_km}</td>
                    <td>{st.explored}</td><td>{st.search_ms}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="hint">
            Route searches run: {s.route_searches}. The itinerary search explored {s.itineraries_explored} partial
            visiting order{s.itineraries_explored === 1 ? "" : "s"} (branch and bound) and kept the one that fits
            the most of what you enjoy, then the earliest finish. Total planning time {s.planning_ms} ms.
          </p>
        </details>
      )}

      {plan.stops.length > 0 && <Rating onRate={onRate} />}
    </section>
  );
}
