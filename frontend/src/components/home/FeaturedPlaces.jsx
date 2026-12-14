// FeaturedPlaces - browse every place by interest and add it to the plan.
import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { usePlanner } from "../../context/PlannerContext";
import { useSetup } from "../../context/SetupContext";
import { useToast } from "../../context/ToastContext";
import { cap } from "../../lib/format";
import { Icons } from "../common/Icons";
import PlaceArt from "../common/PlaceArt";

export default function FeaturedPlaces() {
  const { setup } = useSetup();
  const { form, toggleIn } = usePlanner();
  const notify = useToast();
  const [tag, setTag] = useState("");
  const rail = useRef(null);

  const places = useMemo(() => (setup?.places || []).filter((p) => !tag || p.tags.includes(tag)), [setup, tag]);
  if (!setup) return null;

  const toggle = (name) => {
    const adding = !form.places.includes(name);
    toggleIn("places", name);
    const n = form.places.length + (adding ? 1 : -1);
    notify(adding ? `${name} added · ${n} place${n === 1 ? "" : "s"} in your plan` : `${name} removed`);
  };
  const scroll = (dir) => rail.current?.scrollBy({ left: dir * rail.current.clientWidth * 0.8, behavior: "smooth" });

  return (
    <section className="section tint places-section" aria-labelledby="places-title">
      <div className="section-inner">
        <div className="places-head reveal">
          <div className="section-head">
            <p className="eyebrow">Pick what you love</p>
            <h2 id="places-title">{setup.places.length} places worth the drive</h2>
            <p className="section-lead">Tap a card to add it to your plan, then let the planner find the best order.</p>
          </div>
          <div className="rail-nav">
            <button className="round-btn" onClick={() => scroll(-1)} aria-label="Scroll left"><Icons.arrow width="18" height="18" className="flip" /></button>
            <button className="round-btn" onClick={() => scroll(1)} aria-label="Scroll right"><Icons.arrow width="18" height="18" /></button>
          </div>
        </div>
        <div className="chip-row reveal" role="group" aria-label="Filter by interest">
          <button className={"tchip" + (!tag ? " on" : "")} onClick={() => setTag("")}>All</button>
          {setup.interests.map((t) => {
            const Icon = Icons[t] || Icons.pin;
            return <button key={t} className={"tchip" + (tag === t ? " on" : "")} onClick={() => setTag(t)}><Icon width="15" height="15" />{cap(t)}</button>;
          })}
        </div>
        <ul className="place-rail" ref={rail}>
          {places.map((p) => {
            const added = form.places.includes(p.name);
            return (
              <li key={p.name} className={"place-card" + (added ? " added" : "")}>
                <PlaceArt tag={tag && p.tags.includes(tag) ? tag : p.tags[0]} name={p.name} />
                <div className="place-card-body">
                  <h3>{p.name}</h3>
                  <p className="place-hours"><Icons.clock width="14" height="14" />{p.open} – {p.close}<span className="dotsep" />{p.visit_minutes} min</p>
                  <p className="place-desc">{p.description}</p>
                  <div className="tags">{p.tags.map((t) => <span key={t} className={"tag" + (t === tag ? " match" : "")}>{cap(t)}</span>)}</div>
                </div>
                <button className={"add-btn" + (added ? " on" : "")} onClick={() => toggle(p.name)} aria-pressed={added}
                        aria-label={added ? `Remove ${p.name} from plan` : `Add ${p.name} to plan`}>
                  {added ? <Icons.check width="18" height="18" /> : <span aria-hidden="true">+</span>}
                </button>
              </li>
            );
          })}
        </ul>
        {form.places.length > 0 && (
          <div className="plan-tray">
            <span><b>{form.places.length}</b> place{form.places.length === 1 ? "" : "s"} picked</span>
            <Link className="btn primary small" to="/plan">Build my plan <Icons.arrow width="16" height="16" /></Link>
          </div>
        )}
      </div>
    </section>
  );
}
