// AdminPage - users and roles, guide approvals, the edit log and visitor feedback.
import { useCallback, useEffect, useState } from "react";
import { api } from "../api/client";
import { Icons } from "../components/common/Icons";
import { ErrorBox, Loading } from "../components/common/Status";
import PageHeader from "../components/layout/PageHeader";
import { ROLE_LABELS, useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { plural } from "../lib/format";
import { Avatar, RoleBadge } from "./AccountPage";

const ago = (iso) => {
  if (!iso) return "never";
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
};

function Stars({ n }) {
  return <span className="stars" aria-label={`${n} of 5`}>{[1, 2, 3, 4, 5].map((i) => <Icons.star key={i} width="15" height="15" className={i <= n ? "on" : ""} />)}</span>;
}

function Overview({ data, onDecide, pending }) {
  const tiles = [
    { label: "Accounts", value: data.users_total, sub: `${plural(data.users.traveler, "traveler")} · ${plural(data.users.guide, "guide")} · ${plural(data.users.admin, "admin")}`, icon: Icons.users },
    { label: "Guide applications", value: data.pending_guides, sub: data.pending_guides ? "waiting for you" : "all handled", icon: Icons.flag, hot: data.pending_guides > 0 },
    { label: "Saved trips", value: data.trips, sub: `${data.trips_on_accounts} on accounts`, icon: Icons.save },
    { label: "Plan rating", value: data.rating_avg ?? "—", sub: plural(data.feedback, "rating"), icon: Icons.star },
  ];
  return (
    <>
      <ul className="tile-grid">
        {tiles.map(({ label, value, sub, icon: Icon, hot }) => (
          <li key={label} className={"tile" + (hot ? " hot" : "")}>
            <span className="tile-icon"><Icon width="20" height="20" /></span>
            <b>{value}</b><span className="tile-label">{label}</span><small>{sub}</small>
          </li>
        ))}
      </ul>

      <div className="admin-two">
        <section className="panel">
          <h2 className="panel-title"><Icons.flag width="20" height="20" />Guide applications</h2>
          {pending.length === 0 ? <p className="muted">No applications waiting.</p> : (
            <ul className="apply-list">
              {pending.map((u) => (
                <li key={u.id}>
                  <Avatar name={u.name} src={u.avatar_url} />
                  <div className="grow"><b>{u.name}</b><small>{u.email}</small>{u.guide_note && <q>{u.guide_note}</q>}</div>
                  <div className="apply-actions">
                    <button className="btn primary small" onClick={() => onDecide(u, "approve")}><Icons.check width="16" height="16" />Approve</button>
                    <button className="btn ghost small" onClick={() => onDecide(u, "reject")}>Decline</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <h2 className="panel-title"><Icons.edit width="20" height="20" />Recent place edits</h2>
          {data.recent_edits.length === 0 ? <p className="muted">No edits yet. Guides' changes will show up here.</p> : (
            <ul className="edit-log">
              {data.recent_edits.map((e) => (
                <li key={e.id}>
                  <div><b>{e.place}</b> <span className="muted">by {e.by} · {ago(e.created_at)}</span></div>
                  <ul>{Object.entries(e.changes).map(([k, [a, b]]) => (
                    <li key={k}><code>{k}</code> {k === "description" ? "rewritten" : <><s>{String(a)}</s> → <b>{String(b)}</b></>}</li>
                  ))}</ul>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

function Users({ users, me, onChange, filters, setFilters }) {
  return (
    <section className="panel">
      <div className="users-tools">
        <input type="search" placeholder="Search by name or email" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} aria-label="Search users" />
        <select value={filters.role} onChange={(e) => setFilters({ ...filters, role: e.target.value })} aria-label="Filter by role">
          <option value="">All roles</option>
          {Object.entries(ROLE_LABELS).filter(([k]) => k !== "guest").map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <div className="table-wrap">
        <table className="data-table users-table">
          <thead><tr><th>User</th><th>Role</th><th>Trips</th><th>Last sign-in</th><th>Status</th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className={u.active ? "" : "off"}>
                <td><div className="user-cell"><Avatar name={u.name} src={u.avatar_url} size="sm" /><div><b>{u.name}{u.id === me.id && <span className="you">you</span>}</b><small>{u.email}{u.google_linked && <span className="g-chip">Google</span>}</small></div></div></td>
                <td>
                  <select className="role-select" value={u.role} disabled={u.id === me.id} aria-label={`Role of ${u.name}`}
                          onChange={(e) => onChange(u, { role: e.target.value })}>
                    <option value="traveler">Traveler</option><option value="guide">Local guide</option><option value="admin">Admin</option>
                  </select>
                  {u.guide_status === "pending" && <span className="pending-dot">applied</span>}
                </td>
                <td>{u.trips}</td>
                <td className="muted">{ago(u.last_login_at)}</td>
                <td>
                  <label className={"switch" + (u.id === me.id ? " disabled" : "")}>
                    <input type="checkbox" checked={u.active} disabled={u.id === me.id} onChange={(e) => onChange(u, { active: e.target.checked })} />
                    <span className="switch-ui" /><span className="switch-label">{u.active ? "Active" : "Disabled"}</span>
                  </label>
                </td>
              </tr>
            ))}
            {users.length === 0 && <tr><td colSpan="5" className="muted">No users match.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Feedback({ rows }) {
  if (!rows) return <Loading text="Loading feedback…" />;
  if (rows.length === 0) return <div className="empty-state"><h2>No ratings yet</h2><p>Visitors rate plans from the planner results.</p></div>;
  return (
    <ul className="feedback-list">
      {rows.map((f) => (
        <li key={f.id} className="panel">
          <div className="fb-top"><Stars n={f.rating} /><span className="muted">{ago(f.created_at)}</span></div>
          <p className="fb-route">{f.request.start || "?"} → {(f.request.stops || []).join(" · ") || "no stops"}</p>
          {f.comment && <q>{f.comment}</q>}
        </li>
      ))}
    </ul>
  );
}

export default function AdminPage() {
  const { user } = useAuth();
  const notify = useToast();
  const [tab, setTab] = useState("overview");
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [pending, setPending] = useState([]);
  const [feedback, setFeedback] = useState(null);
  const [filters, setFilters] = useState({ q: "", role: "" });
  const [error, setError] = useState("");

  const loadOverview = useCallback(() => Promise.all([api.adminOverview(), api.adminUsers({ pending: 1 })])
    .then(([o, p]) => { setOverview(o); setPending(p); }).catch((e) => setError(e.message)), []);
  const loadUsers = useCallback(() => {
    const params = {};
    if (filters.q) params.q = filters.q;
    if (filters.role) params.role = filters.role;
    return api.adminUsers(params).then(setUsers).catch((e) => setError(e.message));
  }, [filters]);

  useEffect(() => { loadOverview(); }, [loadOverview]);
  useEffect(() => { const t = setTimeout(loadUsers, 200); return () => clearTimeout(t); }, [loadUsers]);
  useEffect(() => { if (tab === "feedback" && feedback === null) api.adminFeedback().then(setFeedback).catch((e) => setError(e.message)); }, [tab, feedback]);

  const change = async (u, data) => {
    try {
      await api.adminUpdateUser(u.id, data);
      notify(data.guide_decision ? `${u.name} ${data.guide_decision === "approve" ? "is now a guide" : "was declined"}` : `${u.name} updated`);
      loadUsers(); loadOverview();
    } catch (e) { notify(e.message); }
  };

  const TABS = [
    { key: "overview", label: "Overview", icon: Icons.grid, count: pending.length },
    { key: "users", label: "Users", icon: Icons.users },
    { key: "feedback", label: "Feedback", icon: Icons.chat },
  ];

  return (
    <>
      <PageHeader eyebrow="Admin" title="Run the planner">
        Approve guides, manage who can do what, and see how visitors rate their plans.
      </PageHeader>
      <div className="page-body">
        <nav className="seg" aria-label="Admin sections">
          {TABS.map(({ key, label, icon: Icon, count }) => (
            <button key={key} className={tab === key ? "on" : ""} onClick={() => setTab(key)} aria-pressed={tab === key}>
              <Icon width="17" height="17" />{label}{count > 0 && <span className="count">{count}</span>}
            </button>
          ))}
        </nav>
        <ErrorBox>{error}</ErrorBox>
        {tab === "overview" && (overview ? <Overview data={overview} pending={pending} onDecide={(u, d) => change(u, { guide_decision: d })} /> : <Loading />)}
        {tab === "users" && <Users users={users} me={user} onChange={change} filters={filters} setFilters={setFilters} />}
        {tab === "feedback" && <Feedback rows={feedback} />}
      </div>
    </>
  );
}
