// PlannerMap - places, road closures (click a road to toggle) and the planned route.
import { useEffect, useRef } from "react";
import L from "leaflet";
import { CLOSED_STYLE, COLORS, ROAD_STYLE, escapeHtml } from "./mapTheme";
import useRoadMap from "./useRoadMap";

function pinIcon(text, isStart) {
  return L.divIcon({
    className: "",
    html: `<div class="pin${isStart ? " start" : ""}">${text}</div>`,
    iconSize: [34, 34], iconAnchor: [17, 17], popupAnchor: [0, -18],
  });
}

export default function PlannerMap({ setup, selected, plan, closedRoads, onToggleRoad }) {
  const { containerRef, map, roads } = useRoadMap(setup, onToggleRoad);
  const markers = useRef({});
  const routeLayer = useRef(null);

  // place and start markers
  useEffect(() => {
    if (!map) return undefined;
    const layer = L.layerGroup().addTo(map);
    setup.places.forEach((p) => {
      markers.current[p.name] = L.circleMarker([p.lat, p.lng],
        { radius: 7, color: "#fff", weight: 2, fillColor: COLORS.olive, fillOpacity: 1 })
        .bindTooltip(escapeHtml(p.name)).addTo(layer);
    });
    setup.starts.forEach((s) => L.circleMarker([s.lat, s.lng],
      { radius: 7, color: "#fff", weight: 2, fillColor: COLORS.night, fillOpacity: 1 })
      .bindTooltip(`Start: ${escapeHtml(s.name)}`).addTo(layer));
    routeLayer.current = L.layerGroup().addTo(map);
    return () => { layer.remove(); routeLayer.current?.remove(); markers.current = {}; };
  }, [map, setup]);

  // closed roads
  useEffect(() => {
    Object.values(roads.current).forEach(({ line, hit, road }) => {
      const closed = closedRoads.includes(road.id);
      line.setStyle(closed ? CLOSED_STYLE : ROAD_STYLE);
      const tip = `${escapeHtml(road.a)} – ${escapeHtml(road.b)}<br>${Math.round(road.minutes)} min · ${road.km} km<br>`
        + (closed ? `<b>Closed</b>${road.reason ? ": " + escapeHtml(road.reason) : ""} – click to reopen`
                  : "Click to close this road");
      if (hit) hit.bindTooltip(tip, { sticky: true });
    });
  }, [closedRoads, map, roads]);

  // selected places
  useEffect(() => {
    Object.entries(markers.current).forEach(([name, mk]) => {
      const on = selected.includes(name);
      mk.setStyle({ fillColor: on ? COLORS.marigold : COLORS.olive, radius: on ? 9 : 7 });
    });
  }, [selected, map]);

  // the planned route (drawn only from the project's own graph)
  useEffect(() => {
    const layer = routeLayer.current;
    if (!map || !layer) return;
    layer.clearLayers();
    if (!plan) return;
    plan.stops.forEach((s) => L.polyline(s.route_coords,
      { color: COLORS.marigold, weight: 6, opacity: 0.95, lineCap: "round", lineJoin: "round" }).addTo(layer));
    if (plan.return_leg) {
      L.polyline(plan.return_leg.route_coords, { color: COLORS.lapis, weight: 4, opacity: 0.9, dashArray: "8 9" }).addTo(layer);
    }
    const points = [[plan.start.lat, plan.start.lng]];
    L.marker(points[0], { icon: pinIcon("S", true) })
      .bindPopup(`<b>Start: ${escapeHtml(plan.start.name)}</b><br>Leave at ${escapeHtml(plan.depart)}`).addTo(layer);
    plan.stops.forEach((s) => {
      points.push([s.lat, s.lng]);
      L.marker([s.lat, s.lng], { icon: pinIcon(String(s.order), false) })
        .bindPopup(`<b>${s.order}. ${escapeHtml(s.name)}</b><br>Arrive ${escapeHtml(s.arrive)}, leave ${escapeHtml(s.leave)}`)
        .addTo(layer);
    });
    if (points.length < 2) map.setView(points[0], 10);
    else map.fitBounds(points, { padding: [50, 50] });
  }, [plan, map]);

  return (
    <div className="map-panel">
      <div ref={containerRef} className="map" role="application" aria-label="Map of the road graph and attractions" />
      <ul className="map-key" aria-label="Map key">
        <li><i className="k-route" />Planned route</li>
        <li><i className="k-return" />Drive home</li>
        <li><i className="k-road" />Road</li>
        <li><i className="k-closed" />Closed road</li>
      </ul>
      <p className="map-note">Straight segments of the project's own road graph. Click a road to close or reopen it.</p>
    </div>
  );
}
