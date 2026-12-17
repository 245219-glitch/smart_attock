import { useEffect, useState } from "react";
import { api, keyToPair } from "../api";
import { Choice, PageHead } from "../components/Layout";
import Replay from "../components/Replay";
import { useI18n } from "../i18n";

function Bars({ rows, value, max, format, good }) {
  return (
    <ul className="bars">
      {rows.map((r) => (
        <li key={r.method}><bdi>{r.method}</bdi><span className="track"><i className={good(r) ? "good" : ""} style={{ inlineSize: `${(value(r) / max) * 100}%` }} /></span><b>{format(value(r))}</b></li>
      ))}
    </ul>
  );
}

function Compare({ setup, closed, startWith }) {
  const { t, name, error, route } = useI18n();
  const [start, setStart] = useState("Attock City");
  const [goal, setGoal] = useState("Taxila Museum");
  const [objective, setObjective] = useState(startWith);
  const [method, setMethod] = useState("A*");
  const [run, setRun] = useState(null);
  const [problem, setProblem] = useState(null);

  async function go() {
    try { const r = await api.compare(start, goal, { objective, closed_roads: closed.map(keyToPair) }); setRun({ ...r, objective, closed }); setProblem(null); }
    catch (e) { setProblem(e); }
  }
  useEffect(() => { go(); }, []);          // show something straight away
  const result = run?.results.find((r) => r.method === method) || null;

  return (
    <>
      <form className="lab-form" onSubmit={(e) => { e.preventDefault(); go(); }}>
        <label>{t("home.from")}<select value={start} onChange={(e) => setStart(e.target.value)}>{setup.starts.map((s) => <option key={s.name} value={s.name}>{name(s.name)}</option>)}</select></label>
        <label>{t("home.to")}<select value={goal} onChange={(e) => setGoal(e.target.value)}>{setup.places.map((p) => <option key={p.name} value={p.name}>{name(p.name)}</option>)}</select></label>
        <label>{t("lab.priority")}<select value={objective} onChange={(e) => setObjective(e.target.value)}><option value="minutes">{t("plan.fast")}</option><option value="km">{t("plan.short")}</option></select></label>
        <button className="btn primary">{t("lab.run")}</button>
      </form>
      {closed.length > 0 && <p className="note">{t("lab.closed", { n: closed.length })}</p>}
      {problem && <p className="message">{error(problem)}</p>}

      <div className="stage inset">
        <div className="stage-pick">
          <Choice name={t("lab.pick")} value={method} onChange={setMethod} options={setup.methods.map((m) => ({ value: m, label: <bdi dir="ltr">{m}</bdi> }))} />
          <p>{t(`algo.${method}`)}</p>
        </div>
        <Replay setup={setup} result={result} start={run?.start} goal={run?.goal} closed={run?.closed} objective={run?.objective} />
      </div>

      {run && (
        <div className="table-wrap" tabIndex={0} role="region" aria-label={t("lab.title")}>
          <table>
            <thead><tr><th>{t("lab.algo")}</th><th>{t("lab.result")}</th><th>{t("res.minutes")}</th><th>{t("res.distance")}</th><th>{t("res.nodes")}</th><th>{t("lab.time")}</th><th>{t("lab.route")}</th></tr></thead>
            <tbody>
              {run.results.map((r) => (
                <tr key={r.method} className={r.method === method ? "hl" : ""}>
                  <th scope="row"><bdi>{r.method}</bdi></th>
                  <td><span className={"verdict" + (r.optimal ? " good" : "")}>{t(!r.found ? "lab.noPath" : r.optimal ? "lab.best" : "lab.notBest")}</span></td>
                  <td>{r.minutes ?? "–"}</td><td>{r.km ?? "–"}</td><td>{r.expanded}</td><td>{r.time_ms}</td><td className="long">{r.path ? route(r.path) : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export default function Lab({ setup, closed, objective }) {
  const { t } = useI18n();
  const [data, setData] = useState(null);
  const [stats, setStats] = useState(null);
  const [which, setWhich] = useState("minutes");
  useEffect(() => {
    api.results().then(setData).catch(() => setData({}));
    api.stats().then(setStats).catch(() => {});
  }, []);
  const bench = data?.benchmark, ml = data?.ml;
  const rows = bench?.open[which];

  return (
    <div className="page">
      <PageHead title={t("lab.title")} sub={t("lab.sub")} />
      <Compare setup={setup} closed={closed} startWith={objective} />

      {data && (!bench || !ml) && <p className="note">{t("lab.noResults")}</p>}
      {rows && (
        <section>
          <h2>{t("lab.bench")}</h2>
          <p>{t("lab.benchText", { cases: rows[0].cases, searches: bench.searches.toLocaleString("en") })}</p>
          <Choice name={t("plan.priority")} value={which} onChange={setWhich} options={[{ value: "minutes", label: t("plan.fast") }, { value: "km", label: t("plan.short") }]} />
          <div className="charts">
            <div><h3>{t("lab.optimal")}</h3><Bars rows={rows} value={(r) => r.optimal_pct} max={100} format={(v) => `${v}%`} good={(r) => r.optimal_pct === 100} /></div>
            <div><h3>{t("lab.expanded")}</h3><Bars rows={rows} value={(r) => r.expanded} max={Math.max(...rows.map((r) => r.expanded))} format={(v) => v} good={(r) => r.optimal_pct === 100} /></div>
          </div>
        </section>
      )}
      {ml && (
        <section>
          <h2>{t("lab.model")}</h2>
          <p>{t("lab.modelText", { rows: (ml.sizes.train + ml.sizes.val + ml.sizes.test).toLocaleString("en") })}</p>
          <div className="table-wrap" tabIndex={0} role="region" aria-label={t("lab.model")}>
            <table>
              <thead><tr><th>{t("lab.modelName")}</th><th>{t("lab.mae")}</th><th>{t("lab.rmse")}</th><th>{t("lab.within")}</th></tr></thead>
              <tbody>{ml.models.map((m) => (
                <tr key={m.name} className={m.name === ml.winner ? "hl" : ""}>
                  <th scope="row">{m.baseline ? t("lab.baseline") : <bdi>{m.name}</bdi>}{m.name === ml.winner && <span className="verdict good">{t("lab.winner")}</span>}</th>
                  <td>{m.test.mae.toFixed(2)}</td><td>{m.test.rmse.toFixed(2)}</td><td>{m.test.within1.toFixed(0)}%</td></tr>))}</tbody>
            </table>
          </div>
          {stats && <><h3>{t("lab.ratings")}</h3><p>{stats.feedback ? t("lab.ratingsText", { n: stats.feedback, avg: stats.rating_avg }) : t("lab.noRatings")}</p></>}
        </section>
      )}
    </div>
  );
}
