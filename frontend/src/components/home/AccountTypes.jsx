// AccountTypes - what each kind of account can do, with the right call to action.
import { Link } from "react-router-dom";
import { ROLE_LABELS, useAuth } from "../../context/AuthContext";
import { Icons } from "../common/Icons";

const TYPES = [
  { key: "guest", icon: Icons.pin, can: ["Plan trips", "Watch the AI search", "Save trips in this browser"] },
  { key: "traveler", icon: Icons.route, can: ["Trips on any device", "Usual starting point", "Rate plans"], cta: { to: "/register", label: "Join as a traveler" }, featured: true },
  { key: "guide", icon: Icons.flag, can: ["Edit opening hours", "Update descriptions and tags", "Edits logged with your name"], cta: { to: "/register?type=guide", label: "Apply as a guide" } },
  { key: "admin", icon: Icons.shield, can: ["Approve guides", "Manage users and roles", "Read feedback and edit log"] },
];

export default function AccountTypes() {
  const { user, role } = useAuth();
  return (
    <section className="section dark-section" aria-labelledby="types-title">
      <div className="section-inner">
        <div className="section-head reveal">
          <p className="eyebrow">Accounts</p>
          <h2 id="types-title">An account for every kind of visitor</h2>
          <p className="section-lead">Start as a guest. Sign up when you want your trips everywhere, or help keep the places accurate.</p>
        </div>
        <ul className="type-grid">
          {TYPES.map(({ key, icon: Icon, can, cta, featured }, i) => (
            <li key={key} className={"type-tile reveal" + (featured ? " featured" : "") + (role === key ? " current" : "")} style={{ "--d": `${i * 80}ms` }}>
              {role === key && <span className="you-are">You</span>}
              <span className="type-tile-icon"><Icon width="22" height="22" /></span>
              <h3>{ROLE_LABELS[key]}</h3>
              <ul>{can.map((c) => <li key={c}><Icons.check width="15" height="15" />{c}</li>)}</ul>
              {cta && !user && <Link className={"btn small " + (featured ? "primary" : "glass")} to={cta.to}>{cta.label}</Link>}
              {key === "admin" && <p className="type-note">Admin accounts are created by the site owner.</p>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
