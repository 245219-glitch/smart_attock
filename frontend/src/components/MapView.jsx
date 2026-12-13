import { useEffect, useRef, useState } from "react";
import L from "leaflet";

const OLIVE = "#5E6C37";
const MARIGOLD = "#F0A21A";

function pinIcon(text, isStart) {
  return L.divIcon({
    className: "",
    html: `<div class="pin${isStart ? " start" : ""}">${text}</div>`,
    iconSize: [34, 34], iconAnchor: [17, 17], popupAnchor: [0, -18],
  });
}

export default function MapView({ setup, selected, plan, closed = [] }) {
  const el = useRef(null);
  const map = useRef(null);
  const markers = useRef({});
  const layer = useRef(null);
  const roadLayer = useRef(null);
  const token = useRef(0);
  const [legend, setLegend] = useState("Tick places to see them on the map.");

  // create map once
  useEffect(() => {
    const m = L.map(el.current, { scrollWheelZoom: false }).setView([33.82, 72.55], 9);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18, attribution: "&copy; OpenStreetMap contributors",
    }).addTo(m);
    m.on("focus", () => m.scrollWheelZoom.enable());
    m.on("blur", () => m.scrollWheelZoom.disable());

    const bounds = [];
    setup.places.forEach((p) => {
      const mk = L.circleMarker([p.lat, p.lng], { radius: 8, color: "#fff", weight: 2, fillColor: OLIVE, fillOpacity: 1 }).addTo(m);
      mk.bindTooltip(p.name);
      markers.current[p.name] = mk;
      bounds.push([p.lat, p.lng]);
    });
    setup.starts.forEach((s) => bounds.push([s.lat, s.lng]));
    m.fitBounds(bounds, { padding: [30, 30] });
    roadLayer.current = L.layerGroup().addTo(m);
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    return () => { m.remove(); map.current = null; };
  }, [setup]);


  // road network: faint blue lines, closed roads in red dashes, junctions as small dots
  useEffect(() => {
    const g = roadLayer.current;
    if (!g) return;
    g.clearLayers();
    setup.roads.forEach((r) => {
      const a = setup.nodes[r.a], b = setup.nodes[r.b];
      const shut = closed.includes(`${r.a}|${r.b}`) || closed.includes(`${r.b}|${r.a}`);
      const line = L.polyline([[a.lat, a.lng], [b.lat, b.lng]], shut
        ? { color: "#C0392B", weight: 5, dashArray: "3 9", lineCap: "round", opacity: 0.95 }
        : { color: "#26449B", weight: 3, opacity: 0.22 }).addTo(g);
      line.bindTooltip(`${shut ? "Closed: " : ""}${r.a} ↔ ${r.b} (${r.minutes} min, ${r.km} km)`, { sticky: true });
    });
    Object.entries(setup.nodes).forEach(([name, n]) => {
      if (n.kind === "place") return;       // places already have their own markers
      L.circleMarker([n.lat, n.lng], {
        radius: n.kind === "start" ? 6 : 4, color: "#fff", weight: 1.5,
        fillColor: n.kind === "start" ? "#0B2530" : "#7B8A91", fillOpacity: 1,
      }).bindTooltip(name).addTo(g);
    });
  }, [setup, closed]);

  // highlight selected places
  useEffect(() => {
    Object.entries(markers.current).forEach(([name, mk]) => {
      const on = selected.includes(name);
      mk.setStyle({ fillColor: on ? MARIGOLD : OLIVE, radius: on ? 10 : 8 });
    });
    if (!plan && (selected.length > 0 || closed.length > 0)) {
      const parts = [];
      if (selected.length > 0) parts.push(`${selected.length} place${selected.length === 1 ? "" : "s"} selected`);
      if (closed.length > 0) parts.push(`${closed.length} road${closed.length === 1 ? "" : "s"} closed (red dashes)`);
      setLegend(parts.join(", ") + ". Build your trip to see the route.");
    }
  }, [selected, plan, closed]);

  // draw plan
  useEffect(() => {
    if (!map.current || !plan) { layer.current && layer.current.clearLayers(); return; }
    const m = map.current;
    const my = ++token.current;
    layer.current.clearLayers();

    const points = [[plan.start.lat, plan.start.lng]];
    const line = plan.stops.flatMap((s) => s.route_coords);
    let fallback = null;
    if (line.length > 1) {
      fallback = L.polyline(line, { color: MARIGOLD, weight: 5, dashArray: "9 9", lineCap: "round" }).addTo(layer.current);
    }
    L.marker([plan.start.lat, plan.start.lng], { icon: pinIcon("S", true) })
      .bindPopup(`<b>Start: ${plan.start.name}</b><br>Leave at ${plan.depart}`).addTo(layer.current);
    plan.stops.forEach((s) => {
      points.push([s.lat, s.lng]);
      L.marker([s.lat, s.lng], { icon: pinIcon(String(s.order), false) })
        .bindPopup(`<b>${s.order}. ${s.name}</b><br>Arrive ${s.arrive}, leave ${s.leave}`).addTo(layer.current);
    });

    if (points.length < 2) { m.setView(points[0], 11); setLegend("No stops to draw for this plan."); return; }
    m.fitBounds(points, { padding: [50, 50] });
    setLegend("Dashed line: route through the project road graph. Looking for the real road line…");

    // optional real road line from the public OSRM demo server
    const stops = [plan.start, ...plan.stops];
    const coords = stops.map((p) => `${p.lng},${p.lat}`).join(";");
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 7000);
    fetch(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((res) => {
        if (res.code === "Ok" && my === token.current) {
          if (fallback) layer.current.removeLayer(fallback);
          L.geoJSON(res.routes[0].geometry, { style: { color: "#26449B", weight: 5, opacity: 0.9 } }).addTo(layer.current);
          setLegend("Blue line: road route from OpenStreetMap routing. Times in the plan come from the project's A* road graph.");
        }
      })
      .catch(() => { if (my === token.current) setLegend("Dashed line: route through the project road graph (live road line not available offline)."); })
      .finally(() => clearTimeout(timer));
    return () => { clearTimeout(timer); ctrl.abort(); };
  }, [plan]);

  return (
    <div className="mapcol">
      <div ref={el} id="map" role="application" aria-label="Map of Attock and nearby attractions" />
      <p className="legend">{legend}</p>
    </div>
  );
}