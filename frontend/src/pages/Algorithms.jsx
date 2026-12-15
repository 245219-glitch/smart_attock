import { PageHead } from "../components/Layout";
import HowItWorks from "../components/HowItWorks";

// Measured by backend/benchmark.py (1,260 cases, 6,300 searches). All roads open, fastest route.
const ROWS = [
  ["BFS", "Fewest roads", "No", "60.0%", "4.3%", "11.8"],
  ["DFS", "Most recently added", "No", "16.7%", "121.8%", "10.9"],
  ["UCS", "Lowest cost so far", "Yes", "100%", "0%", "11.4"],
  ["GBFS", "Lowest estimate to goal", "No", "66.7%", "4.1%", "4.1"],
  ["A*", "Lowest cost + estimate", "Yes", "100%", "0%", "9.8"],
];
const MODELS = [
  ["Baseline (mean)", "0.806", "0.990"],
  ["Linear Regression", "0.425", "0.540"],
  ["KNN (k = 15)", "0.440", "0.574"],
  ["Decision Tree (depth 8)", "0.435", "0.573"],
  ["ANN (32, 16)", "0.455", "0.572"],
];

export default function Algorithms() {
  return (
    <>
      <PageHead title="How it works" sub="The search algorithms, how they compare, and the rating model." />

      <section className="card-box">
        <div className="card-head"><h2>Benchmark: five algorithms</h2></div>
        <p className="muted small-text">Fastest route, all roads open, 30 reachable cases. Full results are in results/benchmark_summary.md.</p>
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
        <p className="muted small-text">On this 20-node map A* gave no consistent speed gain in milliseconds. Its advantage is fewer nodes: 7.5 against 11.3 for UCS when optimising distance.</p>
      </section>

      <section className="card-box">
        <div className="card-head"><h2>Rating model</h2></div>
        <p className="muted small-text">Estimates how a visitor would rate a plan from 1 to 5 stars. Trained on 3,000 <strong>simulated</strong> ratings, so it shows the pipeline works but says nothing yet about real visitors' taste.</p>
        <div className="table-wrap">
          <table className="data">
            <thead><tr><th>Model</th><th>Test MAE (stars)</th><th>Test RMSE (stars)</th></tr></thead>
            <tbody>{MODELS.map((r) => <tr key={r[0]} className={r[0].startsWith("Decision") ? "hl" : ""}>{r.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
        <p className="muted small-text">The Decision Tree was chosen on validation error, not test error.</p>
      </section>

      <HowItWorks />
    </>
  );
}