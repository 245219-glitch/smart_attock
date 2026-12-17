import { useI18n } from "../i18n";
import Photo from "./Photo";

export default function PlaceCard({ place, chosen, onPick, onEdit }) {
  const { t, name, description, clock } = useI18n();
  const on = chosen.includes(place.name);
  return (
    <li className="card">
      <div className="card-photo"><Photo place={place.name} tag={place.tags[0]} /></div>
      <h3>{name(place.name)}</h3>
      <p>{description(place.description)}</p>
      <small>{t("plan.open", { open: clock(place.open), close: clock(place.close), min: place.visit_minutes })}</small>
      <div className="row-keys">
        <button type="button" className={"btn small" + (on ? " on" : "")} aria-pressed={on} onClick={() => onPick(place.name)}
                aria-label={`${t(on ? "home.added" : "home.add")}: ${name(place.name)}`}>{t(on ? "home.added" : "home.add")}</button>
        {onEdit && <button type="button" className="link" onClick={onEdit} aria-label={`${t("places.edit")}: ${name(place.name)}`}>{t("places.edit")}</button>}
      </div>
    </li>
  );
}
