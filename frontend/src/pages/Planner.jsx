import PlannerForm from "../components/PlannerForm";
import MapView from "../components/MapView";
import Results from "../components/Results";
import { PageHead } from "../components/Layout";

export default function Planner({ setup, loadError, form, setForm, busy, error, plan, savedTripId, onBuild, onSave, onRate }) {
  return (
    <>
      <PageHead title="Plan a trip" sub="Pick a start, your interests and the places you want. A* finds each drive and the best order." />
      <main className="planner" id="plan">
        {loadError && <p className="message error load-error">{loadError}</p>}
        {setup && (
          <>
            <PlannerForm setup={setup} state={form} setState={setForm} busy={busy} error={error}
                         onSubmit={() => onBuild(false)} onAutoPick={() => onBuild(true)} />
            <MapView setup={setup} selected={form.places} plan={plan} closed={form.closed} />
          </>
        )}
        {plan && <Results plan={plan} saved={savedTripId !== null} onSave={onSave} onRate={onRate} />}
      </main>
    </>
  );
}