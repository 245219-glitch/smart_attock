import { duration } from "../api";
import { Icons } from "./Icons";

export default function SavedTrips({ trips, onOpen, onDelete }) {
  return (
    <section className="saved" id="saved">
      <div className="saved-inner">
        <h2>Saved trips</h2>
        <p className="sub">Stored in the database, so they are still here after a refresh.</p>
        {trips.length === 0 ? (
          <div className="empty"><p>No saved trips yet. Build a plan above and press “Save trip”.</p></div>
        ) : (
          <ul className="trip-grid">
            {trips.map((t) => (
              <li key={t.id} className="trip-card">
                <h3>{t.title}</h3>
                <p className="meta">
                  <Icons.route width="15" height="15" />{t.start} → {t.stops.length} stop{t.stops.length === 1 ? "" : "s"}
                  <span className="dotsep" /><Icons.clock width="15" height="15" />{duration(t.summary.total_minutes)}
                </p>
                <p className="stoplist">{t.stops.join(" · ") || "No stops"}</p>
                <div className="trip-actions">
                  <button className="btn ghost small" onClick={() => onOpen(t.id)}>Open on map</button>
                  <button className="icon-btn" aria-label={`Delete ${t.title}`} onClick={() => onDelete(t.id)}><Icons.trash width="18" height="18" /></button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
