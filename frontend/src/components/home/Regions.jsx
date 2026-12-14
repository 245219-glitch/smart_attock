// Regions - the three areas the planner covers, each with its own scene.
import { useNavigate } from "react-router-dom";
import { usePlanner } from "../../context/PlannerContext";
import { useSetup } from "../../context/SetupContext";
import { Icons } from "../common/Icons";
import PlaceArt from "../common/PlaceArt";

export const REGIONS = [
  { key: "attock", name: "Attock", urdu: "اٹک", scene: "rivers", start: "Attock City",
    text: "Akbar's fort above the meeting of the Kabul and the Indus, Mughal inns and riverside parks.",
    match: (p) => p.lng < 72.6 },
  { key: "taxila", name: "Taxila & Wah", urdu: "ٹیکسلا", scene: "stupa", start: "Wah Cantt",
    text: "Gandhara sculpture, an Indo-Greek city and hilltop monasteries, a UNESCO World Heritage Site.",
    match: (p) => p.lng >= 72.6 && p.lng < 72.96 },
  { key: "islamabad", name: "Islamabad & Pindi", urdu: "اسلام آباد", scene: "capital", start: "Islamabad",
    text: "The national mosque, Margalla viewpoints and trails, folk museums and old Rawalpindi bazaars.",
    match: (p) => p.lng >= 72.96 },
];

export default function Regions() {
  const { setup } = useSetup();
  const { runSample, busy } = usePlanner();
  const navigate = useNavigate();

  const explore = (r, places) => {
    runSample({ start: r.start, depart: "09:00", hours: 9, interests: [], places: places.slice(0, 5).map((p) => p.name) });
    navigate("/plan", { state: { scrollToResults: true } });
  };

  return (
    <section className="section" aria-labelledby="regions-title">
      <div className="section-inner">
        <div className="section-head reveal">
          <p className="eyebrow">Where you can go</p>
          <h2 id="regions-title">Three regions, one road network</h2>
          <p className="section-lead">Two thousand years of history within a two-hour drive. The planner links them all.</p>
        </div>
        <ul className="region-grid">
          {REGIONS.map((r, i) => {
            const places = (setup?.places || []).filter(r.match);
            return (
              <li key={r.key} className="region-card reveal" style={{ "--d": `${i * 90}ms` }}>
                <PlaceArt tag={r.scene} name={r.name} className="region-art" />
                <div className="region-body">
                  <p className="region-urdu" lang="ur" dir="rtl">{r.urdu}</p>
                  <h3>{r.name}</h3>
                  <p>{r.text}</p>
                  <p className="region-places">{places.slice(0, 4).map((p) => p.name).join(" · ")}{places.length > 4 ? ` +${places.length - 4}` : ""}</p>
                  <button className="btn glass small" onClick={() => explore(r, places)} disabled={busy || !places.length}>
                    Plan a day here <Icons.arrow width="16" height="16" />
                  </button>
                </div>
                <span className="region-count">{places.length || "–"}<small>places</small></span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
