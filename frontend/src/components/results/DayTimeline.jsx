// DayTimeline - the whole day on one time axis.
// Top track: driving, waiting, visiting and spare time in order.
// One lane per stop: the place's opening hours with the visit drawn inside them.
import { clock, duration, hourLabel } from "../../lib/format";

function buildSegments(plan) {
  const segs = [];
  let t = plan.summary.depart_min;
  plan.stops.forEach((s) => {
    segs.push({ kind: "drive", from: t, to: s.arrive_min, label: `Drive to ${s.name}` });
    if (s.begin_min > s.arrive_min) segs.push({ kind: "wait", from: s.arrive_min, to: s.begin_min, label: `Wait for ${s.name} to open` });
    segs.push({ kind: "visit", from: s.begin_min, to: s.leave_min, label: s.name, order: s.order });
    t = s.leave_min;
  });
  if (plan.return_leg) {
    segs.push({ kind: "home", from: plan.return_leg.depart_min, to: plan.return_leg.arrive_min, label: "Drive home" });
    t = plan.return_leg.arrive_min;
  }
  if (plan.summary.end_limit_min > t + 1) {
    segs.push({ kind: "spare", from: t, to: plan.summary.end_limit_min, label: "Spare time" });
  }
  return segs;
}

export default function DayTimeline({ plan }) {
  const s = plan.summary;
  const from = s.depart_min;
  const to = Math.max(s.end_limit_min, s.finish_min);
  const span = Math.max(to - from, 1);
  const pos = (m) => `${(Math.min(Math.max(m, from), to) - from) / span * 100}%`;
  const width = (a, b) => `${(Math.min(b, to) - Math.max(a, from)) / span * 100}%`;

  const ticks = [];
  for (let h = Math.ceil(from / 60) * 60; h <= to; h += 60) ticks.push(h);
  const step = ticks.length > 9 ? 2 : 1;
  const segments = buildSegments(plan);

  return (
    <section className="day" aria-label="Your day on a timeline">
      <div className="day-head">
        <h3>Your day at a glance</h3>
        <ul className="day-legend">
          <li><i className="day-seg-drive" />Driving</li>
          <li><i className="day-seg-wait" />Waiting</li>
          <li><i className="day-seg-visit" />Visiting</li>
          <li><i className="day-seg-spare" />Spare time</li>
          <li><i className="lane-open" />Open hours</li>
        </ul>
      </div>

      <div className="day-grid">
        <div className="day-label">Whole day</div>
        <div className="day-track main">
          {segments.map((g, i) => (
            <span key={i} className={"day-seg day-seg-" + g.kind} style={{ left: pos(g.from), width: width(g.from, g.to) }}
                  title={`${g.label}: ${clock(g.from)} – ${clock(g.to)} (${duration(g.to - g.from)})`}>
              {g.kind === "visit" && <b>{g.order}</b>}
            </span>
          ))}
        </div>

        {plan.stops.map((st) => (
          <div className="day-row" key={st.name}>
            <div className="day-label"><b>{st.order}</b> {st.name}</div>
            <div className="day-track lane">
              <span className="lane-open" style={{ left: pos(st.open_min), width: width(st.open_min, st.close_min) }}
                    title={`Open ${st.opens} – ${st.closes}`} />
              <span className="lane-visit" style={{ left: pos(st.begin_min), width: width(st.begin_min, st.leave_min) }}
                    title={`Visit ${st.begin} – ${st.leave}`} />
            </div>
          </div>
        ))}

        <div className="day-label" aria-hidden="true" />
        <div className="day-axis" aria-hidden="true">
          {ticks.map((t, i) => (
            <span key={t} style={{ left: pos(t) }} className={i % step ? "minor" : ""}>{i % step ? "" : hourLabel(t)}</span>
          ))}
          <span className="limit" style={{ left: pos(s.end_limit_min) }} title="Your time runs out here" />
        </div>
      </div>
    </section>
  );
}
