import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import PageHeader from "../components/layout/PageHeader";
import PlannerMap from "../components/map/PlannerMap";
import PlannerForm from "../components/planner/PlannerForm";
import TripResults from "../components/results/TripResults";
import { ErrorBox, Loading } from "../components/common/Status";
import { usePlanner } from "../context/PlannerContext";
import { useSetup } from "../context/SetupContext";

function scrollToResults() {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  setTimeout(() => document.getElementById("results")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" }), 80);
}

export default function PlannerPage() {
  const { setup, loading, error } = useSetup();
  const { form, plan, busy, toggleRoad } = usePlanner();
  const location = useLocation();

  // arriving from a sample trip or a saved trip: show the result once it is ready
  const wantsResults = location.state?.scrollToResults;
  useEffect(() => {
    if (wantsResults && plan && !busy) scrollToResults();
  }, [wantsResults, plan, busy]);

  return (
    <>
      <PageHeader eyebrow="Trip planner" title="Plan your day out">
        Choose a start, your hours and the places you want. The planner finds every drive, orders the stops around
        opening hours and leaves time to get home.
      </PageHeader>
      <div className="page-body planner-layout">
        {loading && <Loading text="Loading places and roads…" />}
        <ErrorBox>{error}</ErrorBox>
        {setup && (
          <>
            <div className="planner-top">
              <PlannerForm setup={setup} onPlanned={scrollToResults} />
              <PlannerMap setup={setup} selected={form.places} plan={plan}
                          closedRoads={form.closed_roads} onToggleRoad={toggleRoad} />
            </div>
            {busy && !plan && <Loading text="Planning your trip…" />}
            <TripResults />
          </>
        )}
      </div>
    </>
  );
}
