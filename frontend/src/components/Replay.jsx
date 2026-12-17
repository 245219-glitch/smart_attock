// Replay - plays one search result on the painted map and says what is happening in plain words.
import { useEffect, useState } from "react";
import { useI18n } from "../i18n";
import { lessMotion } from "../settings";
import RoadStage from "./RoadStage";

export default function Replay({ setup, result, start, goal, closed = [], objective = "minutes" }) {
  const { t, name, duration, km } = useI18n();
  const total = result ? result.steps.length : 0;
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => { setAt(lessMotion() ? total : 0); setPlaying(true); }, [result, total]);
  useEffect(() => {
    if (!playing || at >= total) return undefined;
    const id = setTimeout(() => setAt((n) => n + 1), at === 0 ? 350 : Math.max(90, Math.min(260, 4200 / total)));
    return () => clearTimeout(id);
  }, [playing, at, total]);

  const done = result && at >= total;
  const step = result && at > 0 ? result.steps[at - 1] : null;
  const amount = (n) => (objective === "km" ? km(n) : duration(n));
  const uses = result && { h: ["A*", "GBFS"].includes(result.method), g: result.method !== "GBFS" };
  const verdict = done && (!result.found ? t("stage.none")
    : result.optimal ? t(objective === "km" ? "stage.bestKm" : "stage.best") : t("stage.notBest"));

  return (
    <>
      <RoadStage setup={setup} steps={result ? result.steps.slice(0, at) : []} routes={done && result.found ? [result.path] : []}
                 start={start} goal={goal} closed={closed} drive={!!(done && result.found)} />
      <div className="readout">
        <p className="readout-main">
          {done ? <><strong>{result.found ? t("stage.found", { time: duration(result.minutes), km: km(result.km) }) : verdict}</strong>{result.found && <span>{verdict}</span>}</>
            : step ? <><strong>{t("stage.now", { node: name(step.node) })}</strong>
                <span>{[uses.g && t("stage.driven", { n: amount(step.g) }), uses.h && t("stage.left", { n: amount(step.h) })].filter(Boolean).join(" + ")}</span></>
            : <strong>&nbsp;</strong>}
        </p>
        <p className="readout-count">{t("stage.checked", { n: at })}</p>
        <div className="readout-keys">
          {done
            ? <button type="button" className="btn on-stage" onClick={() => { setAt(0); setPlaying(true); }}>{t("stage.play")}</button>
            : <>
                <button type="button" className="btn on-stage" onClick={() => setPlaying((p) => !p)} disabled={!result}>{playing ? t("stage.pause") : t("stage.resume")}</button>
                <button type="button" className="btn on-stage" onClick={() => setAt(total)} disabled={!result}>{t("stage.skip")}</button>
              </>}
        </div>
        <p className="sr-only" role="status">{done ? verdict : ""}</p>
      </div>
    </>
  );
}
