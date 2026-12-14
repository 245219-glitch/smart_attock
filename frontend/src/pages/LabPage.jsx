import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import Benchmarks from "../components/lab/Benchmarks";
import OrderingComparison from "../components/lab/OrderingComparison";
import RouteComparison from "../components/lab/RouteComparison";
import SearchPlayer from "../components/lab/SearchPlayer";
import PageHeader from "../components/layout/PageHeader";
import { ErrorBox, Loading } from "../components/common/Status";
import { useSetup } from "../context/SetupContext";

const TABS = [
  { path: "search", label: "Watch a search", text: "Step through one search on the map and see the frontier grow." },
  { path: "routes", label: "Compare route searches", text: "BFS, DFS, uniform-cost, greedy and A* on the same drive." },
  { path: "ordering", label: "Compare stop ordering", text: "Branch and bound, greedy, simulated annealing and a genetic algorithm." },
  { path: "benchmarks", label: "Benchmarks", text: "Every algorithm on many trips, checked against exact answers." },
];

export default function LabPage() {
  const { setup, loading, error } = useSetup();
  return (
    <>
      <PageHeader eyebrow="Algorithm lab" title="See how the AI searches">
        The planner runs two kinds of search: one finds each drive through the road graph, the other decides which
        places to visit and in what order. Try the alternatives side by side.
      </PageHeader>
      <div className="page-body">
        <nav className="tabs" aria-label="Lab sections">
          {TABS.map((t) => (
            <NavLink key={t.path} to={t.path} className={({ isActive }) => "tab" + (isActive ? " active" : "")}>
              <b>{t.label}</b><small>{t.text}</small>
            </NavLink>
          ))}
        </nav>
        {loading && <Loading />}
        <ErrorBox>{error}</ErrorBox>
        {setup && (
          <Routes>
            <Route index element={<Navigate to="search" replace />} />
            <Route path="search" element={<SearchPlayer setup={setup} />} />
            <Route path="routes" element={<RouteComparison setup={setup} />} />
            <Route path="ordering" element={<OrderingComparison />} />
            <Route path="benchmarks" element={<Benchmarks />} />
            <Route path="*" element={<Navigate to="search" replace />} />
          </Routes>
        )}
      </div>
    </>
  );
}
