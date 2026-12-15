// settings.js - user settings, saved in this browser (localStorage) and applied to the page.
import { useEffect, useState, useCallback } from "react";

const KEY = "smart-attock-settings-v1";
export const DEFAULTS = {
  theme: "system",        // light | dark | system
  textSize: "medium",     // small | medium | large
  density: "comfortable", // comfortable | compact
  reduceMotion: false,
  defaultStart: "",       // "" = first starting point
  defaultDepart: "09:00",
  defaultHours: "8",
  defaultObjective: "minutes", // minutes = fastest, km = shortest
};

export function loadSettings() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch { /* storage blocked: use defaults */ }
  return { ...DEFAULTS };
}

function persist(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } }

export function applySettings(s) {
  const root = document.documentElement;
  const dark = s.theme === "dark" || (s.theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  root.setAttribute("data-theme", dark ? "dark" : "light");
  root.setAttribute("data-text", s.textSize);
  root.setAttribute("data-density", s.density);
  root.setAttribute("data-motion", s.reduceMotion ? "reduce" : "normal");
}

export function useSettings() {
  const [settings, setSettings] = useState(loadSettings);
  useEffect(() => {
    applySettings(settings);
    persist(settings);
    if (settings.theme !== "system") return undefined;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const on = () => applySettings(settings);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [settings]);
  const update = useCallback((patch) => setSettings((s) => ({ ...s, ...patch })), []);
  const reset = useCallback(() => setSettings({ ...DEFAULTS }), []);
  return [settings, update, reset];
}