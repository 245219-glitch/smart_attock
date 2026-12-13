function pct(x) { return x == null ? "–" : (x * 100).toFixed(1) + "%"; }

function ModelCard({ model }) {
  if (!model?.available) return null;
  const t = model.test_metrics;
  const cm = t.confusion_matrix;
  return (
    <div className="model-card">
      <div className="model-head">
        <h3>The optional learned ranking</h3>
        <span className="synthetic">Trained on synthetic data</span>
      </div>
      <p>
        A <b>logistic regression</b> model predicts whether a visitor will like a place (rating 4 or 5) from
        which interests match, the place's tags, the visit length and the drive time. No real ratings exist yet, so it
        is trained on {model.rows.synthetic.toLocaleString()} <b>simulated</b> ratings
        {model.rows.real > 0 && <> plus {model.rows.real} real ones</>}. It shows the method works; it does not
        describe real visitors. Choose “Learned model” under Route settings to rank places with it.
      </p>
      <div className="model-grid">
        <dl className="model-metrics">
          <div><dt>Accuracy</dt><dd>{pct(t.accuracy)}</dd></div>
          <div><dt>Precision</dt><dd>{pct(t.precision)}</dd></div>
          <div><dt>Recall</dt><dd>{pct(t.recall)}</dd></div>
          <div><dt>F1</dt><dd>{pct(t.f1)}</dd></div>
        </dl>
        <table className="cm" aria-label="Confusion matrix on the test set">
          <thead><tr><th /><th>Predicted no</th><th>Predicted yes</th></tr></thead>
          <tbody>
            <tr><th>Actual no</th><td>{cm[0][0]}</td><td>{cm[0][1]}</td></tr>
            <tr><th>Actual yes</th><td>{cm[1][0]}</td><td>{cm[1][1]}</td></tr>
          </tbody>
        </table>
      </div>
      <p className="fine-inline">Held-out test set (20%, stratified). Scaling is fitted on the training set only.
        Baseline “any interest matches” F1: {pct(model.baselines?.any_interest_match_rule?.f1)}.</p>
    </div>
  );
}

export default function HowItWorks({ model }) {
  return (
    <section className="how" id="how">
      <div className="how-inner">
        <div className="how-head">
          <h2>How Smart Tourism decides</h2>
          <svg className="graph" viewBox="0 0 360 200" role="img" aria-label="A small road graph with a closed road and the cheapest route highlighted">
            <g stroke="rgba(255,255,255,.28)" strokeWidth="2" fill="none">
              <path d="M30 150 L110 60" /><path d="M30 150 L120 160" /><path d="M110 60 L200 90" />
              <path d="M120 160 L230 170" /><path d="M200 90 L290 40" />
              <path d="M200 90 L310 120" /><path d="M230 170 L310 120" />
            </g>
            <path d="M120 160 L200 90" stroke="#E4685A" strokeWidth="3" strokeDasharray="5 6" fill="none" />
            <path className="route" d="M30 150 L110 60 L200 90 L310 120" fill="none" stroke="#F0A21A" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            <g fill="#0B2530" stroke="#fff" strokeWidth="2">
              <circle cx="110" cy="60" r="8" /><circle cx="120" cy="160" r="8" /><circle cx="200" cy="90" r="8" />
              <circle cx="230" cy="170" r="8" /><circle cx="290" cy="40" r="8" />
            </g>
            <circle cx="30" cy="150" r="11" fill="#F0A21A" stroke="#fff" strokeWidth="2" />
            <circle cx="310" cy="120" r="11" fill="#1E6AA0" stroke="#fff" strokeWidth="2" />
          </svg>
        </div>
        <ol className="how-grid">
          <li><span className="step">1</span><h3>Roads become a weighted graph</h3>
            <p>Places, starting points and junctions are 40 nodes; 57 roads carry both drive minutes and km.
              You choose which to minimise, and any road can be closed as an obstacle.</p></li>
          <li><span className="step">2</span><h3>Search finds each drive</h3>
            <p>A* adds the cost so far to a straight-line estimate of what is left. The estimate is checked against
              exact costs for every pair of nodes and never overestimates, so A* returns the cheapest route. BFS,
              DFS, uniform-cost and greedy search can be chosen to compare.</p></li>
          <li><span className="step">3</span><h3>Opening hours decide the order</h3>
            <p>A branch-and-bound search tries visiting orders, keeps only stops that are open on arrival and still
              leave time to get home, and returns the plan that fits the most of what you enjoy, then the earliest
              finish. Unreachable places get a clear “no path” reason.</p></li>
        </ol>
        <ModelCard model={model} />
        <p className="fine">This is a prototype. Coordinates, opening hours and road times in the dataset are approximate
          estimates. Check them locally before you travel; some sites, such as Attock Fort and Tarbela Dam, may need
          permission to visit.</p>
      </div>
    </section>
  );
}
