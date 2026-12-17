import { PageHead } from "../components/Layout";

function Choice({ name, value, onChange, options }) {
  return (
    <div className="choice" role="radiogroup" aria-label={name}>
      {options.map((o) => (
        <label key={o.value} className={"choice-item" + (value === o.value ? " on" : "")}>
          <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} />
          <span>{o.label}</span>
          {o.hint && <small>{o.hint}</small>}
        </label>
      ))}
    </div>
  );
}

function Row({ title, hint, children }) {
  return (
    <div className="set-row">
      <div className="set-text"><h3>{title}</h3>{hint && <p>{hint}</p>}</div>
      <div className="set-control">{children}</div>
    </div>
  );
}

export default function Settings({ settings, update, reset, setup, trips, notify, onDeleteAllTrips, onApplyDefaults, user, onLogout }) {
  function exportTrips() {
    const blob = new Blob([JSON.stringify(trips, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "smart-attock-trips.json"; a.click();
    URL.revokeObjectURL(a.href); notify("Trips exported");
  }
  async function deleteAll() {
    if (!window.confirm(`Delete all ${trips.length} saved trips? This cannot be undone.`)) return;
    await onDeleteAllTrips();
  }

  return (
    <>
      <PageHead title="Settings" sub="Saved in this browser. They change how the site looks and what the planner starts with.">
        <button className="btn ghost small" onClick={() => { reset(); notify("Settings reset"); }}>Reset to defaults</button>
      </PageHead>

      <section className="card-box">
        <div className="card-head"><h2>Account</h2></div>
        <Row title={user ? user.name : "Guest"} hint={user ? user.email : "You are using the site without an account."}>
          <button className="btn ghost small" onClick={onLogout}>{user ? "Log out" : "Log in or create account"}</button>
        </Row>
      </section>

      <section className="card-box">
        <div className="card-head"><h2>Appearance</h2></div>
        <Row title="Theme" hint="System follows your device setting.">
          <Choice name="Theme" value={settings.theme} onChange={(v) => update({ theme: v })}
            options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }, { value: "system", label: "System" }]} />
        </Row>
        <Row title="Text size">
          <Choice name="Text size" value={settings.textSize} onChange={(v) => update({ textSize: v })}
            options={[{ value: "small", label: "Small" }, { value: "medium", label: "Medium" }, { value: "large", label: "Large" }]} />
        </Row>
        <Row title="Spacing" hint="Compact fits more on the screen.">
          <Choice name="Spacing" value={settings.density} onChange={(v) => update({ density: v })}
            options={[{ value: "comfortable", label: "Comfortable" }, { value: "compact", label: "Compact" }]} />
        </Row>
        <Row title="Reduce motion" hint="Turns off animated routes and transitions.">
          <label className="switch">
            <input type="checkbox" role="switch" checked={settings.reduceMotion} onChange={(e) => update({ reduceMotion: e.target.checked })} />
            <span className="switch-track"><span className="switch-dot" /></span>
            <span className="switch-label">{settings.reduceMotion ? "On" : "Off"}</span>
          </label>
        </Row>
      </section>

      <section className="card-box">
        <div className="card-head"><h2>Planner defaults</h2></div>
        <Row title="Starting point">
          <select value={settings.defaultStart} onChange={(e) => update({ defaultStart: e.target.value })}>
            <option value="">First in the list</option>
            {setup?.starts.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
          </select>
        </Row>
        <Row title="Leaving time">
          <input type="time" value={settings.defaultDepart} onChange={(e) => update({ defaultDepart: e.target.value })} />
        </Row>
        <Row title="Hours available" hint={`${settings.defaultHours} hours`}>
          <input type="range" min="2" max="14" step="1" value={settings.defaultHours} onChange={(e) => update({ defaultHours: e.target.value })} aria-label="Hours available" />
        </Row>
        <Row title="Route priority">
          <Choice name="Route priority" value={settings.defaultObjective} onChange={(v) => update({ defaultObjective: v })}
            options={[{ value: "minutes", label: "Fastest", hint: "least driving time" }, { value: "km", label: "Shortest", hint: "fewest kilometres" }]} />
        </Row>
        <div className="set-actions">
          <button className="btn primary small" onClick={() => { onApplyDefaults(); notify("Defaults applied to the planner"); }}>Apply to the planner now</button>
          <span className="muted small-text">New visits to the planner use these automatically.</span>
        </div>
      </section>

      <section className="card-box">
        <div className="card-head"><h2>Your data</h2></div>
        <Row title="Export saved trips" hint={`${trips.length} saved trip${trips.length === 1 ? "" : "s"}, as a JSON file.`}>
          <button className="btn ghost small" onClick={exportTrips} disabled={trips.length === 0}>Download JSON</button>
        </Row>
        <Row title="Delete all saved trips" hint="Removes them from the database.">
          <button className="btn danger small" onClick={deleteAll} disabled={trips.length === 0}>Delete all</button>
        </Row>
      </section>

      <section className="card-box">
        <div className="card-head"><h2>About</h2></div>
        <p className="muted small-text">Smart Attock · AI Lab project · A* search with React, Flask and SQLite. Place data are approximate. Ratings used to train the model were simulated.</p>
      </section>
    </>
  );
}