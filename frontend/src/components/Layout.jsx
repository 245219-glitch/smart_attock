import { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";

const ico = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", width: 20, height: 20, "aria-hidden": true };
const NavIcons = {
  dash: <svg {...ico}><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></svg>,
  plan: <svg {...ico}><circle cx="6" cy="19" r="2" /><circle cx="18" cy="5" r="2" /><path d="M8 19h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7" /></svg>,
  compare: <svg {...ico}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>,
  trips: <svg {...ico}><path d="M5 3h11l3 3v15H5zM8 3v5h7V3M8 21v-7h8v7" /></svg>,
  places: <svg {...ico}><path d="M12 21s7-6.2 7-11a7 7 0 0 0-14 0c0 4.8 7 11 7 11z" /><circle cx="12" cy="10" r="2.5" /></svg>,
  gear: <svg {...ico}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>,
  algo: <svg {...ico}><circle cx="5" cy="6" r="2" /><circle cx="19" cy="6" r="2" /><circle cx="12" cy="18" r="2" /><path d="M7 6h10M6 8l5 8M18 8l-5 8" /></svg>,
};

const LINKS = [
  { to: "/", label: "Dashboard", icon: "dash", end: true },
  { to: "/planner", label: "Plan a trip", icon: "plan" },
  { to: "/compare", label: "Compare algorithms", icon: "compare" },
  { to: "/trips", label: "Saved trips", icon: "trips", badge: true },
  { to: "/places", label: "Places", icon: "places" },
  { to: "/algorithms", label: "How it works", icon: "algo" },
  { to: "/settings", label: "Settings", icon: "gear" },
];

export default function Layout({ tripCount, children, toast, user, onLogout }) {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [pathname]);

  return (
    <div className="shell">
      <aside className={"side" + (open ? " open" : "")} aria-label="Main">
        <NavLink to="/" className="side-brand" aria-label="Smart Attock dashboard">
          <svg viewBox="0 0 40 40" width="38" height="38" aria-hidden="true">
            <circle cx="20" cy="20" r="20" fill="#F0A21A" />
            <path d="M7 15 C 12 10, 15 20, 20 15 S 28 10, 33 15" fill="none" stroke="#5E6C37" strokeWidth="3.4" strokeLinecap="round" />
            <path d="M7 22 C 12 17, 15 27, 20 22 S 28 17, 33 22" fill="none" stroke="#0B2530" strokeWidth="3.4" strokeLinecap="round" />
            <path d="M7 29 C 12 24, 15 34, 20 29 S 28 24, 33 29" fill="none" stroke="#1E6AA0" strokeWidth="3.4" strokeLinecap="round" />
          </svg>
          <span><strong>Smart Attock</strong><small>Day-trip planner</small></span>
        </NavLink>
        <nav className="side-nav">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => "side-link" + (isActive ? " active" : "")}>
              {NavIcons[l.icon]}<span>{l.label}</span>
              {l.badge && tripCount > 0 && <em className="side-count">{tripCount}</em>}
            </NavLink>
          ))}
        </nav>
        <div className="side-user">
          <span className="avatar" aria-hidden="true">{user ? user.name.trim().charAt(0).toUpperCase() : "G"}</span>
          <span className="side-user-text"><strong>{user ? user.name : "Guest"}</strong><small>{user ? user.email : "Not signed in"}</small></span>
          <button className="side-out" onClick={onLogout}>{user ? "Log out" : "Log in"}</button>
        </div>
        <p className="side-foot">AI Lab project<br />A* search · React · Flask · SQLite</p>
      </aside>
      {open && <button className="scrim" aria-label="Close menu" onClick={() => setOpen(false)} />}

      <div className="content">
        <header className="topbar">
          <button className="menu-btn" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)}>
            <svg {...ico}><path d="M4 6h16M4 12h16M4 18h16" /></svg>
          </button>
          <span className="topbar-title">Smart Attock</span>
          <NavLink to="/planner" className="btn primary small">Plan a trip</NavLink>
        </header>
        <div className="page-body">{children}</div>
        <footer className="page-foot">Smart Attock · AI Lab project · Map data © OpenStreetMap contributors</footer>
      </div>
      <div className={"toast" + (toast ? " show" : "")} role="status">{toast}</div>
    </div>
  );
}

export function PageHead({ title, sub, children }) {
  return (
    <header className="page-head">
      <div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>
      {children && <div className="page-actions">{children}</div>}
    </header>
  );
}