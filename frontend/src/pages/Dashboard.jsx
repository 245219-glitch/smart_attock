import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, duration } from "../api";
import { PageHead } from "../components/Layout";

// Measured by backend/benchmark.py: all roads open, fastest route, 30 reachable cases.
const BENCH = [
  { name: "BFS", optimal: 60.0, nodes: 11.8 },
  { name: "DFS", optimal: 16.7, nodes: 10.9 },
  { name: "UCS", optimal: 100, nodes: 11.4 },
  { name: "GBFS", optimal: 66.7, nodes: 4.1 },
  { name: "A*", optimal: 100, nodes: 9.8 },
];

function Kpi({ label, value, hint, tone }) {
  return (
    <div className={"kpi" + (tone ? " " + tone : "")}>
      <span className="kpi-label">{label}</span>
      <strong className="kpi-value">{value}</strong>
      {hint && <span className="kpi-hint">{hint}</span>}
    </div>
  );
}

export default function Dashboard({ onOpenTrip, trips }) {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.stats().then(setStats).catch(() => setError("Could not load the dashboard numbers. Is the Flask server running on port 5000?"));
  }, [trips.length]);

  if (error) return <><PageHead title="Dashboard" /><p className="message error">{error}</p></>;
  if (!stats) return <><PageHead title="Dashboard" /><p className="muted">Loading…</p></>;

  const maxDist = Math.max(1, ...Object.values(stats.rating_dist));

  return (
    <>
      <PageHead title="Dashboard" sub="A quick look at your data, saved trips and how the search algorithms compare.">
        <Link to="/planner" className="btn primary small">Plan a new trip</Link>
      </PageHead>

      <section className="kpis" aria-label="Key numbers">
        <Kpi label="Places" value={stats.places} hint={`${stats.nodes} map points`} />
        <Kpi label="Roads" value={stats.roads} hint="in the road graph" />
        <Kpi label="Saved trips" value={stats.trips} hint={stats.avg_minutes ? `avg ${duration(stats.avg_minutes)}, ${stats.avg_km} km` : "none yet"} />
        <Kpi label="Average rating" value={stats.rating_avg ? `${stats.rating_avg} / 5` : "–"} hint={`${stats.feedback} rating${stats.feedback === 1 ? "" : "s"}`} tone="gold" />
        <Kpi label="Rating model" value={stats.model ? stats.model.name : "Not trained"} hint={stats.model ? `trained on ${stats.model.data} ratings` : "run python -m ml.train"} tone="blue" />
      </section>

      <div className="dash-grid">
        <section className="card-box">
          <div className="card-head"><h2>Recent trips</h2><Link to="/trips">See all</Link></div>
          {stats.recent.length === 0 ? (
            <div className="empty-mini">
              <p>No saved trips yet.</p>
              <Link to="/planner" className="btn ghost small">Build your first plan</Link>
            </div>
          ) : (
            <ul className="recent">
              {stats.recent.map((t) => (
                <li key={t.id}>
                  <div>
                    <strong>{t.title}</strong>
                    <span>{t.start} → {t.stops.length} stop{t.stops.length === 1 ? "" : "s"} · {duration(t.summary.total_minutes)} · {t.summary.total_km} km</span>
                  </div>
                  <button className="btn ghost small" onClick={() => onOpenTrip(t.id)}>Open</button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card-box">
          <div className="card-head"><h2>Visitor ratings</h2></div>
          {stats.feedback === 0 ? (
            <div className="empty-mini"><p>Ratings appear here after you rate a plan on the planner page.</p></div>
          ) : (
            <div className="bars" role="img" aria-label="Number of ratings for each star value">
              {[5, 4, 3, 2, 1].map((n) => (
                <div className="bar-row" key={n}>
                  <span>{n} ★</span>
                  <div className="bar-track"><div className="bar-fill" style={{ width: `${(stats.rating_dist[n] / maxDist) * 100}%` }} /></div>
                  <b>{stats.rating_dist[n]}</b>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card-box wide">
          <div className="card-head"><h2>Search algorithms at a glance</h2><Link to="/algorithms">How it works</Link></div>
          <p className="muted small-text">Share of routes that were the best possible (fastest route, all roads open, from backend/benchmark.py).</p>
          <div className="bars">
            {BENCH.map((b) => (
              <div className="bar-row" key={b.name}>
                <span>{b.name}</span>
                <div className="bar-track"><div className={"bar-fill" + (b.optimal === 100 ? " good" : "")} style={{ width: `${b.optimal}%` }} /></div>
                <b>{b.optimal}%</b>
              </div>
            ))}
          </div>
          <p className="muted small-text">UCS and A* always find the best route. A* expands fewer nodes than UCS when optimising distance.</p>
        </section>
      </div>
    </>
  );
}