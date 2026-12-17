import { useMemo, useState } from "react";
import { Choice, PageHead } from "../components/Layout";
import MapView from "../components/MapView";
import PlannerForm, { MAX_PLACES } from "../components/PlannerForm";
import Results from "../components/Results";
import RoadStage from "../components/RoadStage";
import { useI18n } from "../i18n";
import { useSettings } from "../settings";

export default function Planner({ setup, form, patch, toggle, toggleRoad, busy, problem, plan, planId, stale, saved, onBuild, onSave, onRate }) {
  const { t, error } = useI18n();
  const { dark } = useSettings();
  const [view, setView] = useState("painted");
  const canAdd = (n) => !form.places.includes(n) && form.places.length < MAX_PLACES;
  const pick = (n) => { if (form.places.includes(n) || canAdd(n)) toggle("places", n); };
  const shown = stale ? null : plan;             // an outdated route must not sit on the map next to new choices
  const routes = useMemo(() => (shown ? [...shown.stops, ...(shown.return ? [shown.return] : [])].map((s) => s.route_names) : []), [shown]);

  return (
    <div className="page">
      <PageHead title={t("plan.title")} sub={t("plan.sub")} />
      <div className="planner">
        <PlannerForm setup={setup} form={form} patch={patch} toggle={toggle} toggleRoad={toggleRoad} busy={busy}
                     error={problem ? error(problem) : ""} onSubmit={() => onBuild()} />
        <div className="map-side">
          <Choice name={t("map.view")} value={view} onChange={setView}
                  options={[{ value: "painted", label: t("map.painted") }, { value: "street", label: t("map.street") }]} />
          {view === "painted"
            ? <div className="stage inset"><RoadStage setup={setup} start={form.start} selected={form.places} closed={form.closed} routes={routes}
                  order={shown ? shown.stops.map((s) => s.name) : []} drive={routes.length > 0} onPlace={pick} onRoad={toggleRoad}
                  focus={shown?.stops.length ? shown.stops.map((s) => s.name) : [form.start]} /></div>
            : <MapView setup={setup} selected={form.places} plan={shown} closed={form.closed} dark={dark} />}
        </div>
      </div>
      {plan && <Results key={planId} plan={plan} stale={stale} saved={saved} onSave={onSave} onRate={onRate} canAdd={canAdd} onAdd={pick} />}
    </div>
  );
}
