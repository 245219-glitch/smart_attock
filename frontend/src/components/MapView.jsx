import { useEffect, useRef } from "react";
import L from "leaflet";

const OLIVE = "#5E6C37";
const MARIGOLD = "#F0A21A";
const LAPIS = "#26449B";
const ROAD = "#7C8E94";
const CLOSED = "#C0392B";

function pinIcon(text, isStart) {
  return L.divIcon({
    className: "",
    html: `<div class="pin${isStart ? " start" : ""}">${text}</div>`,
    iconSize: [34, 34], iconAnchor: [17, 17], popupAnchor: [0, -18],
  });
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export default function MapView({ setup, selected, plan, closedRoads, onToggleRoad }) {
  const el = useRef(null);
  const map = useRef(null);
  const markers = useRef({});
  const roadLines = useRef({});
  const routeLayer = useRef(null);
  const toggleRef = useRef(onToggleRoad);
  toggleRef.current = onToggleRoad;

  // create the map and the road network once
  useEffect(() => {
    const m = L.map(el.current, { scrollWheelZoom: false }).setView([33.75, 72.65], 9);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18, attribution: "&copy; OpenStreetMap contributors",
    }).addTo(m);
    m.on("focus", () => m.scrollWheelZoom.enable());
    m.on("blur", () => m.scrollWheelZoom.disable());

    const network = L.layerGroup().addTo(m);
    setup.roads.forEach((r) => {
      const line = L.polyline(r.coords, { color: ROAD, weight: 3, opacity: 0.75 }).addTo(network);
      const hit = L.polyline(r.coords, { color: "#000", weight: 16, opacity: 0 }).addTo(network);
      const tip = `${esc(r.a)} – ${esc(r.b)}<br>${Math.round(r.minutes)} min · ${r.km} km`;
      hit.bindTooltip(tip, { sticky: true });
      hit.on("click", () => toggleRef.current?.(r.id));
      roadLines.current[r.id] = { line, hit, tip, reason: r.reason };
    });
    setup.junctions.forEach((j) =>
      L.circleMarker([j.lat, j.lng], { radius: 3, color: ROAD, weight: 1, fillColor: "#fff", fillOpacity: 1 })
        .bindTooltip(esc(j.name)).addTo(network));

    const bounds = [];
    setup.places.forEach((p) => {
      const mk = L.circleMarker([p.lat, p.lng], { radius: 7, color: "#fff", weight: 2, fillColor: OLIVE, fillOpacity: 1 }).addTo(m);
      mk.bindTooltip(esc(p.name));
      markers.current[p.name] = mk;
      bounds.push([p.lat, p.lng]);
    });
    setup.starts.forEach((s) => {
      L.circleMarker([s.lat, s.lng], { radius: 7, color: "#fff", weight: 2, fillColor: "#0B2530", fillOpacity: 1 })
        .bindTooltip(`Start: ${esc(s.name)}`).addTo(m);
      bounds.push([s.lat, s.lng]);
    });
    m.fitBounds(bounds, { padding: [24, 24] });
    routeLayer.current = L.layerGroup().addTo(m);
    map.current = m;
    return () => { m.remove(); map.current = null; markers.current = {}; roadLines.current = {}; };
  }, [setup]);

  // closed roads
  useEffect(() => {
    Object.entries(roadLines.current).forEach(([id, { line, hit, tip, reason }]) => {
      const closed = closedRoads.includes(Number(id));
      line.setStyle(closed
        ? { color: CLOSED, weight: 4, opacity: 0.95, dashArray: "6 7" }
        : { color: ROAD, weight: 3, opacity: 0.75, dashArray: null });
      hit.setTooltipContent(tip + (closed ? `<br><b>Closed</b>${reason ? ": " + esc(reason) : ""} – click to reopen`
                                          : "<br>Click to close this road"));
    });
  }, [closedRoads]);

  // highlight selected places
  useEffect(() => {
    Object.entries(markers.current).forEach(([name, mk]) => {
      const on = selected.includes(name);
      mk.setStyle({ fillColor: on ? MARIGOLD : OLIVE, radius: on ? 9 : 7 });
    });
  }, [selected]);

  // draw the planned route (only the project's own road graph)
  useEffect(() => {
    if (!map.current || !routeLayer.current) return;
    routeLayer.current.clearLayers();
    if (!plan) return;
    const points = [[plan.start.lat, plan.start.lng]];
    plan.stops.forEach((s) => {
      L.polyline(s.route_coords, { color: MARIGOLD, weight: 6, opacity: 0.95, lineCap: "round", lineJoin: "round" })
        .addTo(routeLayer.current);
    });
    if (plan.return_leg) {
      L.polyline(plan.return_leg.route_coords, { color: LAPIS, weight: 4, opacity: 0.9, dashArray: "8 9" })
        .addTo(routeLayer.current);
    }
    L.marker([plan.start.lat, plan.start.lng], { icon: pinIcon("S", true) })
      .bindPopup(`<b>Start: ${esc(plan.start.name)}</b><br>Leave at ${esc(plan.depart)}`).addTo(routeLayer.current);
    plan.stops.forEach((s) => {
      points.push([s.lat, s.lng]);
      L.marker([s.lat, s.lng], { icon: pinIcon(String(s.order), false) })
        .bindPopup(`<b>${s.order}. ${esc(s.name)}</b><br>Arrive ${esc(s.arrive)}, leave ${esc(s.leave)}`)
        .addTo(routeLayer.current);
    });
    if (points.length < 2) map.current.setView(points[0], 10);
    else map.current.fitBounds(points, { padding: [50, 50] });
  }, [plan]);

  return (
    <div className="mapcol">
      <div ref={el} id="map" role="application" aria-label="Map of the road graph and attractions" />
      <ul className="legend map-key" aria-label="Map key">
        <li><i className="k-route" />Planned route</li>
        <li><i className="k-return" />Drive home</li>
        <li><i className="k-road" />Road in the graph</li>
        <li><i className="k-closed" />Closed road</li>
      </ul>
      <p className="map-note">Lines are straight segments of the project's own road graph, not turn-by-turn roads.
        No outside routing service is used.</p>
    </div>
  );
}
