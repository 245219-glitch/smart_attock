// i18n - t("key", {values}) plus helpers for names, clock times and durations in the chosen language.
import { useMemo } from "react";
import { useSettings } from "../settings";
import en from "./en";
import ur from "./ur";
import { NAMES_UR, DESCRIPTIONS_UR } from "./places.ur";

const WORDS = { en, ur };

function make(lang) {
  const t = (key, values = {}) => {
    const word = WORDS[lang][key] ?? en[key] ?? key;
    const text = typeof word === "function" ? word(values) : word.replace(/\{(\w+)\}/g, (_, k) => values[k] ?? "");
    // keep the star on the right side of "A*" inside right-to-left text
    return lang === "ur" ? text.replaceAll("A*", "\u2066A*\u2069") : text;
  };
  const name = (n) => (lang === "ur" && NAMES_UR[n]) || n;
  // Descriptions are looked up by their English text. If an admin rewrites one, visitors see
  // the new English text rather than a translation of something that is no longer there.
  const description = (d) => (lang === "ur" && DESCRIPTIONS_UR[d]) || d;

  // The server sends "9:28 AM". Urdu readers expect the part of the day as a word.
  const clock = (text) => {
    const m = /^(\d+):(\d+) (AM|PM)$/.exec(text || "");
    if (!m || lang === "en") return text;
    const hour = (Number(m[1]) % 12) + (m[3] === "PM" ? 12 : 0);
    const part = hour < 4 ? "رات" : hour < 12 ? "صبح" : hour < 16 ? "دوپہر" : hour < 19 ? "شام" : "رات";
    return `${part} ${m[1]}:${m[2]}`;
  };
  const duration = (total) => {
    const m = Math.round(total), h = Math.floor(m / 60), r = m % 60;
    return [h > 0 && t("unit.h", { n: h }), (r > 0 || h === 0) && t("unit.min", { n: r })].filter(Boolean).join(" ");
  };
  const km = (n) => t("unit.km", { n });
  const route = (names) => names.map(name).join(lang === "ur" ? " ← " : " → ");
  const list = (names) => names.map(name).join(lang === "ur" ? "، " : ", ");
  const fix = (p = {}) => ({
    ...p, ...(p.from && { from: name(p.from) }), ...(p.place && { place: name(p.place) }),
    ...(p.arrive && { arrive: clock(p.arrive) }), ...(p.close && { close: clock(p.close) }), ...(p.finish && { finish: clock(p.finish) }),
  });
  const error = (e) => (en[`err.${e.code}`] ? t(`err.${e.code}`, fix(e.params)) : e.message);
  const reason = (s) => (en[`skip.${s.code}`] ? t(`skip.${s.code}`, fix(s.params)) : s.reason);
  return { lang, t, name, description, clock, duration, km, route, list, error, reason };
}

export function useI18n() {
  const { settings } = useSettings();
  return useMemo(() => make(settings.lang), [settings.lang]);
}
