// lib/format.js - small text helpers.

export function duration(totalMinutes) {
  const m = Math.round(totalMinutes);
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h === 0) return `${r} min`;
  if (r === 0) return `${h} h`;
  return `${h} h ${r} min`;
}

export const cap = (w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : "");

export const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** 570 -> "9:30 AM" */
export function clock(minutes) {
  const m = Math.round(minutes);
  const h = Math.floor(m / 60) % 24;
  const mm = String(m % 60).padStart(2, "0");
  return `${h % 12 || 12}:${mm} ${h < 12 ? "AM" : "PM"}`;
}

/** 570 -> "9 AM" (for axis ticks) */
export function hourLabel(minutes) {
  const h = Math.floor(minutes / 60) % 24;
  return `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`;
}
