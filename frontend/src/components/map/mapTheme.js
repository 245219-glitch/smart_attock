// mapTheme.js - colours and helpers shared by the maps.
export const COLORS = {
  night: "#0B2530",
  olive: "#5E6C37",
  marigold: "#F0A21A",
  lapis: "#26449B",
  road: "#7C8E94",
  closed: "#C0392B",
  visited: "#8FA3AA",
  frontier: "#F0A21A",
  current: "#C0392B",
  path: "#17674F",
};

export const ROAD_STYLE = { color: COLORS.road, weight: 3, opacity: 0.75, dashArray: null };
export const CLOSED_STYLE = { color: COLORS.closed, weight: 4, opacity: 0.95, dashArray: "6 7" };

export const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
