import { useEffect } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useAuth } from "../auth";
import { useI18n } from "../i18n";
import { useSettings } from "../settings";
import { Icons } from "./Icons";

const LINKS = [["/", "home"], ["/planner", "planner"], ["/lab", "lab"], ["/trips", "trips"], ["/places", "places"]];

export default function Layout({ tripCount, toast, children }) {
  const { t, lang } = useI18n();
  const { dark, update } = useSettings();
  const { user } = useAuth();
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  return (
    <>
      <a className="skip" href="#content" onClick={(e) => { e.preventDefault(); document.getElementById("content").focus(); }}>{t("app.skip")}</a>
      <header className={"top" + (pathname === "/" ? " over" : "")}>
        <div className="top-in">
          <NavLink to="/" className="brand">
            <svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M9 24c0-6 14-6 14-12" /><circle cx="9" cy="24" r="3" fill="currentColor" /><circle cx="23" cy="8" r="4" /></svg>
            <span>{t("app.name")}</span>
          </NavLink>
          <nav aria-label={t("nav.main")}>
            {LINKS.map(([to, key]) => {
              const Icon = Icons[key];
              return (
                <NavLink key={to} to={to} end={to === "/"}>
                  <Icon /><span>{t(`nav.${key}`)}</span>
                  {key === "trips" && tripCount > 0 && <em>{tripCount}</em>}
                </NavLink>
              );
            })}
          </nav>
          <div className="top-tools">
            <button type="button" className="tool lang" lang={lang === "ur" ? "en" : "ur"} onClick={() => update({ lang: lang === "ur" ? "en" : "ur" })}>
              {lang === "ur" ? "English" : "اردو"}
            </button>
            <button type="button" className="tool" aria-label={t(dark ? "nav.toLight" : "nav.toDark")} title={t(dark ? "nav.toLight" : "nav.toDark")}
                    onClick={() => update({ theme: dark ? "light" : "dark" })}>{dark ? <Icons.sun /> : <Icons.moon />}</button>
            <NavLink to="/settings" className="tool" aria-label={t("nav.settings")} title={t("nav.settings")}><Icons.gear /></NavLink>
            {user
              ? <NavLink to="/settings" className="tool who" aria-label={user.name} title={user.name}>{user.name.trim().charAt(0).toUpperCase()}</NavLink>
              : <NavLink to="/login" className="tool login">{t("nav.login")}</NavLink>}
          </div>
        </div>
      </header>
      <main id="content" tabIndex={-1}>{children}</main>
      <footer className="foot">
        <div className="foot-in">
          <div><strong>{t("app.name")}</strong><p>{t("app.foot")}</p></div>
          <ul>
            {LINKS.slice(1).map(([to, key]) => <li key={to}><Link to={to}>{t(`nav.${key}`)}</Link></li>)}
            <li><Link to="/settings">{t("nav.settings")}</Link></li>
            <li><Link to="/credits">{t("credits.link")}</Link></li>
          </ul>
        </div>
      </footer>
      <div className={"toast" + (toast ? " show" : "")} role="status">{toast}</div>
    </>
  );
}

export function PageHead({ title, sub, children }) {
  return (
    <header className="page-head">
      <div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>
      {children}
    </header>
  );
}

export function Choice({ name, value, onChange, options }) {
  return (
    <div className="choice" role="radiogroup" aria-label={name}>
      {options.map((o) => (
        <label key={o.value}>
          <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
          <span>{o.label}{o.hint && <small>{o.hint}</small>}</span>
        </label>
      ))}
    </div>
  );
}
