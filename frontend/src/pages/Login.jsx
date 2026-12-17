import { useState } from "react";
import { useAuth } from "../auth";

export default function Login() {
  const { login, register, continueAsGuest } = useAuth();
  const [mode, setMode] = useState("login");           // login | register
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const signup = mode === "register";

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (signup && name.trim().length < 2) return setError("Please enter your name.");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return setError("Please enter a valid email address.");
    if (signup && password.length < 8) return setError("Password must be at least 8 characters.");
    if (!password) return setError("Please enter your password.");
    setBusy(true);
    try {
      if (signup) await register(name.trim(), email.trim(), password);
      else await login(email.trim(), password);
    } catch (err) {
      setError(err.message || "Something went wrong. Is the Flask server running?");
    } finally { setBusy(false); }
  }

  return (
    <main className="auth">
      <section className="auth-hero" aria-hidden="true">
        <svg viewBox="0 0 40 40" width="64" height="64">
          <circle cx="20" cy="20" r="20" fill="#F0A21A" />
          <path d="M7 15 C 12 10, 15 20, 20 15 S 28 10, 33 15" fill="none" stroke="#5E6C37" strokeWidth="3.4" strokeLinecap="round" />
          <path d="M7 22 C 12 17, 15 27, 20 22 S 28 17, 33 22" fill="none" stroke="#0B2530" strokeWidth="3.4" strokeLinecap="round" />
          <path d="M7 29 C 12 24, 15 34, 20 29 S 28 24, 33 29" fill="none" stroke="#1E6AA0" strokeWidth="3.4" strokeLinecap="round" />
        </svg>
        <h1>Smart Attock</h1>
        <p>Plan a day around Attock, Taxila and Islamabad. A* finds each drive and checks every stop is open when you arrive.</p>
        <ul>
          <li>25 places across the region</li>
          <li>Fastest or shortest routes</li>
          <li>Save trips to your account</li>
        </ul>
      </section>

      <section className="auth-card" aria-labelledby="auth-title">
        <div className="auth-tabs" role="tablist">
          <button role="tab" aria-selected={!signup} className={!signup ? "on" : ""} onClick={() => { setMode("login"); setError(""); }}>Log in</button>
          <button role="tab" aria-selected={signup} className={signup ? "on" : ""} onClick={() => { setMode("register"); setError(""); }}>Create account</button>
        </div>
        <h2 id="auth-title">{signup ? "Create your account" : "Welcome back"}</h2>
        <p className="muted">{signup ? "It takes ten seconds. Your trips are saved to your account." : "Log in to see your saved trips."}</p>

        <form onSubmit={submit} noValidate>
          {signup && (
            <div className="field">
              <label htmlFor="a-name">Your name</label>
              <input id="a-name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
          )}
          <div className="field">
            <label htmlFor="a-email">Email</label>
            <input id="a-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="a-pass">Password</label>
            <div className="pass-wrap">
              <input id="a-pass" type={show ? "text" : "password"} autoComplete={signup ? "new-password" : "current-password"}
                     value={password} onChange={(e) => setPassword(e.target.value)} aria-describedby={signup ? "pass-hint" : undefined} />
              <button type="button" className="pass-toggle" onClick={() => setShow(!show)} aria-pressed={show}>{show ? "Hide" : "Show"}</button>
            </div>
            {signup && <small id="pass-hint" className="muted">At least 8 characters.</small>}
          </div>
          <p className={"message" + (error ? " error" : "")} role="alert" aria-live="assertive">{error}</p>
          <button className="btn primary wide" type="submit" disabled={busy}>{busy ? "Please wait…" : signup ? "Create account" : "Log in"}</button>
        </form>

        <div className="auth-or"><span>or</span></div>
        <button className="btn ghost wide" type="button" onClick={continueAsGuest}>Continue as guest</button>
        <p className="muted small-text auth-note">Guests can plan trips and compare algorithms. Trips saved as a guest are shared with other guests on this server, and editing places needs an account.</p>
      </section>
    </main>
  );
}