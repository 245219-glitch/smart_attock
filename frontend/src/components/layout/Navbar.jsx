import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { ROLE_LABELS, useAuth } from "../../context/AuthContext";
import { usePlanner } from "../../context/PlannerContext";
import { useToast } from "../../context/ToastContext";
import { Avatar } from "../../pages/AccountPage";
import { Icons } from "../common/Icons";
import BrandMark from "./BrandMark";

const LINKS = [
  { to: "/plan", label: "Plan a trip" },
  { to: "/lab", label: "Algorithm lab" },
  { to: "/trips", label: "Saved trips", count: true },
  { to: "/about", label: "How it works" },
];

function UserMenu() {
  const { user, role, can, logout } = useAuth();
  const notify = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);

  const signOut = async () => { setOpen(false); await logout(); notify("Signed out"); navigate("/"); };

  return (
    <div className="user-menu" ref={ref}>
      <button className="user-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu">
        <Avatar name={user.name} src={user.avatar_url} size="sm" />
        <span className="user-btn-name">{user.name.split(" ")[0]}</span>
        <svg width="12" height="8" viewBox="0 0 14 9" aria-hidden="true"><path d="M1 1.5l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
      </button>
      {open && (
        <div className="menu" role="menu">
          <div className="menu-head">
            <Avatar name={user.name} src={user.avatar_url} />
            <div><b>{user.name}</b><small>{user.email}</small><span className={"role-badge " + role}>{ROLE_LABELS[role]}</span></div>
          </div>
          <Link role="menuitem" to="/account" onClick={() => setOpen(false)}><Icons.user width="18" height="18" />My account</Link>
          <Link role="menuitem" to="/trips" onClick={() => setOpen(false)}><Icons.save width="18" height="18" />My trips</Link>
          {can("places:edit") && <Link role="menuitem" to="/guide" onClick={() => setOpen(false)}><Icons.edit width="18" height="18" />Guide desk</Link>}
          {can("users:manage") && <Link role="menuitem" to="/admin" onClick={() => setOpen(false)}><Icons.grid width="18" height="18" />Admin</Link>}
          <button role="menuitem" onClick={signOut}><Icons.logout width="18" height="18" />Sign out</button>
        </div>
      )}
    </div>
  );
}

export default function Navbar() {
  const { trips } = usePlanner();
  const { user, loading, can } = useAuth();
  const { pathname } = useLocation();
  const overHero = pathname === "/";
  const [scrolled, setScrolled] = useState(false);
  const [drawer, setDrawer] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => { setDrawer(false); }, [pathname]);

  const extra = [
    ...(can("places:edit") ? [{ to: "/guide", label: "Guide desk" }] : []),
    ...(can("users:manage") ? [{ to: "/admin", label: "Admin" }] : []),
  ];

  return (
    <header className={"bar" + (overHero && !scrolled && !drawer ? "" : " solid") + (drawer ? " open" : "")}>
      <Link className="brand" to="/" aria-label="Smart Tourism home">
        <BrandMark />
        <span className="brand-name">Smart Tourism</span>
        <span className="brand-urdu" lang="ur" dir="rtl">سیاحت</span>
      </Link>
      <nav aria-label="Main" className="main-nav">
        {[...LINKS, ...extra].map((l) => (
          <NavLink key={l.to} to={l.to} className={({ isActive }) => (isActive ? "active" : "")}>
            {l.label}
            {l.count && trips.length > 0 && <span className="count">{trips.length}</span>}
          </NavLink>
        ))}
      </nav>
      <div className="bar-right">
        {!loading && (user ? <UserMenu /> : (
          <>
            <Link className="bar-signin" to="/login">Sign in</Link>
            <Link className="btn primary small bar-join" to="/register">Join free</Link>
          </>
        ))}
        <button className="burger" onClick={() => setDrawer((d) => !d)} aria-expanded={drawer} aria-label={drawer ? "Close menu" : "Open menu"}>
          {drawer ? <Icons.close width="22" height="22" /> : <Icons.menu width="22" height="22" />}
        </button>
      </div>
      {drawer && (
        <nav className="drawer" aria-label="Mobile">
          {[...LINKS, ...extra].map((l) => (
            <NavLink key={l.to} to={l.to}>{l.label}{l.count && trips.length > 0 && <span className="count">{trips.length}</span>}</NavLink>
          ))}
          {!user && <div className="drawer-auth"><Link className="btn ghost" to="/login">Sign in</Link><Link className="btn primary" to="/register">Join free</Link></div>}
        </nav>
      )}
    </header>
  );
}
