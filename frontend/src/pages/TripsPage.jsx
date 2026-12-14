import { Link, useNavigate } from "react-router-dom";
import PageHeader from "../components/layout/PageHeader";
import TripCard from "../components/trips/TripCard";
import { Icons } from "../components/common/Icons";
import { useAuth } from "../context/AuthContext";
import { usePlanner } from "../context/PlannerContext";

export default function TripsPage() {
  const { trips, openTrip, deleteTrip } = usePlanner();
  const { user } = useAuth();
  const navigate = useNavigate();

  const open = async (id) => {
    if (await openTrip(id)) navigate("/plan", { state: { scrollToResults: true } });
  };

  return (
    <>
      <PageHeader eyebrow="Saved trips" title="Your trips">
        {user ? "Plans saved to your account. Open them on any device where you sign in."
              : "Plans you saved in this browser. They are stored on the server and private to this browser."}
      </PageHeader>
      <div className="page-body">
        {!user && (
          <div className="nudge reveal">
            <span className="nudge-icon"><Icons.shield width="22" height="22" /></span>
            <div><b>Keep your trips on every device</b><p>Create a free traveler account. Trips saved here move to it automatically.</p></div>
            <div className="nudge-actions"><Link className="btn ghost small" to="/login?next=/trips">Sign in</Link><Link className="btn primary small" to="/register?next=/trips">Create account</Link></div>
          </div>
        )}
        {trips.length === 0 ? (
          <div className="empty-state">
            <div className="empty-art" aria-hidden="true"><Icons.route width="34" height="34" /></div>
            <h2>No saved trips yet</h2>
            <p>Build a plan and press “Save trip”, or start from a ready-made trip on the home page.</p>
            <div className="actions center">
              <Link className="btn primary" to="/plan">Plan a trip</Link>
              <Link className="btn ghost" to="/">See sample trips</Link>
            </div>
          </div>
        ) : (
          <ul className="trip-grid">
            {trips.map((t) => <TripCard key={t.id} trip={t} onOpen={open} onDelete={deleteTrip} />)}
          </ul>
        )}
      </div>
    </>
  );
}
