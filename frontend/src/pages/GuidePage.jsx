// GuidePage - local guides and admins keep place details accurate.
import { useEffect, useMemo, useState } from "react";
import { api } from "../api/client";
import { Icons } from "../components/common/Icons";
import PlaceArt from "../components/common/PlaceArt";
import { ErrorBox, Loading } from "../components/common/Status";
import PageHeader from "../components/layout/PageHeader";
import { useSetup } from "../context/SetupContext";
import { useToast } from "../context/ToastContext";
import { cap } from "../lib/format";

const toForm = (p) => ({ open: p.open, close: p.close, visit_minutes: String(p.visit_minutes), tags: p.tags, description: p.description });

export default function GuidePage() {
  const { setup, reload } = useSetup();
  const notify = useToast();
  const [places, setPlaces] = useState(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState("");
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    api.places().then((ps) => { setPlaces(ps); setSelected(ps[0]?.name || null); }).catch((e) => setError(e.message));
  }, []);

  const current = places?.find((p) => p.name === selected);
  useEffect(() => { if (current) { setForm(toForm(current)); setSaveError(""); } }, [current]);

  const shown = useMemo(() => (places || []).filter((p) =>
    (!query || p.name.toLowerCase().includes(query.toLowerCase())) && (!tag || p.tags.includes(tag))), [places, query, tag]);

  const dirty = current && form && JSON.stringify(toForm(current)) !== JSON.stringify(form);
  const interests = setup?.interests || [];

  const save = async (e) => {
    e.preventDefault();
    setSaving(true); setSaveError("");
    try {
      const out = await api.updatePlace(current.name, { ...form, visit_minutes: Number(form.visit_minutes) });
      setPlaces((ps) => ps.map((p) => (p.name === current.name ? out.place : p)));
      reload();
      notify(`${current.name} updated. New plans use the change straight away.`);
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleTag = (t) => setForm((f) => ({ ...f, tags: f.tags.includes(t) ? f.tags.filter((x) => x !== t) : [...f.tags, t] }));

  return (
    <>
      <PageHeader eyebrow="Guide desk" title="Keep the places accurate">
        Opening hours, visit times and descriptions feed straight into the planner. Every change is logged with your name.
      </PageHeader>
      <div className="page-body">
        <ErrorBox>{error}</ErrorBox>
        {!places && !error && <Loading text="Loading places…" />}
        {places && (
          <div className="guide-grid">
            <aside className="panel place-index">
              <input type="search" placeholder="Search places" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search places" />
              <div className="chip-row">
                <button className={"tchip" + (!tag ? " on" : "")} onClick={() => setTag("")}>All</button>
                {interests.map((t) => <button key={t} className={"tchip" + (tag === t ? " on" : "")} onClick={() => setTag(t)}>{cap(t)}</button>)}
              </div>
              <ul className="place-list">
                {shown.map((p) => (
                  <li key={p.name}>
                    <button className={"place-row" + (p.name === selected ? " on" : "")} onClick={() => setSelected(p.name)}>
                      <PlaceArt tag={p.tags[0]} name={p.name} className="row-art" />
                      <span><b>{p.name}</b><small>{p.open}–{p.close} · {p.visit_minutes} min</small></span>
                    </button>
                  </li>
                ))}
                {shown.length === 0 && <li className="muted pad">No places match.</li>}
              </ul>
            </aside>

            {current && form && (
              <form className="panel place-editor" onSubmit={save}>
                <div className="editor-hero">
                  <PlaceArt tag={form.tags[0] || current.tags[0]} name={current.name} className="editor-art" />
                  <div className="editor-title"><h2>{current.name}</h2>
                    <div className="tags">{form.tags.map((t) => <span key={t} className="tag light">{cap(t)}</span>)}</div></div>
                </div>
                <div className="editor-fields">
                  <div className="row3">
                    <label className="fld"><span>Opens</span><input type="time" value={form.open} onChange={(e) => setForm({ ...form, open: e.target.value })} required /></label>
                    <label className="fld"><span>Closes</span><input type="time" value={form.close} onChange={(e) => setForm({ ...form, close: e.target.value })} required /></label>
                    <label className="fld"><span>Visit (minutes)</span><input type="number" min="5" max="600" step="5" value={form.visit_minutes} onChange={(e) => setForm({ ...form, visit_minutes: e.target.value })} required /></label>
                  </div>
                  <fieldset className="fld"><legend>Interests</legend>
                    <div className="chip-row">
                      {interests.map((t) => (
                        <button type="button" key={t} className={"tchip" + (form.tags.includes(t) ? " on" : "")} aria-pressed={form.tags.includes(t)} onClick={() => toggleTag(t)}>
                          {form.tags.includes(t) && <Icons.check width="14" height="14" />}{cap(t)}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                  <label className="fld"><span>Description</span>
                    <textarea rows="5" maxLength={1000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                    <small className="hint">{form.description.length}/1000</small>
                  </label>
                  {saveError && <p className="status error" role="alert">{saveError}</p>}
                  <div className="actions">
                    <button className="btn primary" type="submit" disabled={!dirty || saving}>{saving ? "Saving…" : "Save changes"}</button>
                    <button className="btn ghost" type="button" disabled={!dirty || saving} onClick={() => setForm(toForm(current))}>Undo</button>
                  </div>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </>
  );
}
