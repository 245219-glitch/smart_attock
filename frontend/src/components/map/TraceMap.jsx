// TraceMap - the search animation: visited, frontier and current nodes at one step.
import { useEffect, useRef } from "react";
import L from "leaflet";
import { COLORS, escapeHtml } from "./mapTheme";
import useRoadMap from "./useRoadMap";

const NODE_STYLE = {
  idle: { radius: 5, color: "#fff", weight: 1.5, fillColor: "#C9D4D6", fillOpacity: 1 },
  visited: { radius: 7, color: "#fff", weight: 2, fillColor: COLORS.visited, fillOpacity: 1 },
  frontier: { radius: 8, color: COLORS.night, weight: 2, fillColor: COLORS.frontier, fillOpacity: 1 },
  current: { radius: 11, color: "#fff", weight: 3, fillColor: COLORS.current, fillOpacity: 1 },
  start: { radius: 10, color: "#fff", weight: 3, fillColor: COLORS.night, fillOpacity: 1 },
  goal: { radius: 10, color: "#fff", weight: 3, fillColor: COLORS.lapis, fillOpacity: 1 },
};

export default function TraceMap({ setup, start, goal, step, finalCoords, done }) {
  const { containerRef, map } = useRoadMap(setup);
  const nodes = useRef({});
  const pathLayer = useRef(null);

  useEffect(() => {
    if (!map) return undefined;
    const layer = L.layerGroup().addTo(map);
    pathLayer.current = L.layerGroup().addTo(map);
    [...setup.starts, ...setup.places, ...setup.junctions].forEach((n) => {
      nodes.current[n.name] = { marker: L.circleMarker([n.lat, n.lng], NODE_STYLE.idle)
        .bindTooltip(escapeHtml(n.name)).addTo(layer), lat: n.lat, lng: n.lng };
    });
    return () => { layer.remove(); pathLayer.current?.remove(); nodes.current = {}; };
  }, [map, setup]);

  useEffect(() => {
    if (!map) return;
    const visited = new Set(step ? step.visitedNodes : []);
    const frontier = new Set(step ? step.frontier.map((f) => f.node) : []);
    Object.entries(nodes.current).forEach(([name, { marker }]) => {
      let style = NODE_STYLE.idle;
      if (visited.has(name)) style = NODE_STYLE.visited;
      if (frontier.has(name)) style = NODE_STYLE.frontier;
      if (step && step.node === name) style = NODE_STYLE.current;
      if (name === start) style = NODE_STYLE.start;
      if (name === goal) style = step && step.node === goal ? NODE_STYLE.current : NODE_STYLE.goal;
      marker.setStyle(style);
      if (style !== NODE_STYLE.idle) marker.bringToFront();
    });

    const layer = pathLayer.current;
    layer.clearLayers();
    const coordsOf = (path) => path.map((n) => [nodes.current[n].lat, nodes.current[n].lng]);
    if (done && finalCoords.length) {
      L.polyline(finalCoords, { color: COLORS.path, weight: 7, opacity: 0.95, lineCap: "round" }).addTo(layer);
    } else if (step && step.path.length > 1) {
      L.polyline(coordsOf(step.path), { color: COLORS.current, weight: 4, opacity: 0.85, dashArray: "8 7" }).addTo(layer);
    }
  }, [step, start, goal, done, finalCoords, map]);

  useEffect(() => {
    if (!map || !nodes.current[start] || !nodes.current[goal]) return;
    const a = nodes.current[start], b = nodes.current[goal];
    map.fitBounds([[a.lat, a.lng], [b.lat, b.lng]], { padding: [80, 80], maxZoom: 11 });
  }, [start, goal, map]);

  return (
    <div className="map-panel">
      <div ref={containerRef} className="map" role="img" aria-label="Animation of the search on the road graph" />
      <ul className="map-key" aria-label="Map key">
        <li><i className="dot d-current" />Expanding now</li>
        <li><i className="dot d-frontier" />Frontier</li>
        <li><i className="dot d-visited" />Visited</li>
        <li><i className="k-trace" />Path being tried</li>
        <li><i className="k-found" />Route found</li>
      </ul>
    </div>
  );
}
