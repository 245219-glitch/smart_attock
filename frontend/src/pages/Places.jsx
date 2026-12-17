import { useEffect, useState } from "react";
import { api } from "../api";
import { PageHead } from "../components/Layout";

function PlaceCard({ place, interests, onSaved, notify, canEdit }) {
  const [f, setF] = useState(place);
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(f) !== JSON.stringify(place);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const toggleTag = (t) => set("tags", f.tags.includes(t) ? f.tags.filter((x) => x !== t) : [...f.tags, t]);

  async function save() {
    setBusy(true);
    try {
      const out = await api.updatePlace(place.name, {
        open: f.open, close: f.close, visit_minutes: Number(f.visit_minutes), tags: f.tags, description: f.description });
      onSaved(out.place); notify(`${place.name} updated`);
    } catch (e) { notify(e.message); }
    finally { setBusy(false); }
  }

  return (
    <li className="place-card">
      <h3>{place.name}</h3>
      <div className="place-fields">
        <label>Opens<input type="time" value={f.open} onChange={(e) => set("open", e.target.value)} /></label>
        <label>Closes<input type="time" value={f.close} onChange={(e) => set("close", e.target.value)} /></label>
        <label>Visit (min)<input type="number" min="10" max="480" step="5" value={f.visit_minutes} onChange={(e) => set("visit_minutes", e.target.value)} /></label>
      </div>
      <fieldset className="tag-row">
        <legend>Interests</legend>
        {interests.map((t) => (
          <label key={t} className={"tag" + (f.tags.includes(t) ? " on" : "")}>
            <input type="checkbox" checked={f.tags.includes(t)} onChange={() => toggleTag(t)} />{t}
          </label>
        ))}
      </fieldset>
      <label className="desc">Description
        <textarea rows="2" value={f.description} onChange={(e) => set("description", e.target.value)} />
      </label>
      <div className="place-actions">
        <button className="btn primary small" disabled={!dirty || busy || !canEdit} onClick={save}>{busy ? "Saving…" : "Save changes"}</button>
        {dirty && <button className="btn ghost small" onClick={() => setF(place)}>Reset</button>}
      </div>
    </li>
  );
}

export default function Places({ interests, notify, onChanged, canEdit }) {
  const [places, setPlaces] = useState(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");

  useEffect(() => { api.places().then(setPlaces).catch(() => setError("Could not load the places.")); }, []);

  const replace = (p) => { setPlaces((list) => list.map((x) => (x.name === p.name ? p : x))); onChanged(); };
  const shown = (places || []).filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <>
      <PageHead title="Places" sub="Edit opening hours, visit time and interests. The planner uses the new values straight away.">
        <input className="search" type="search" placeholder="Search places" aria-label="Search places" value={q} onChange={(e) => setQ(e.target.value)} />
      </PageHead>
      <p className="message note">Opening hours and times in the sample data are approximate. Check them before real use.{!canEdit && " Log in with an account to edit places."}</p>
      {error && <p className="message error">{error}</p>}
      {!places && !error && <p className="muted">Loading…</p>}
      {places && (
        <ul className="place-grid">
          {shown.map((p) => <PlaceCard key={p.name} place={p} interests={interests} onSaved={replace} notify={notify} canEdit={canEdit} />)}
          {shown.length === 0 && <li className="muted">No place matches “{q}”.</li>}
        </ul>
      )}
    </>
  );
}