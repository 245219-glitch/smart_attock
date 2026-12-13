import { useState } from "react";
import { cap, duration } from "../api";
import { Icons } from "./Icons";

function Stat({ icon: Icon, label, value }) {
  return (
    <div className="stat">
      <Icon width="20" height="20" />
      <div><dt>{label}</dt><dd>{value}</dd></div>
    </div>
  );
}

function Rating({ onRate }) {
  const [hover, setHover] = useState(0);
  const [value, setValue] = useState(0);
  const [done, setDone] = useState(false);
  if (done) return <p className="thanks">Thanks! Your rating helps improve future plans.</p>;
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

export default function Results({ plan, onSave, onRate, saved }) {
  const s = plan.summary;
  const [title, setTitle] = useState("");

  return (
    <section className="results show" id="results" aria-live="polite">
      <div className="results-head">
        <div>
          <h2>Your trip</h2>
          <p className="sub">
            {s.places_visited} of {s.places_requested} places fit your day, starting from {plan.start.name} at {plan.depart}.
            {" "}Route priority: {s.objective === "km" ? "shortest distance" : "fastest"}
            {s.closed_roads > 0 && `, ${s.closed_roads} road${s.closed_roads === 1 ? "" : "s"} closed`}.
          </p>
          {plan.predicted_rating && (
            <p className="model-chip" title="Estimated by a machine-learning model. It was trained on simulated ratings, so treat it as a demo, not a promise.">
              <Icons.spark width="16" height="16" />
              Model estimate: <b>{plan.predicted_rating.value} / 5</b>
              <small>{plan.predicted_rating.model}, trained on simulated ratings</small>
            </p>
          )}
        </div>
        <form className="save" onSubmit={(e) => { e.preventDefault(); onSave(title); }}>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Name this trip" maxLength={120} aria-label="Trip name" />
          <button className="btn primary small" type="submit" disabled={saved || plan.stops.length === 0}>
            <Icons.save width="16" height="16" />{saved ? "Saved" : "Save trip"}
          </button>
        </form>
      </div>

      <dl className="stats">
        <Stat icon={Icons.flag} label="Back by" value={s.finish} />
        <Stat icon={Icons.car} label="Driving" value={duration(s.travel_minutes)} />
        <Stat icon={Icons.route} label="Distance" value={`${s.total_km} km`} />
        <Stat icon={Icons.pin} label="At the places" value={duration(s.visit_minutes)} />
        <Stat icon={Icons.hourglass} label="Waiting" value={duration(s.wait_minutes)} />
      </dl>

      {plan.stops.length === 0 ? (
        <div className="empty"><p>None of the chosen places fit. Try leaving earlier, allowing more hours or choosing different places.</p></div>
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
        </ol>
      )}

      {plan.skipped.length > 0 && (
        <div className="block skipped">
          <h3>Left out of this plan</h3>
          <ul>{plan.skipped.map((i) => <li key={i.name}><strong>{i.name}: </strong>{i.reason}</li>)}</ul>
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
          <summary>How A* chose each drive ({s.nodes_explored} nodes explored in total)</summary>
          <div className="table-wrap">
            <table>
              <thead><tr>{["From", "To", "Route found", "Minutes", "Nodes explored"].map((h) => <th key={h}>{h}</th>)}</tr></thead>
              <tbody>
                {plan.stops.map((st) => (
                  <tr key={st.name}>
                    <td>{st.route_names[0]}</td><td>{st.name}</td>
                    <td>{st.route_names.join(" > ")}</td><td>{st.travel_minutes}</td><td>{st.explored}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="hint">
            The planner tried {s.orders_tried} visiting order{s.orders_tried === 1 ? "" : "s"} and kept the one that fits the most of what you enjoy in the least time.
          </p>
        </details>
      )}

      {plan.stops.length > 0 && <Rating onRate={onRate} />}
    </section>
  );
}