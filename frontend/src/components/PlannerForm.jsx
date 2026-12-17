import { useState } from "react";
import { isClosed, roadKey } from "../api";
import { useI18n } from "../i18n";
import { Icons } from "./Icons";
import { Choice } from "./Layout";

export const MAX_PLACES = 8;       // the planner tries every order of up to 8 places

export default function PlannerForm({ setup, form, patch, toggle, toggleRoad, onSubmit, busy, error }) {
  const { t, name, clock, duration, km } = useI18n();
  const { start, depart, hours, interests, places, objective, closed, roundTrip } = form;
  const [q, setQ] = useState("");
  const find = q.trim().toLowerCase();
  const shown = setup.places.filter((p) =>
    [p.name, name(p.name), ...p.tags, ...p.tags.map((x) => t(`tag.${x}`))].join(" ").toLowerCase().includes(find));

  return (
    <form className="board form" onSubmit={(e) => { e.preventDefault(); onSubmit(); }} noValidate>
      <div className="field">
        <label htmlFor="start">{t("plan.start")}</label>
        <select id="start" value={start} onChange={(e) => patch({ start: e.target.value })}>
          {setup.starts.map((s) => <option key={s.name} value={s.name}>{name(s.name)}</option>)}
        </select>
      </div>
      <div className="pair">
        <div className="field">
          <label htmlFor="depart">{t("plan.depart")}</label>
          <input id="depart" type="time" value={depart} onChange={(e) => patch({ depart: e.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="hours">{t("plan.hours", { n: hours })}</label>
          <input id="hours" type="range" min="2" max="14" step="0.5" value={hours} onChange={(e) => patch({ hours: e.target.value })} />
        </div>
      </div>
      <label className="check">
        <input type="checkbox" checked={roundTrip} onChange={(e) => patch({ roundTrip: e.target.checked })} />
        <span>{t("plan.round")}<small>{t("plan.roundHint")}</small></span>
      </label>

      <fieldset className="field">
        <legend>{t("plan.enjoy")}</legend>
        <div className="chips">
          {setup.interests.map((i) => {
            const Icon = Icons[i] || Icons.star;
            return (
              <label key={i}>
                <input type="checkbox" checked={interests.includes(i)} onChange={() => toggle("interests", i)} />
                <span><Icon width="18" height="18" />{t(`tag.${i}`)}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="field">
        <legend>{t("plan.places")}</legend>
        <p className="hint">{places.length === 0 ? t("plan.placesHint") : t("plan.selected", { n: places.length })}
          {places.length > 0 && <button type="button" className="link" onClick={() => patch({ places: [] })}>{t("plan.clear")}</button>}</p>
        <input type="search" placeholder={t("plan.search")} aria-label={t("plan.search")} value={q} onChange={(e) => setQ(e.target.value)} />
        <ul className="pick-list">
          {shown.length === 0 && <li className="hint">{t("plan.noMatch", { q })}</li>}
          {shown.map((p) => (
            <li key={p.name}>
              <label className="check">
                <input type="checkbox" checked={places.includes(p.name)} disabled={!places.includes(p.name) && places.length >= MAX_PLACES}
                       onChange={() => toggle("places", p.name)} />
                <span>{name(p.name)}<small>{t("plan.open", { open: clock(p.open), close: clock(p.close), min: p.visit_minutes })}</small></span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>

      <fieldset className="field">
        <legend>{t("plan.priority")}</legend>
        <Choice name="objective" value={objective} onChange={(v) => patch({ objective: v })}
                options={[{ value: "minutes", label: t("plan.fast"), hint: t("plan.fastHint") }, { value: "km", label: t("plan.short"), hint: t("plan.shortHint") }]} />
      </fieldset>

      <details className="field">
        <summary>{t("plan.closures")}{closed.length > 0 && ` (${t("plan.closed", { n: closed.length })})`}</summary>
        <p className="hint">{t("plan.closuresHint")}
          {closed.length > 0 && <button type="button" className="link" onClick={() => patch({ closed: [] })}>{t("plan.reopen")}</button>}</p>
        <ul className="pick-list">
          {setup.roads.map((r) => (
            <li key={roadKey(r)}>
              <label className="check">
                <input type="checkbox" checked={isClosed(closed, r.a, r.b)} onChange={() => toggleRoad(r)} />
                <span>{name(r.a)} ↔ {name(r.b)}<small>{duration(r.minutes)}, {km(r.km)}</small></span>
              </label>
            </li>
          ))}
        </ul>
      </details>

      <p className="message" role="alert">{error}</p>
      <button className="btn primary wide" type="submit" disabled={busy}>{busy ? t("plan.building") : t("plan.build")}</button>
    </form>
  );
}
