// useRoadMap.js - creates a Leaflet map with the project's road network on it.
// Both the planner map and the search-animation map are built on this hook.
import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { CLOSED_STYLE, COLORS, ROAD_STYLE, escapeHtml } from "./mapTheme";

/**
 * @param setup       data from /api/setup
 * @param onRoadClick optional (roadId) => void; makes roads clickable
 * @returns { containerRef, map, roads } - roads: id -> { line, hit, road }
 */
export default function useRoadMap(setup, onRoadClick) {
  const containerRef = useRef(null);
  const roads = useRef({});
  const clickRef = useRef(onRoadClick);
  clickRef.current = onRoadClick;
  const [map, setMap] = useState(null);

  useEffect(() => {
    if (!setup || !containerRef.current) return undefined;
    const m = L.map(containerRef.current, { scrollWheelZoom: false }).setView([33.75, 72.65], 9);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18, attribution: "&copy; OpenStreetMap contributors",
    }).addTo(m);
    m.on("focus", () => m.scrollWheelZoom.enable());
    m.on("blur", () => m.scrollWheelZoom.disable());

    const network = L.layerGroup().addTo(m);
    setup.roads.forEach((r) => {
      const line = L.polyline(r.coords, r.closed ? CLOSED_STYLE : ROAD_STYLE).addTo(network);
      const entry = { line, road: r, hit: null };
      if (onRoadClick) {
        entry.hit = L.polyline(r.coords, { color: "#000", weight: 16, opacity: 0 }).addTo(network);
        entry.hit.on("click", () => clickRef.current?.(r.id));
      }
      roads.current[r.id] = entry;
    });
    setup.junctions.forEach((j) =>
      L.circleMarker([j.lat, j.lng], { radius: 3, color: COLORS.road, weight: 1, fillColor: "#fff", fillOpacity: 1 })
        .bindTooltip(escapeHtml(j.name)).addTo(network));

    const all = [...setup.places, ...setup.starts].map((p) => [p.lat, p.lng]);
    m.fitBounds(all, { padding: [24, 24] });
    setMap(m);
    return () => { m.remove(); roads.current = {}; setMap(null); };
  }, [setup]); // eslint-disable-line react-hooks/exhaustive-deps

  return { containerRef, map, roads };
}
