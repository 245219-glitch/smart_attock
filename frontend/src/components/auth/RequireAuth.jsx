// RequireAuth - wraps a page that needs a signed-in user, optionally with a permission.
import { Link, Navigate, useLocation } from "react-router-dom";
import { ROLE_LABELS, useAuth } from "../../context/AuthContext";
import { Icons } from "../common/Icons";
import { Loading } from "../common/Status";
import PageHeader from "../layout/PageHeader";

export default function RequireAuth({ permission, children }) {
  const { user, role, loading, can } = useAuth();
  const location = useLocation();

  if (loading) return <div className="page-body pad-top"><Loading text="Checking your account…" /></div>;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />;
  if (permission && !can(permission)) {
    return (
      <>
        <PageHeader eyebrow="No access" title="This area is not part of your account" />
        <div className="page-body">
          <div className="empty-state">
            <div className="empty-art lock" aria-hidden="true"><Icons.shield width="34" height="34" /></div>
            <h2>Signed in as a {ROLE_LABELS[role].toLowerCase()}</h2>
            <p>This page is for {permission === "places:edit" ? "local guides and admins" : "admins"} only.
              {role === "traveler" && permission === "places:edit" && " You can apply to become a guide from your account."}</p>
            <div className="actions center">
              <Link className="btn primary" to="/account">Go to my account</Link>
              <Link className="btn ghost" to="/plan">Plan a trip</Link>
            </div>
          </div>
        </div>
      </>
    );
  }
  return children;
}
