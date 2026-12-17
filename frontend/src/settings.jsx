// settings.jsx - language, theme and planner defaults. Saved in this browser and applied to the page.
import { createContext, useCallback, useContext, useEffect, useState } from "react";

const KEY = "smart-attock-settings-v1";
export const DEFAULTS = {
  lang: "en",             // en | ur
  theme: "system",        // light | dark | system
  textSize: "medium",     // small | medium | large
  density: "comfortable", // comfortable | compact
  reduceMotion: false,
  defaultStart: "",       // "" = first starting point
  defaultDepart: "09:00",
  defaultHours: "8",
  defaultObjective: "minutes", // minutes = fastest, km = shortest
};

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch { /* storage blocked: use defaults */ }
  return { ...DEFAULTS };
}

const darkQuery = () => window.matchMedia("(prefers-color-scheme: dark)");
const isDark = (s) => s.theme === "dark" || (s.theme === "system" && darkQuery().matches);

function apply(s) {
  const root = document.documentElement;
  root.lang = s.lang;
  root.dir = s.lang === "ur" ? "rtl" : "ltr";
  root.dataset.theme = isDark(s) ? "dark" : "light";
  root.dataset.text = s.textSize;
  root.dataset.density = s.density;
  root.dataset.motion = s.reduceMotion ? "reduce" : "normal";
}

/** True when the visitor (or their device) asked for less movement. */
export const lessMotion = () =>
  document.documentElement.dataset.motion === "reduce" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const Ctx = createContext(null);
export const useSettings = () => useContext(Ctx);

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(load);
  const [dark, setDark] = useState(() => isDark(load()));

  useEffect(() => {
    const on = () => { apply(settings); setDark(isDark(settings)); };
    on();
    try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* storage blocked */ }
    const mq = darkQuery();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [settings]);

  const update = useCallback((patch) => setSettings((s) => ({ ...s, ...patch })), []);
  const reset = useCallback(() => setSettings((s) => ({ ...DEFAULTS, lang: s.lang })), []);
  return <Ctx.Provider value={{ settings, dark, update, reset }}>{children}</Ctx.Provider>;
}
