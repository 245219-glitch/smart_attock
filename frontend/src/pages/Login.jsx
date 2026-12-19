import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth";
import GoogleButton from "../components/GoogleButton";
import Photo from "../components/Photo";
import { useI18n } from "../i18n";

export default function Login({ notify }) {
  const { login, register, google } = useAuth();
  const { t, error } = useI18n();
  const navigate = useNavigate();
  const { state } = useLocation();
  const from = ["/planner", "/lab", "/trips", "/places"].includes(state?.from) ? state.from : "/";
  const [isNew, setIsNew] = useState(!!state?.isNew);
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function enter(action) {
    setBusy(true); setProblem(null);
    try {
      const r = await action();
      notify(r.password_removed ? t("login.passwordRemoved") : t("login.welcome", { name: r.user.name }));
      navigate(from, { replace: true });
    } catch (e) { setProblem(e); setBusy(false); }
  }
  const submit = (e) => { e.preventDefault(); enter(() => (isNew ? register(f.name.trim(), f.email.trim(), f.password) : login(f.email.trim(), f.password))); };

  return (
    <div className="login-page">
      <div className="login-photo"><Photo place="Saidpur Village" /></div>
      <section>
        <h1>{t(isNew ? "login.titleNew" : "login.title")}</h1>
        {from !== "/" && <p className="locked-note" role="status">{t("login.needed", { page: t(`nav.${from.slice(1)}`) })}</p>}
        <p>{t("login.why")}</p>
        <GoogleButton onCredential={(c) => enter(() => google(c))} />
        <form onSubmit={submit} noValidate>
          {isNew && <div className="field"><label htmlFor="a-name">{t("login.name")}</label><input id="a-name" autoComplete="name" value={f.name} onChange={set("name")} /></div>}
          <div className="field"><label htmlFor="a-email">{t("login.email")}</label><input id="a-email" type="email" dir="ltr" autoComplete="email" value={f.email} onChange={set("email")} /></div>
          <div className="field">
            <label htmlFor="a-pass">{t("login.password")}</label>
            <div className="pass"><input id="a-pass" dir="ltr" type={show ? "text" : "password"} autoComplete={isNew ? "new-password" : "current-password"} value={f.password} onChange={set("password")} aria-describedby={isNew ? "pass-hint" : undefined} />
              <button type="button" className="link" aria-pressed={show} onClick={() => setShow(!show)}>{t(show ? "login.hide" : "login.show")}</button></div>
            {isNew && <p className="hint" id="pass-hint">{t("login.passHint")}</p>}
          </div>
          <p className="message" role="alert">{problem && error(problem)}</p>
          <button className="btn primary wide" disabled={busy}>{t(busy ? "login.wait" : isNew ? "login.create" : "login.go")}</button>
        </form>
        <p className="login-alt"><button type="button" className="link" onClick={() => { setIsNew(!isNew); setProblem(null); }}>{t(isNew ? "login.toOld" : "login.toNew")}</button>
          <Link className="link" to="/">{t("login.back")}</Link></p>
      </section>
    </div>
  );
}