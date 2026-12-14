// SampleTrips - one click fills the planner and builds the trip.
import { useNavigate } from "react-router-dom";
import { usePlanner } from "../../context/PlannerContext";
import { SAMPLE_TRIPS } from "../../data/sampleTrips";
import { cap } from "../../lib/format";
import { Icons } from "../common/Icons";
import PlaceArt from "../common/PlaceArt";

export default function SampleTrips() {
  const { runSample, busy } = usePlanner();
  const navigate = useNavigate();

  const open = (trip) => {
    runSample(trip.request);
    navigate("/plan", { state: { scrollToResults: true } });
  };

  return (
    <section className="section" aria-labelledby="samples-title">
      <div className="section-inner">
        <div className="section-head reveal">
          <p className="eyebrow">Start in one click</p>
          <h2 id="samples-title">Ready-made day trips</h2>
          <p className="section-lead">Pick one to see a full plan straight away, then change anything you like.</p>
        </div>
        <ul className="sample-grid">
          {SAMPLE_TRIPS.map((t, i) => {
            const Icon = Icons[t.tags[0]] || Icons.route;
            return (
              <li key={t.id} className="sample-card reveal" style={{ "--d": `${(i % 3) * 80}ms` }}>
                <div className="sample-banner">
                  <PlaceArt tag={t.tags[0]} name={t.title} />
                  <span className="sample-icon"><Icon width="20" height="20" /></span>
                  <span className="sample-hours">{t.request.hours} h</span>
                </div>
                <h3>{t.title}</h3>
                <p>{t.blurb}</p>
                <p className="sample-meta">
                  From {t.request.start} · {t.request.hours} h · {t.request.places.length} places
                </p>
                <div className="tags">{t.tags.map((tag) => <span key={tag} className="tag">{cap(tag)}</span>)}</div>
                <button className="btn ghost small" onClick={() => open(t)} disabled={busy}>
                  Plan this trip <Icons.arrow width="16" height="16" />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
