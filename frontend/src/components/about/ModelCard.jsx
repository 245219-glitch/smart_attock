// ModelCard - the optional learned ranking, clearly labelled as synthetic.
function pct(x) { return x == null ? "–" : (x * 100).toFixed(1) + "%"; }

export default function ModelCard({ model }) {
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

