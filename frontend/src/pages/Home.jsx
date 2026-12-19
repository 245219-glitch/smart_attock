import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import Photo from "../components/Photo";
import PlaceCard from "../components/PlaceCard";
import Replay from "../components/Replay";
import TripList from "../components/TripList";
import { Icons } from "../components/Icons";
import { useI18n } from "../i18n";

const POPULAR = ["Attock Fort", "Wah Garden", "Taxila Museum", "Saidpur Village", "Hasan Abdal", "Pakistan Monument"];
const IDEAS = [["history", "Hasan Abdal"], ["nature", "Margalla Trail 3"], ["food", "Saidpur Village"], ["religious", "Faisal Mosque"]];

function TripSearch({ setup, form, onQuickDay }) {
  const { t, name } = useI18n();
  const [start, setStart] = useState(form.start || setup.starts[0]?.name || "");
  const [enjoy, setEnjoy] = useState("history");
  const [hours, setHours] = useState("8");
  return (
    <form className="trip-search" onSubmit={(e) => { e.preventDefault(); onQuickDay({ start, interests: [enjoy], hours }); }}>
      <label>{t("home.from")}<select value={start} onChange={(e) => setStart(e.target.value)}>{setup.starts.map((s) => <option key={s.name} value={s.name}>{name(s.name)}</option>)}</select></label>
      <label>{t("home.enjoy")}<select value={enjoy} onChange={(e) => setEnjoy(e.target.value)}>{setup.interests.map((i) => <option key={i} value={i}>{t(`tag.${i}`)}</option>)}</select></label>
      <label>{t("home.time")}<select value={hours} onChange={(e) => setHours(e.target.value)}>{["4", "6", "8", "10", "12"].map((h) => <option key={h} value={h}>{t("home.hours", { n: h })}</option>)}</select></label>
      <button className="btn primary">{t("plan.build")}</button>
    </form>
  );
}

function RoadFinder({ setup }) {
  const { t, name, error } = useI18n();
  const [start, setStart] = useState("Attock City");
  const [goal, setGoal] = useState("Khanpur Dam");
  const [method, setMethod] = useState("A*");
  const [rows, setRows] = useState(null);
  const [problem, setProblem] = useState(null);
  useEffect(() => {
    let live = true;                       // ignore an old answer if the visitor has already changed the choice
    api.compare(start, goal).then((r) => { if (live) { setRows(r.results); setProblem(null); } }).catch((e) => live && setProblem(e));
    return () => { live = false; };
  }, [start, goal]);
  return (
    <section className="band">
      <div className="page">
        <div className="section-head">
          <div><h2>{t("home.map")}</h2><p>{t("home.mapText")}</p></div>
          <div className="stage-form">
            <label>{t("home.from")}<select value={start} onChange={(e) => setStart(e.target.value)}>{setup.starts.map((s) => <option key={s.name} value={s.name}>{name(s.name)}</option>)}</select></label>
            <label>{t("home.to")}<select value={goal} onChange={(e) => setGoal(e.target.value)}>{setup.places.map((p) => <option key={p.name} value={p.name}>{name(p.name)}</option>)}</select></label>
            <label>{t("home.with")}<select dir="ltr" value={method} onChange={(e) => setMethod(e.target.value)}>{["A*", "UCS", "GBFS", "BFS", "DFS"].map((m) => <option key={m}>{m}</option>)}</select></label>
          </div>
        </div>
        {problem && <p className="message">{error(problem)}</p>}
        <div className="stage"><Replay setup={setup} result={rows?.find((r) => r.method === method) || null} start={start} goal={goal} /></div>
      </div>
    </section>
  );
}

const FEATURES = [["planner", "/planner"], ["lab", "/lab"], ["places", "/places"], ["trips", "/trips"]];

/** Shown instead of the live search to visitors who have not signed in. */
function SignInBand({ counts, onLogin }) {
  const { t } = useI18n();
  return (
    <section className="band">
      <div className="page">
        <div className="section-head"><div><h2>{t("guest.title")}</h2><p>{t("guest.text", counts)}</p></div>
          <div className="row-keys">
            <button type="button" className="btn primary" onClick={() => onLogin("/planner", null, true)}>{t("login.create")}</button>
            <button type="button" className="btn" onClick={() => onLogin("/planner")}>{t("nav.login")}</button>
          </div>
        </div>
        <ul className="locked">
          {FEATURES.map(([key, to]) => {
            const Icon = Icons[key];
            return <li key={key}><button type="button" onClick={() => onLogin(to)}><Icon /><strong>{t(`nav.${key}`)}</strong><span>{t(`guest.${key}`, counts)}</span><em>{t("guest.needs")}</em></button></li>;
          })}
        </ul>
      </div>
    </section>
  );
}

export default function Home({ setup, trips, form, onPick, onOpenTrip, onQuickDay, guest = false, onLogin }) {
  const { t } = useI18n();
  const popular = POPULAR.map((n) => setup.places.find((p) => p.name === n)).filter(Boolean);
  return (
    <>
      <section className="hero">
        <Photo hero tag="nature" />
        <div className="hero-in"><h1>{t("home.title")}</h1><p>{t("home.lead")}</p></div>
      </section>
      <div className="page">
        <TripSearch setup={setup} form={form} onQuickDay={onQuickDay} />

        <section>
          <div className="section-head"><div><h2>{t("home.popular")}</h2><p>{t("home.popularText")}</p></div>
            {form.places.length > 0
              ? <Link className="btn primary" to="/planner">{t("home.toPlan", { n: form.places.length })}</Link>
              : guest ? <button type="button" className="btn" onClick={() => onLogin("/places")}>{t("home.all", { n: setup.counts.places })}</button>
              : <Link className="btn" to="/places">{t("home.all", { n: setup.places.length })}</Link>}
          </div>
          <ul className="cards">{popular.map((p) => <PlaceCard key={p.name} place={p} chosen={form.places} onPick={onPick} />)}</ul>
        </section>

        <section>
          <div className="section-head"><div><h2>{t("home.day")}</h2><p>{t("home.dayText")}</p></div></div>
          <div className="ideas">
            {IDEAS.map(([d, photo]) => <button key={d} type="button" onClick={() => onQuickDay({ interests: [d] })}><Photo place={photo} tag={d} /><span>{t(`home.pick.${d}`)}</span></button>)}
          </div>
        </section>
      </div>

      {guest ? <SignInBand counts={setup.counts} onLogin={onLogin} /> : <RoadFinder setup={setup} />}

      {trips.length > 0 && (
        <div className="page"><section>
          <div className="section-head"><h2>{t("home.recent")}</h2>{trips.length > 3 && <Link className="btn" to="/trips">{t("home.seeAll")}</Link>}</div>
          <TripList trips={trips.slice(0, 3)} onOpen={onOpenTrip} />
        </section></div>
      )}
    </>
  );
}