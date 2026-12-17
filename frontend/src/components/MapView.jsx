// MapView - the real street map (OpenStreetMap through Leaflet) with the planned route on top.
import { useEffect, useRef } from "react";
import L from "leaflet";
import { isClosed } from "../api";
import { useI18n } from "../i18n";

const pin = (text, cls = "") => L.divIcon({ className: "", html: `<div class="pin ${cls}">${text}</div>`, iconSize: [34, 34], iconAnchor: [17, 17] });
const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
// tooltips are built as text nodes, so a place name can never be read as HTML
const tip = (text) => { const el = document.createElement("span"); el.textContent = text; return el; };

export default function MapView({ setup, selected, plan, closed, dark }) {
  const { t, name, duration, km, clock } = useI18n();
  const el = useRef(null), map = useRef(null), layer = useRef(null);

  useEffect(() => {
    const m = L.map(el.current, { scrollWheelZoom: false });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: "&copy; OpenStreetMap contributors" }).addTo(m);
    m.on("focus", () => m.scrollWheelZoom.enable());
    m.on("blur", () => m.scrollWheelZoom.disable());
    m.fitBounds([...setup.places, ...setup.starts].filter((p) => p.lat > 33.4).map((p) => [p.lat, p.lng]), { padding: [24, 24] });
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    return () => { m.remove(); map.current = null; };
  }, [setup]);

  useEffect(() => {
    const g = layer.current;
    if (!g) return;
    g.clearLayers();
    const at = (n) => [setup.nodes[n].lat, setup.nodes[n].lng];
    const accent = css("--accent"), quiet = css("--ink-2"), bad = css("--bad");
    setup.roads.forEach((r) => {
      const shut = isClosed(closed, r.a, r.b);
      L.polyline([at(r.a), at(r.b)], shut ? { color: bad, weight: 4, dashArray: "2 9" } : { color: quiet, weight: 3, opacity: 0.35 })
        .bindTooltip(tip(`${shut ? t("map.closedRoad") + ": " : ""}${name(r.a)} ↔ ${name(r.b)} (${duration(r.minutes)}, ${km(r.km)})`), { sticky: true }).addTo(g);
    });
    setup.places.forEach((p) => L.circleMarker([p.lat, p.lng], {
      radius: selected.includes(p.name) ? 10 : 7, color: "#fff", weight: 2, fillColor: selected.includes(p.name) ? accent : quiet, fillOpacity: 1,
    }).bindTooltip(tip(name(p.name))).addTo(g));
    if (!plan) return;

    const legs = [...plan.stops.map((s) => ({ ...s, text: t("map.driveTo", { name: name(s.name) }) })), ...(plan.return ? [{ ...plan.return, text: t("map.home") }] : [])];
    legs.forEach((s) => {
      L.polyline(s.route_coords, { color: "#fff", weight: 10 }).addTo(g);
      L.polyline(s.route_coords, { color: accent, weight: 6 })
        .bindTooltip(tip(`${s.text}: ${duration(s.travel_minutes)}, ${km(s.travel_km)}`), { sticky: true }).addTo(g);
    });
    L.marker([plan.start.lat, plan.start.lng], { icon: pin("●", "start") }).bindTooltip(tip(`${name(plan.start.name)}, ${clock(plan.depart)}`)).addTo(g);
    plan.stops.forEach((s) => L.marker([s.lat, s.lng], { icon: pin(s.order) }).bindTooltip(tip(`${name(s.name)}, ${clock(s.arrive)}`)).addTo(g));
  }, [setup, closed, selected, plan, dark, t, name, duration, km, clock]);

  useEffect(() => {
    if (map.current && plan?.stops.length) map.current.fitBounds(plan.stops.flatMap((s) => s.route_coords), { padding: [40, 40] });
  }, [plan]);

  return (
    <>
      <div ref={el} id="map" dir="ltr" role="application" aria-label={t("map.street")} />
      <p className="note">{t("map.streetNote")}</p>
    </>
  );
}
