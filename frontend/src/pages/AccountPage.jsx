// AccountPage - the signed-in user's profile, password, guide application and sessions.
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api/client";
import GoogleButton from "../components/auth/GoogleButton";
import { Icons } from "../components/common/Icons";
import PageHeader from "../components/layout/PageHeader";
import { ROLE_LABELS, useAuth } from "../context/AuthContext";
import { usePlanner } from "../context/PlannerContext";
import { useSetup } from "../context/SetupContext";
import { useToast } from "../context/ToastContext";

export function Avatar({ name = "", src = "", size = "md" }) {
  const [broken, setBroken] = useState(false);
  const initials = name.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "?";
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return (
    <span className={"avatar " + size} style={{ "--hue": h }} aria-hidden="true">
      {src && !broken ? <img src={src} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} /> : initials}
    </span>
  );
}

function GoogleG() {
  return (
    <svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.9 6.2C12.4 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z" />
      <path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.2C1 16.5 0 20.1 0 24s1 7.5 2.6 10.8l7.9-6.2z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-5 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.2C6.6 42.6 14.6 48 24 48z" />
    </svg>
  );
}

export function RoleBadge({ role }) {
  return <span className={"role-badge " + role}>{ROLE_LABELS[role] || role}</span>;
}

const ROLE_CAN = {
  traveler: ["Plan trips and use the algorithm lab", "Keep saved trips on your account, on any device", "Rate plans to train the ranking model"],
  guide: ["Everything a traveler can do", "Edit place hours, visit times, tags and descriptions", "Your edits are logged with your name"],
  admin: ["Everything a guide can do", "Manage users, roles and guide applications", "Read visitor feedback and the edit log"],
};

export default function AccountPage() {
  const { user, role, updateMe, logout, logoutEverywhere, requestGuide, googleLink, googleUnlink, refresh } = useAuth();
  const { setup } = useSetup();
  const { trips } = usePlanner();
  const notify = useToast();
  const navigate = useNavigate();

  const [profile, setProfile] = useState({ name: user.name, home_start: user.home_start || "" });
  const [pw, setPw] = useState({ current: "", next: "" });
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState({});
  useEffect(() => { setProfile({ name: user.name, home_start: user.home_start || "" }); }, [user]);

  const run = (key, fn) => async (e) => {
    e?.preventDefault();
    setMsg((m) => ({ ...m, [key]: null }));
    try { await fn(); } catch (err) { setMsg((m) => ({ ...m, [key]: err.message })); }
  };

  const saveProfile = run("profile", async () => { await updateMe(profile); notify("Profile saved"); });
  const savePw = run("pw", async () => {
    await api.changePassword(pw.current, pw.next);
    setPw({ current: "", next: "" });
    await refresh();
    notify(user.has_password ? "Password changed. Other devices were signed out." : "Password set. You can now sign in with email too.");
  });
  const linkGoogle = async (credential) => {
    setMsg((m) => ({ ...m, google: null }));
    try { await googleLink(credential); notify("Google connected. You can sign in with it now."); }
    catch (err) { setMsg((m) => ({ ...m, google: err.message })); }
  };
  const unlinkGoogle = run("google", async () => { await googleUnlink(); notify("Google disconnected"); });
  const apply = run("guide", async () => { await requestGuide(note); notify("Application sent to the admins"); });
  const signOut = async () => { await logout(); notify("Signed out"); navigate("/"); };
  const signOutAll = async () => { await logoutEverywhere(); notify("Signed out on every device"); navigate("/"); };

  const since = new Date(user.created_at).toLocaleDateString(undefined, { month: "long", year: "numeric" });

  return (
    <>
      <PageHeader eyebrow="Your account" title={`Salaam, ${user.name.split(" ")[0]}`}>
        Manage your profile, your password and what your account can do.
      </PageHeader>
      <div className="page-body account-grid">
        <section className="panel profile-card reveal">
          <div className="profile-top">
            <Avatar name={user.name} src={user.avatar_url} size="lg" />
            <div>
              <h2>{user.name}</h2>
              <p className="muted">{user.email}</p>
              <p className="profile-meta"><RoleBadge role={role} /><span>Member since {since}</span></p>
            </div>
          </div>
          <dl className="mini-stats">
            <div><dt>{trips.length}</dt><dd>saved trips</dd></div>
            <div><dt>{user.home_start || "—"}</dt><dd>home start</dd></div>
          </dl>
          <h3 className="sub">With {role === "admin" ? "an" : "a"} {ROLE_LABELS[role].toLowerCase()} account you can</h3>
          <ul className="can-list">{ROLE_CAN[role].map((t) => <li key={t}><Icons.check width="16" height="16" />{t}</li>)}</ul>
          <div className="actions">
            <Link className="btn primary small" to="/trips"><Icons.save width="16" height="16" />My trips</Link>
            {role !== "traveler" && <Link className="btn ghost small" to="/guide"><Icons.edit width="16" height="16" />Edit places</Link>}
            {role === "admin" && <Link className="btn ghost small" to="/admin"><Icons.grid width="16" height="16" />Admin</Link>}
          </div>
        </section>

        <div className="account-forms">
          <form className="panel reveal" onSubmit={saveProfile}>
            <h2 className="panel-title"><Icons.user width="20" height="20" />Profile</h2>
            <label className="fld"><span>Name</span>
              <input type="text" value={profile.name} maxLength={60} required onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
            </label>
            <label className="fld"><span>Usual starting point</span>
              <select value={profile.home_start} onChange={(e) => setProfile({ ...profile, home_start: e.target.value })}>
                <option value="">No preference</option>
                {setup?.starts.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
              </select>
              <small className="hint">The planner starts from here when you open it.</small>
            </label>
            {msg.profile && <p className="status error">{msg.profile}</p>}
            <button className="btn primary small" type="submit">Save profile</button>
          </form>

          <section className="panel reveal">
            <h2 className="panel-title"><Icons.key width="20" height="20" />Sign-in methods</h2>
            <ul className="methods">
              <li className={"method" + (user.google_linked ? " on" : "")}>
                <span className="method-icon g"><GoogleG /></span>
                <div className="grow">
                  <b>Google</b>
                  <small>{user.google_linked ? "Connected. Use the Google button to sign in." : "Sign in with one tap using your Google account."}</small>
                </div>
                {user.google_linked ? (
                  <button className="btn ghost small" type="button" onClick={unlinkGoogle} disabled={!user.has_password}
                          title={user.has_password ? "" : "Set a password first"}>Disconnect</button>
                ) : (
                  <div className="method-google"><GoogleButton mode="link" onCredential={linkGoogle} /></div>
                )}
              </li>
              <li className={"method" + (user.has_password ? " on" : "")}>
                <span className="method-icon"><Icons.key width="20" height="20" /></span>
                <div className="grow">
                  <b>Email and password</b>
                  <small>{user.has_password ? user.email : "No password yet. Set one to sign in without Google."}</small>
                </div>
                <span className={"method-state" + (user.has_password ? " on" : "")}>{user.has_password ? "On" : "Off"}</span>
              </li>
            </ul>
            {msg.google && <p className="status error">{msg.google}</p>}
            {user.google_linked && !user.has_password && <p className="hint">Set a password before disconnecting Google, so you can still sign in.</p>}

            <form className="pw-form" onSubmit={savePw}>
              <h3 className="sub">{user.has_password ? "Change password" : "Set a password"}</h3>
              {user.has_password && (
                <label className="fld"><span>Current password</span>
                  <input type="password" autoComplete="current-password" value={pw.current} required onChange={(e) => setPw({ ...pw, current: e.target.value })} />
                </label>
              )}
              <label className="fld"><span>{user.has_password ? "New password" : "Password"}</span>
                <input type="password" autoComplete="new-password" minLength={8} value={pw.next} required onChange={(e) => setPw({ ...pw, next: e.target.value })} />
              </label>
              {msg.pw && <p className="status error">{msg.pw}</p>}
              <button className="btn primary small" type="submit">{user.has_password ? "Change password" : "Set password"}</button>
            </form>
          </section>

          {role === "traveler" && (
            <form className="panel guide-apply reveal" onSubmit={apply}>
              <h2 className="panel-title"><Icons.flag width="20" height="20" />Become a local guide</h2>
              {user.guide_status === "pending" ? (
                <p className="status wait-box">Your application is waiting for an admin. You will get guide access as soon as it is approved.</p>
              ) : (
                <>
                  <p className="muted">Guides keep opening hours and descriptions accurate for everyone.
                    {user.guide_status === "rejected" && " Your last application was not approved, but you can apply again."}</p>
                  <label className="fld"><span>A line about you <em>(optional)</em></span>
                    <textarea rows="2" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. I lead walks around Attock Fort." />
                  </label>
                  {msg.guide && <p className="status error">{msg.guide}</p>}
                  <button className="btn ghost small" type="submit">Apply</button>
                </>
              )}
            </form>
          )}

          <section className="panel reveal">
            <h2 className="panel-title"><Icons.logout width="20" height="20" />Sessions</h2>
            <p className="muted">Signed in on a shared or lost device? Sign out everywhere ends every session at once.</p>
            <div className="actions">
              <button className="btn ghost small" onClick={signOut}>Sign out</button>
              <button className="btn danger small" onClick={signOutAll}>Sign out everywhere</button>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
