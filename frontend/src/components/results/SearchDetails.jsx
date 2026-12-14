import { METHOD_NAMES } from "../../lib/labels";

export default function SearchDetails({ plan }) {
  const s = plan.summary;
  const algo = METHOD_NAMES[plan.settings.method] || plan.settings.method;
  return (
    <details className="details">
      <summary>How the AI built this plan ({s.nodes_explored} nodes expanded, {s.planning_ms} ms in total)</summary>
      <div className="table-wrap">
        <table className="data-table">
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
        Each drive was found by {algo} ({s.route_searches} route searches, {s.search_ms} ms). The visiting order was
        chosen by <b>{plan.settings.ordering_label}</b>, which examined {s.itineraries_explored} candidates and kept
        the plan that fits the most of what you enjoy, then the earliest finish.
      </p>
    </details>
  );
}
