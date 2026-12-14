// AuthPage - sign in and sign up, with a choice of account type.
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import GoogleButton, { OrDivider } from "../components/auth/GoogleButton";
import { Icons } from "../components/common/Icons";
import PlaceArt from "../components/common/PlaceArt";
import BrandMark from "../components/layout/BrandMark";
import { HOME_FOR_ROLE, ROLE_LABELS, useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

const TYPE_ICON = { traveler: Icons.route, guide: Icons.flag, admin: Icons.shield };
const TYPE_TAG = { traveler: "nature", guide: "history", admin: "religious" };

/** 0..4, with a word, for the password meter. */
function strength(pw) {
  if (!pw) return { score: 0, word: "" };
  let s = 0;
  if (pw.length >= 8) s += 1;
  if (pw.length >= 12) s += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s += 1;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s += 1;
  if (new Set(pw).size < 4) s = 0;
  return { score: s, word: ["Too weak", "Weak", "Fair", "Good", "Strong"][s] };
}

function PasswordInput({ id, value, onChange, autoComplete, placeholder }) {
  const [show, setShow] = useState(false);
  return (
    <div className="pw-wrap">
      <input id={id} type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)}
             autoComplete={autoComplete} placeholder={placeholder} required minLength={8} maxLength={128} />
      <button type="button" className="pw-toggle" onClick={() => setShow((s) => !s)}
              aria-label={show ? "Hide password" : "Show password"}>
        {show ? <Icons.eyeOff width="18" height="18" /> : <Icons.eye width="18" height="18" />}
      </button>
    </div>
  );
}

export default function AuthPage({ mode }) {
  const isLogin = mode === "login";
  const { user, role, login, register, googleSignIn, config, loading } = useAuth();
  const notify = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get("next");

  const [form, setForm] = useState({ name: "", email: "", password: "", account_type: params.get("type") === "guide" ? "guide" : "traveler", guide_note: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [gError, setGError] = useState("");     // errors from Google sign-in show next to its button
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const meter = useMemo(() => strength(form.password), [form.password]);

  useEffect(() => { setError(""); setGError(""); }, [mode]);
  useEffect(() => { document.title = (isLogin ? "Sign in" : "Create account") + " · Smart Tourism"; }, [isLogin]);

  const done = (out) => {
    const first = out.user.name.split(" ")[0];
    const moved = out.claimed_trips ? ` ${out.claimed_trips} trip${out.claimed_trips > 1 ? "s" : ""} from this browser moved to your account.` : "";
    const isNew = out.created ?? !isLogin;
    const guideNote = isNew && out.user.guide_status === "pending" ? " Your guide application is with the admins." : "";
    notify((isNew ? `Welcome, ${first}!` : `Welcome back, ${first}.`) + moved + guideNote);
    navigate(next && next.startsWith("/") ? next : HOME_FOR_ROLE[out.role] || "/", { replace: true });
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      done(isLogin ? await login(form.email, form.password) : await register(form));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const withGoogle = async (credential) => {
    setBusy(true); setError(""); setGError("");
    try {
      // on sign-up the chosen account type goes along; on sign-in a new Google user becomes a traveler
      done(await googleSignIn(credential, isLogin ? {} : { account_type: form.account_type, guide_note: form.guide_note }));
    } catch (err) {
      setGError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const signInDemo = async (acc) => {
    setBusy(true); setError("");
    try { done(await login(acc.email, acc.password)); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  const types = config.account_types.length ? config.account_types : [
    { key: "traveler", label: "Traveler" }, { key: "guide", label: "Local guide" }, { key: "admin", label: "Admin" },
  ];

  return (
    <div className="auth">
      <aside className="auth-side">
        <svg className="auth-water" viewBox="0 0 600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="aw1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#76843F" /><stop offset="1" stopColor="#3E4A22" /></linearGradient>
            <linearGradient id="aw2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#2C86C0" /><stop offset="1" stopColor="#0F4268" /></linearGradient>
            <linearGradient id="aw3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0B2530" stopOpacity=".1" /><stop offset="1" stopColor="#0B2530" stopOpacity=".85" /></linearGradient>
          </defs>
          <rect width="600" height="900" fill="url(#aw1)" />
          <path d="M330 0c-60 140 70 250 0 400s80 300 20 500h250V0z" fill="url(#aw2)" />
          <g className="flow" fill="none" stroke="#fff" strokeOpacity=".22" strokeWidth="2" strokeLinecap="round">
            <path d="M200 0c-60 140 70 250 0 400s80 300 20 500" /><path d="M90 0c-60 140 70 250 0 400s80 300 20 500" />
            <path d="M450 0c-60 140 70 250 0 400s80 300 20 500" /><path d="M540 0c-60 140 70 250 0 400s80 300 20 500" />
          </g>
          <rect width="600" height="900" fill="url(#aw3)" />
        </svg>
        <div className="auth-side-inner">
          <Link to="/" className="auth-brand"><BrandMark /><span>Smart Tourism</span></Link>
          <div>
            <h2>{isLogin ? "Good to see you again." : "Your day out, saved and shared."}</h2>
            <p className="auth-side-lead">One account type for each way people use the planner.</p>
            <ul className="type-list">
              {types.map((t) => {
                const Icon = TYPE_ICON[t.key] || Icons.route;
                return (
                  <li key={t.key}>
                    <span className="type-dot"><Icon width="18" height="18" /></span>
                    <div><b>{t.label}</b>{t.text && <small>{t.text}</small>}</div>
                  </li>
                );
              })}
            </ul>
          </div>
          <p className="auth-side-fine">Guests can still plan trips without an account. Trips you saved as a guest move to your account when you sign in.</p>
        </div>
      </aside>

      <main className="auth-main" id="main">
        <div className="auth-card">
          <Link to="/" className="auth-back"><Icons.arrow width="16" height="16" className="flip" />Back to the site</Link>
          <h1>{isLogin ? "Sign in" : "Create your account"}</h1>
          <p className="auth-sub">
            {isLogin ? <>New here? <Link to={`/register${next ? `?next=${encodeURIComponent(next)}` : ""}`}>Create an account</Link></>
                     : <>Already have one? <Link to={`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`}>Sign in</Link></>}
          </p>

          {!loading && user && (
            <div className="status ok">
              You are signed in as <b>{user.name}</b> ({ROLE_LABELS[role]}). <Link to={HOME_FOR_ROLE[role]}>Go to your page</Link>
            </div>
          )}

          {isLogin && config.google_client_id && (
            <div className="google-block">
              <GoogleButton mode="signin" onCredential={withGoogle} disabled={busy} />
              {gError && <p className="status error" role="alert">{gError}</p>}
              <OrDivider>or sign in with email</OrDivider>
            </div>
          )}

          <form className="auth-form" onSubmit={submit} noValidate={false}>
            {!isLogin && (
              <fieldset className="type-pick">
                <legend>Account type</legend>
                {types.filter((t) => t.self_signup !== false).map((t) => (
                  <label key={t.key} className={"type-card" + (form.account_type === t.key ? " on" : "")}>
                    <input type="radio" name="account_type" value={t.key} checked={form.account_type === t.key}
                           onChange={() => set("account_type")(t.key)} />
                    <PlaceArt tag={TYPE_TAG[t.key]} name={t.key} className="type-art" />
                    <span className="type-name">{t.label}</span>
                    <span className="type-text">{t.key === "guide" ? "Edit place details · needs approval" : "Plan, save and rate trips"}</span>
                  </label>
                ))}
              </fieldset>
            )}

            {!isLogin && config.google_client_id && (
              <div className="google-block">
                <GoogleButton mode="signup" onCredential={withGoogle} disabled={busy} />
                {gError && <p className="status error" role="alert">{gError}</p>}
                <p className="google-hint">
                  {form.account_type === "guide" ? "Signs you up as a local guide applicant." : "Signs you up as a traveler."} We only get your name, email and photo.
                </p>
                <OrDivider>or sign up with email</OrDivider>
              </div>
            )}
            {!isLogin && (
              <label className="fld"><span>Full name</span>
                <input type="text" value={form.name} onChange={(e) => set("name")(e.target.value)} autoComplete="name" required maxLength={60} placeholder="Ayesha Khan" />
              </label>
            )}
            <label className="fld"><span>Email</span>
              <input type="email" value={form.email} onChange={(e) => set("email")(e.target.value)} autoComplete="email" required placeholder="you@example.com" />
            </label>
            <label className="fld" htmlFor="pw"><span>Password</span>
              <PasswordInput id="pw" value={form.password} onChange={set("password")}
                             autoComplete={isLogin ? "current-password" : "new-password"}
                             placeholder={isLogin ? "Your password" : "At least 8 characters"} />
            </label>
            {!isLogin && form.password && (
              <div className={`meter s${meter.score}`} aria-live="polite">
                <span className="meter-track"><span /></span><small>{meter.word}</small>
              </div>
            )}
            {!isLogin && form.account_type === "guide" && (
              <label className="fld"><span>Why should you be a guide? <em>(optional)</em></span>
                <textarea rows="3" maxLength={300} value={form.guide_note} onChange={(e) => set("guide_note")(e.target.value)}
                          placeholder="e.g. I run heritage walks in Taxila and know the museum hours." />
              </label>
            )}

            {error && <p className="status error" role="alert">{error}</p>}
            <button className="btn primary wide" type="submit" disabled={busy}>
              {busy ? <span className="spinner light" aria-hidden="true" /> : null}
              {isLogin ? "Sign in" : form.account_type === "guide" ? "Create account and apply" : "Create account"}
            </button>
            <Link className="btn ghost wide" to={next && next.startsWith("/") && next !== "/account" ? next : "/plan"}>Continue as guest</Link>
          </form>

          {isLogin && config.demo_accounts.length > 0 && (
            <div className="demo">
              <p className="demo-title"><Icons.spark width="16" height="16" />Demo accounts <small>(local development only)</small></p>
              <div className="demo-grid">
                {config.demo_accounts.map((a) => {
                  const Icon = TYPE_ICON[a.role] || Icons.route;
                  return (
                    <button key={a.email} type="button" className={"demo-btn " + a.role} onClick={() => signInDemo(a)} disabled={busy}>
                      <Icon width="18" height="18" /><b>{ROLE_LABELS[a.role]}</b><small>{a.email}</small>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
