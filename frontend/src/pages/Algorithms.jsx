import { PageHead } from "../components/Layout";
import HowItWorks from "../components/HowItWorks";

// Measured by backend/benchmark.py (4,200 cases, 21,000 searches, 25 places). All roads open, fastest route.
const ROWS = [
  ["BFS", "Fewest roads", "No", "38.0%", "15.5%", "24.8"],
  ["DFS", "Most recently added", "No", "8.0%", "492.1%", "23.1"],
  ["UCS", "Lowest cost so far", "Yes", "100%", "0%", "23.5"],
  ["GBFS", "Lowest estimate to goal", "No", "42.0%", "11.5%", "5.1"],
  ["A*", "Lowest cost + estimate", "Yes", "100%", "0%", "19.7"],
];
const MODELS = [
  ["Baseline (mean)", "0.846", "1.034"],
  ["Linear Regression", "0.460", "0.578"],
  ["KNN (k = 25)", "0.476", "0.606"],
  ["Decision Tree (depth 5)", "0.461", "0.613"],
  ["ANN (32, 16)", "0.463", "0.574"],
];

export default function Algorithms() {
  return (
    <>
      <PageHead title="How it works" sub="The search algorithms, how they compare, and the rating model." />

      <section className="card-box">
        <div className="card-head"><h2>Benchmark: five algorithms</h2></div>
        <p className="muted small-text">Fastest route, all roads open, 100 reachable cases. Full results are in results/benchmark_summary.md.</p>
        <div className="table-wrap">
          <table className="data">
            <thead><tr><th>Algorithm</th><th>Picks the path with</th><th>Optimal by design</th><th>Optimal in tests</th><th>Avg extra cost</th><th>Avg nodes expanded</th></tr></thead>
            <tbody>
              {ROWS.map((r) => (
                <tr key={r[0]} className={r[0] === "A*" ? "hl" : ""}>{r.map((c, i) => <td key={i}>{c}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted small-text">A* expands fewer nodes than UCS: 19.7 against 23.5 for the fastest route and 14.6 against 22.4 for the shortest route. On this map it is also a little quicker (about the same for the fastest route, 0.19 against 0.26 ms for the shortest), though the gap is small and depends on the computer.</p>
      </section>

      <section className="card-box">
        <div className="card-head"><h2>Rating model</h2></div>
        <p className="muted small-text">Estimates how a visitor would rate a plan from 1 to 5 stars. Trained on 3,000 <strong>simulated</strong> ratings, so it shows the pipeline works but says nothing yet about real visitors' taste.</p>
        <div className="table-wrap">
          <table className="data">
            <thead><tr><th>Model</th><th>Test MAE (stars)</th><th>Test RMSE (stars)</th></tr></thead>
            <tbody>{MODELS.map((r) => <tr key={r[0]} className={r[0].startsWith("ANN") ? "hl" : ""}>{r.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
        <p className="muted small-text">The ANN was chosen on validation error, not test error. All four models are close, so the choice matters little.</p>
      </section>

      <HowItWorks />
    </>
  );
}