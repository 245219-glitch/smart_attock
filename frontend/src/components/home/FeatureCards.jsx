import { Link } from "react-router-dom";
import { Icons } from "../common/Icons";

const FEATURES = [
  { to: "/plan", icon: Icons.route, title: "Plan a day",
    text: "Choose places and hours. The planner orders the stops, checks opening times and gets you home in time." },
  { to: "/lab", icon: Icons.lab, title: "Watch the AI think",
    text: "Step through A*, BFS, DFS and more on the map, and race four strategies for ordering stops." },
  { to: "/trips", icon: Icons.save, title: "Keep your trips",
    text: "Save a plan, open it again later, and rate it so the ranking model can learn from real visitors." },
  { to: "/about", icon: Icons.book, title: "See how it works",
    text: "The graph, the heuristic, the checks behind every claim and the optional learned ranking." },
];

export default function FeatureCards() {
  return (
    <section className="section" aria-labelledby="features-title">
      <div className="section-inner">
        <div className="section-head reveal">
          <p className="eyebrow">What you can do</p>
          <h2 id="features-title">One planner, four places to explore</h2>
        </div>
        <ul className="feature-grid">
          {FEATURES.map(({ to, icon: Icon, title, text }, i) => (
            <li key={to} className="reveal" style={{ "--d": `${i * 70}ms` }}>
              <Link className="feature-card" to={to}>
                <span className="feature-icon"><Icon width="22" height="22" /></span>
                <h3>{title}</h3>
                <p>{text}</p>
                <span className="feature-go">Open <Icons.arrow width="16" height="16" /></span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
