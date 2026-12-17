import { Link } from "react-router-dom";
import { useAuth } from "../auth";
import { PageHead } from "../components/Layout";
import TripList from "../components/TripList";
import { useI18n } from "../i18n";

export default function Trips({ trips, onOpen, onDelete }) {
  const { t } = useI18n();
  const { user } = useAuth();
  return (
    <div className="page narrow">
      <PageHead title={t("trips.title")} sub={t(user ? "trips.sub" : "trips.guest")} />
      {trips.length === 0
        ? <div className="board empty"><p>{t("trips.empty")}</p><Link className="btn primary" to="/planner">{t("nav.planner")}</Link></div>
        : <TripList trips={trips} onOpen={onOpen} onDelete={onDelete} />}
    </div>
  );
}
