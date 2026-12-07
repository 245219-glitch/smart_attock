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

export default function MapView({ setup, selected, plan }) {
  const el = useRef(null);
  const map = useRef(null);
  const markers = useRef({});
  const layer = useRef(null);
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
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    return () => { m.remove(); map.current = null; };
  }, [setup]);

  // highlight selected places
  useEffect(() => {
    Object.entries(markers.current).forEach(([name, mk]) => {
      const on = selected.includes(name);
      mk.setStyle({ fillColor: on ? MARIGOLD : OLIVE, radius: on ? 10 : 8 });
    });
    if (selected.length > 0 && !plan) {
      setLegend(`${selected.length} place${selected.length === 1 ? "" : "s"} selected. Build your trip to see the route.`);
    }
  }, [selected, plan]);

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
