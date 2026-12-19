import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth";
import { Choice, PageHead } from "../components/Layout";
import { useI18n } from "../i18n";
import { useSettings } from "../settings";

const Row = ({ title, hint, children }) => <div className="set-row"><div><h3>{title}</h3>{hint && <p className="hint">{hint}</p>}</div>{children}</div>;

export default function Settings({ setup, trips, notify, onDeleteAll, onApply }) {
  const { t, name, error } = useI18n();
  const { settings: s, update, reset } = useSettings();
  const { user, logout, logoutAll } = useAuth();
  const [sure, setSure] = useState(false);
  const pick = (key, title, options) => <Choice name={title} value={s[key]} onChange={(v) => update({ [key]: v })} options={options.map(([value, label]) => ({ value, label }))} />;

  function download() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(trips, null, 2)], { type: "application/json" }));
    a.download = "smart-attock-trips.json"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    notify(t("set.exported"));
  }
  const everywhere = () => logoutAll().then(() => notify(t("set.loggedOut"))).catch((e) => notify(error(e)));

  return (
    <div className="page narrow">
      <PageHead title={t("set.title")} sub={t("set.sub")}><button className="btn" onClick={() => { reset(); notify(t("set.resetDone")); }}>{t("set.reset")}</button></PageHead>

      <section><h2>{t("set.account")}</h2>
        {user
          ? <Row title={user.name + (user.is_admin ? ` (${t("set.admin")})` : "")} hint={<bdi>{user.email}</bdi>}><div className="row-keys">
              <button className="btn" onClick={() => { logout(); notify(t("set.loggedOut")); }}>{t("set.logout")}</button>
              <button className="link" onClick={everywhere}>{t("set.logoutAll")}</button></div></Row>
          : <Row title={t("set.guest")}><Link className="btn primary" to="/login">{t("nav.login")}</Link></Row>}
      </section>

      <section><h2>{t("set.look")}</h2>
        <Row title={t("set.lang")}>{pick("lang", t("set.lang"), [["en", "English"], ["ur", "اردو"]])}</Row>
        <Row title={t("set.theme")}>{pick("theme", t("set.theme"), [["light", t("set.light")], ["dark", t("set.dark")], ["system", t("set.system")]])}</Row>
        <Row title={t("set.text")}>{pick("textSize", t("set.text"), [["small", t("set.small")], ["medium", t("set.medium")], ["large", t("set.large")]])}</Row>
        <Row title={t("set.space")}>{pick("density", t("set.space"), [["comfortable", t("set.comfortable")], ["compact", t("set.compact")]])}</Row>
        <label className="check"><input type="checkbox" checked={s.reduceMotion} onChange={(e) => update({ reduceMotion: e.target.checked })} /><span>{t("set.motion")}<small>{t("set.motionHint")}</small></span></label>
      </section>

      {user && <>
      <section><h2>{t("set.defaults")}</h2>
        <div className="trio">
          <label>{t("set.start")}<select value={s.defaultStart} onChange={(e) => update({ defaultStart: e.target.value })}><option value="">{t("set.first")}</option>{setup.starts.map((x) => <option key={x.name} value={x.name}>{name(x.name)}</option>)}</select></label>
          <label>{t("plan.depart")}<input type="time" value={s.defaultDepart} onChange={(e) => e.target.value && update({ defaultDepart: e.target.value })} /></label>
          <label>{t("plan.hours", { n: s.defaultHours })}<input type="range" min="2" max="14" step="0.5" value={s.defaultHours} onChange={(e) => update({ defaultHours: e.target.value })} /></label>
        </div>
        <Row title={t("plan.priority")}>{pick("defaultObjective", t("plan.priority"), [["minutes", t("plan.fast")], ["km", t("plan.short")]])}</Row>
        <button className="btn" onClick={() => { onApply(); notify(t("set.applied")); }}>{t("set.apply")}</button>
      </section>

      <section><h2>{t("set.data")}</h2>
        <div className="row-keys">
          <button className="btn" onClick={download} disabled={!trips.length}>{t("set.export")}</button>
          {sure ? <><span>{t("set.sureAll", { n: trips.length })}</span><button className="btn danger" onClick={() => { setSure(false); onDeleteAll(); }}>{t("set.deleteAll")}</button><button className="btn" onClick={() => setSure(false)}>{t("trips.cancel")}</button></>
            : <button className="btn" onClick={() => setSure(true)} disabled={!trips.length}>{t("set.deleteAll")}</button>}
        </div>
      </section>
      </>}
    </div>
  );
}