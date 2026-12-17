import { useState } from "react";
import { useI18n } from "../i18n";
import { Icons } from "./Icons";
import Photo from "./Photo";

function Rating({ onRate }) {
  const { t } = useI18n();
  const [hover, setHover] = useState(0);
  const [state, setState] = useState("ask");         // ask | busy | done
  if (state === "done") return <p className="rating">{t("res.thanks")}</p>;
  const send = async (n) => { setState("busy"); setState((await onRate(n)) ? "done" : "ask"); };
  return (
    <div className="rating">
      <span>{t("res.rate")}</span>
      <div onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" disabled={state === "busy"} aria-label={t("res.star", { n })} className={n <= hover ? "on" : ""}
                  onMouseEnter={() => setHover(n)} onFocus={() => setHover(n)} onBlur={() => setHover(0)} onClick={() => send(n)}>
            <Icons.star width="26" height="26" />
          </button>
        ))}
      </div>
    </div>
  );
}

const Drive = ({ leg }) => {
  const { t, duration, km, list } = useI18n();
  return (
    <p className="leg">{t("res.drive", { time: duration(leg.travel_minutes), km: km(leg.travel_km) })}
      {leg.via.length > 0 && <small>{t("res.via", { list: list(leg.via) })}</small>}</p>
  );
};

export default function Results({ plan, stale, saved, onSave, onRate, onAdd, canAdd }) {
  const { t, name, description, clock, duration, km, route, reason } = useI18n();
  const s = plan.summary;
  const [title, setTitle] = useState("");
  const empty = plan.stops.length === 0;
  const guess = plan.predicted_rating;
  const facts = [
    [plan.return ? "home" : "finish", clock(s.finish)], ["driving", duration(s.travel_minutes)], ["distance", km(s.total_km)],
    ["visiting", duration(s.visit_minutes)], ...(s.wait_minutes > 0 ? [["waiting", duration(s.wait_minutes)]] : []),
  ];
  const legs = plan.return ? [...plan.stops, plan.return] : plan.stops;

  return (
    <section className="results" id="results" tabIndex={-1} aria-labelledby="res-title">
      {stale && <p className="note">{t("res.changed")}</p>}
      <div className="results-head">
        <div>
          <h2 id="res-title">{t("res.title")}</h2>
          <p>{empty ? t("res.none") : t("res.sub", { visited: s.places_visited, asked: s.places_requested, start: name(plan.start.name), time: clock(plan.depart) })}</p>
        </div>
        {!empty && (
          <form className="save" onSubmit={(e) => { e.preventDefault(); onSave(title); }}>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("res.name")} maxLength={120} aria-label={t("res.name")} disabled={saved} />
            <button className="btn primary" type="submit" disabled={saved}><Icons.save width="18" height="18" />{saved ? t("res.saved") : t("res.save")}</button>
          </form>
        )}
      </div>

      {!empty && (
        <>
          <dl className="facts">{facts.map(([k, v]) => <div key={k}><dt>{t(`res.${k}`)}</dt><dd>{v}</dd></div>)}</dl>
          <ol className="day">
            <li className="end"><span className="stop-mark" /><h3>{t("res.leave", { name: name(plan.start.name) })}</h3><p className="times">{clock(plan.depart)}</p></li>
            {plan.stops.map((x) => (
              <li key={x.name}>
                <Drive leg={x} />
                <span className="stop-mark">{x.order}</span>
                <div className="stop"><Photo place={x.name} tag={x.tags[0]} /><div>
                <h3>{name(x.name)}</h3>
                <p className="times">{t("res.arrive", { time: clock(x.arrive) })}, {t("res.until", { time: clock(x.leave) })}</p>
                <p className={x.wait_minutes > 0 ? "wait" : "open"}>
                  {x.wait_minutes > 0 ? t("res.wait", { open: clock(x.opens), time: duration(x.wait_minutes) }) : t("res.openTill", { close: clock(x.closes) })}</p>
                <p className="about">{description(x.description)}</p>
                {x.matched.length > 0 && <p className="tags">{x.matched.map((m) => <span key={m}>{t(`tag.${m}`)}</span>)}</p>}
                </div></div>
              </li>
            ))}
            {plan.return && <li className="end"><Drive leg={plan.return} /><span className="stop-mark" /><h3>{t("res.back", { name: name(plan.start.name) })}</h3><p className="times">{clock(plan.return.arrive)}</p></li>}
          </ol>
        </>
      )}

      <div className="aside-lists">
        {plan.skipped.length > 0 && (
          <div><h3>{t("res.skipped")}</h3>
            <ul>{plan.skipped.map((i) => <li key={i.name}><strong>{name(i.name)}</strong><p>{reason(i)}</p></li>)}</ul></div>
        )}
        {plan.suggestions.length > 0 && (
          <div><h3>{t("res.more")}</h3>
            <ul>{plan.suggestions.slice(0, 5).map((i) => (
              <li key={i.name}><strong>{name(i.name)}</strong>{canAdd(i.name) && <button type="button" className="link" onClick={() => onAdd(i.name)} aria-label={`${t("res.add")}: ${name(i.name)}`}>{t("res.add")}</button>}
                <p>{description(i.description)}</p></li>))}</ul></div>
        )}
      </div>

      {!empty && (
        <div className="decided">
          <h3>{t("res.how")}</h3>
          <p>{t("res.howText", { orders: s.orders_tried, nodes: s.nodes_explored })}</p>
          <div className="table-wrap" tabIndex={0} role="region" aria-label={t("res.how")}>
            <table>
              <thead><tr>{["route", "minutes", "nodes"].map((h) => <th key={h}>{t(`res.${h}`)}</th>)}</tr></thead>
              <tbody>{legs.map((l, i) => <tr key={i}><td>{route(l.route_names)}</td><td>{l.travel_minutes}</td><td>{l.explored}</td></tr>)}</tbody>
            </table>
          </div>
          {guess && <p className="guess"><strong>{t("res.estimate", { n: guess.value })}</strong> <small>{t("res.estimateHint", { model: guess.model })}</small></p>}
          <Rating onRate={onRate} />
        </div>
      )}
    </section>
  );
}
