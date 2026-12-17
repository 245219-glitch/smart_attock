import { useState } from "react";
import { useI18n } from "../i18n";

export default function TripList({ trips, onOpen, onDelete }) {
  const { t, name, duration, km, list } = useI18n();
  const [asking, setAsking] = useState(null);
  return (
    <ul className="rows">
      {trips.map((x) => (
        <li key={x.id}>
          <div>
            <h3>{x.title}</h3>
            <p>{list([x.start, ...x.stops])}</p>
            <small>{t("trips.stops", { n: x.stops.length })}, {duration(x.summary.total_minutes)}, {km(x.summary.total_km)}</small>
          </div>
          {asking === x.id ? (
            <div className="row-keys" role="alert">
              <span>{t("trips.sure", { title: x.title })}</span>
              <button className="btn danger" onClick={() => { setAsking(null); onDelete(x.id); }}>{t("trips.delete")}</button>
              <button className="btn" autoFocus onClick={() => setAsking(null)}>{t("trips.cancel")}</button>
            </div>
          ) : (
            <div className="row-keys">
              <button className="btn" onClick={() => onOpen(x.id)} aria-label={`${t("trips.open")}: ${x.title}`}>{t("trips.open")}</button>
              {onDelete && <button className="link" onClick={() => setAsking(x.id)} aria-label={`${t("trips.delete")}: ${x.title}`}>{t("trips.delete")}</button>}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
