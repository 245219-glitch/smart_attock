import { Icons } from "../common/Icons";

const STEPS = [
  { icon: Icons.pin, title: "Choose", text: "Where you start, when you leave, how many hours you have and what you enjoy." },
  { icon: Icons.route, title: "Search", text: "A* finds every drive on the road graph; branch and bound picks the best order of stops." },
  { icon: Icons.clock, title: "Check", text: "Each stop is checked against its opening hours, and you get home before your time runs out." },
  { icon: Icons.save, title: "Go", text: "Follow the day timeline, save the plan to your account and rate it afterwards." },
];

export default function HowSteps() {
  return (
    <section className="section steps-section" aria-labelledby="steps-title">
      <div className="section-inner">
        <div className="section-head center reveal">
          <p className="eyebrow">How a plan is made</p>
          <h2 id="steps-title">From a wish list to a day that works</h2>
        </div>
        <ol className="steps">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="reveal" style={{ "--d": `${i * 80}ms` }}>
              <span className="step-num">{String(i + 1).padStart(2, "0")}</span>
              <span className="step-icon"><Icon width="24" height="24" /></span>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
