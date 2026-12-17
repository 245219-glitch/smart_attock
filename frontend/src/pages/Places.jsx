import { useEffect, useState } from "react";
import { api } from "../api";
import { PageHead } from "../components/Layout";
import PlaceCard from "../components/PlaceCard";
import { useI18n } from "../i18n";

const to12 = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };

function Editor({ place, interests, onDone, onSaved }) {
  const { t, error, name } = useI18n();
  const [f, setF] = useState(place);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const tag = (x) => setF((p) => ({ ...p, tags: p.tags.includes(x) ? p.tags.filter((y) => y !== x) : [...p.tags, x] }));

  async function save(e) {
    e.preventDefault(); setBusy(true);
    try { onSaved((await api.updatePlace(place.name, { open: f.open, close: f.close, visit_minutes: Number(f.visit_minutes), tags: f.tags, description: f.description })).place); }
    catch (err) { setProblem(err); setBusy(false); }
  }
  return (
    <form className="board editor" onSubmit={save} aria-label={`${t("places.edit")}: ${name(place.name)}`}>
      <div className="trio">
        <label>{t("places.opens")}<input type="time" value={f.open} onChange={set("open")} /></label>
        <label>{t("places.closes")}<input type="time" value={f.close} onChange={set("close")} /></label>
        <label>{t("places.visit")}<input type="number" min="10" max="480" step="5" value={f.visit_minutes} onChange={set("visit_minutes")} /></label>
      </div>
      <fieldset className="field"><legend>{t("places.tags")}</legend>
        <div className="chips">{interests.map((i) => <label key={i}><input type="checkbox" checked={f.tags.includes(i)} onChange={() => tag(i)} /><span>{t(`tag.${i}`)}</span></label>)}</div>
      </fieldset>
      <label>{t("places.desc")}<textarea dir="ltr" lang="en" rows="3" maxLength={600} value={f.description} onChange={set("description")} /></label>
      <p className="message" role="alert">{problem && error(problem)}</p>
      <div className="row-keys"><button className="btn primary" disabled={busy}>{busy ? t("places.saving") : t("places.save")}</button>
        <button type="button" className="btn" onClick={onDone}>{t("places.cancel")}</button></div>
    </form>
  );
}

export default function Places({ interests, canEdit, notify, onChanged, chosen, onPick }) {
  const { t, name, error } = useI18n();
  const [places, setPlaces] = useState(null);
  const [problem, setProblem] = useState(null);
  const [q, setQ] = useState("");
  const [tag, setTag] = useState("");
  const [editing, setEditing] = useState(null);
  useEffect(() => { api.places().then(setPlaces).catch(setProblem); }, []);

  const find = q.trim().toLowerCase();
  const shown = (places || []).filter((p) => (!tag || p.tags.includes(tag)) && `${p.name} ${name(p.name)}`.toLowerCase().includes(find));
  const saved = (p) => { setPlaces((all) => all.map((x) => (x.name === p.name ? p : x))); setEditing(null); onChanged(); notify(t("places.saved", { name: name(p.name) })); };

  return (
    <div className="page">
      <PageHead title={t("places.title")} sub={t("places.sub")}>
        <input type="search" placeholder={t("plan.search")} aria-label={t("plan.search")} value={q} onChange={(e) => setQ(e.target.value)} />
      </PageHead>
      <div className="chips">{interests.map((i) => <label key={i}><input type="checkbox" checked={tag === i} onChange={() => setTag(tag === i ? "" : i)} /><span>{t(`tag.${i}`)}</span></label>)}</div>
      {problem && <p className="message">{error(problem)}</p>}
      {places && shown.length === 0 && <p>{t("plan.noMatch", { q: q || t(`tag.${tag}`) })}</p>}
      <ul className="cards">
        {shown.map((p) => (editing === p.name
          ? <li key={p.name} className="editing"><h2>{name(p.name)}</h2><Editor place={p} interests={interests} onDone={() => setEditing(null)} onSaved={saved} /></li>
          : <PlaceCard key={p.name} place={{ ...p, open: to12(p.open), close: to12(p.close) }} chosen={chosen} onPick={onPick} onEdit={canEdit ? () => setEditing(p.name) : null} />))}
      </ul>
    </div>
  );
}
