// RoadStage - the simplified road map. It can replay a search step by step (lights, then the route,
// then a marker that drives it), show a finished day plan, or let the visitor pick places and close roads.
import { useEffect, useMemo, useRef } from "react";
import { isClosed } from "../api";
import { useI18n } from "../i18n";
import { lessMotion } from "../settings";
import { place, VIEW } from "./stageLayout";

const LABEL = { t: [0, -20, "middle"], b: [0, 32, "middle"], l: [-18, 5, "end"], r: [18, 5, "start"] };
const path = (pos, names) => names.map((n, i) => `${i ? "L" : "M"}${pos[n][0]} ${pos[n][1]}`).join(" ");

/** Moves a marker along `d` once, or leaves it at the end when motion is reduced. */
function Traveller({ d }) {
  const line = useRef(null), marker = useRef(null);
  useEffect(() => {
    const road = line.current, dot = marker.current;       // kept, so a last frame after leaving the page is harmless
    const total = road.getTotalLength();
    const put = (at) => {
      const p = road.getPointAtLength(at);
      dot.setAttribute("transform", `translate(${p.x} ${p.y})`);
    };
    if (lessMotion()) { put(total); return undefined; }
    let frame, began;
    const ms = Math.min(5200, 1200 + total * 3);
    const step = (now) => {
      began ??= now;
      const k = Math.min(1, (now - began) / ms);
      put(total * (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2));
      if (k < 1) frame = requestAnimationFrame(step);
    };
    put(0);
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [d]);
  return <><path ref={line} d={d} fill="none" /><g ref={marker} className="traveller"><circle r="15" /><circle r="6" /></g></>;
}

export default function RoadStage({ setup, steps = [], routes = [], start, goal, selected = [], order = [], closed = [],
                                    onPlace, onRoad, drive = false, focus }) {
  const { t, name, lang } = useI18n();
  const box = useRef(null);
  const pos = useMemo(() => place(setup.nodes), [setup.nodes]);
  const lit = new Map(steps.map((s, i) => [s.node, i]));
  const onRoute = new Set(routes.flat());
  const now = steps.length ? steps[steps.length - 1].node : null;
  const whole = routes.length ? routes.map((r) => path(pos, r)).join(" ") : "";
  const single = routes.length ? path(pos, routes.reduce((all, r) => [...all, ...(all.length ? r.slice(1) : r)], [])) : "";

  // On a phone the map is wider than the screen: start with the interesting part in view.
  const look = (focus || [start, goal]).filter((n) => pos[n]).join("|");
  useEffect(() => {
    const el = box.current, names = look.split("|").filter(Boolean);
    if (!el || el.scrollWidth <= el.clientWidth || !names.length) return;
    const mid = names.reduce((a, n) => a + pos[n][0], 0) / names.length / VIEW.w;
    el.scrollTo({ left: mid * el.scrollWidth - el.clientWidth / 2, behavior: lessMotion() ? "auto" : "smooth" });
  }, [look, pos]);

  return (
    <div className="stage-scroll" ref={box} dir="ltr" tabIndex={0} role="group" aria-label={t("stage.label")}>
      <svg className={"road-stage" + (lang === "ur" ? " urdu" : "")} viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} aria-hidden="true">
        {/* The Kabul and the Indus meet at Attock Khurd and run side by side before they mix. */}
        <defs><linearGradient id="kabul-fade" gradientUnits="userSpaceOnUse" x1="0" y1="250" x2="0" y2="600">
          <stop offset="0" className="fade-from" /><stop offset="1" className="fade-to" /></linearGradient></defs>
        <path className="river indus" d="M760 -30 C 690 60 600 40 500 72 S 330 10 214 70 S 118 190 104 300 S 40 480 84 700 V 900" />
        <path className="river kabul" stroke="url(#kabul-fade)" d="M-600 60 C -300 10 -140 40 -40 24 C 20 20 60 8 128 46 S 160 110 120 160 S 74 250 78 320 S 20 450 50 560" />
        <text className="river-name" x="560" y="38">{t("river.indus")}</text>
        <text className="river-name" x="14" y="56">{t("river.kabul")}</text>

        {setup.roads.map((r) => {
          const a = pos[r.a], b = pos[r.b], shut = isClosed(closed, r.a, r.b);
          const label = `${name(r.a)} ↔ ${name(r.b)}`;
          return (
            <g key={`${r.a}|${r.b}`} className={"road" + (shut ? " shut" : "") + (onRoad ? " click" : "")} onClick={onRoad && (() => onRoad(r))}>
              <line className="road-hit" x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]}><title>{shut ? `${t("map.closedRoad")}: ${label}` : label}</title></line>
              <line className="road-base" x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />
              {shut && <path className="road-x" d={`M${(a[0] + b[0]) / 2 - 7} ${(a[1] + b[1]) / 2 - 7} l14 14 m0 -14 l-14 14`} />}
            </g>
          );
        })}

        {steps.map((s) => s.parent && pos[s.parent] && (
          <line key={s.node} className="tree" x1={pos[s.parent][0]} y1={pos[s.parent][1]} x2={pos[s.node][0]} y2={pos[s.node][1]} />
        ))}
        {whole && <path className="route-base" d={whole} />}

        {Object.entries(setup.nodes).map(([n, info]) => {
          const [x, y, side] = pos[n], [dx, dy, anchor] = LABEL[side];
          const stop = order.indexOf(n), chosen = selected.includes(n), isPlace = info.kind === "place";
          const end = n === start || n === goal;
          const big = end || stop >= 0 || chosen;
          const cls = ["node", info.kind, lit.has(n) && "lit", n === now && "now", onRoute.has(n) && "on-route", big && "big", isPlace && onPlace && "click"];
          return (
            <g key={n} className={cls.filter(Boolean).join(" ")} transform={`translate(${x} ${y})`} onClick={isPlace && onPlace ? () => onPlace(n) : undefined}>
              <title>{name(n)}</title>
              {isPlace && onPlace && <circle className="node-hit" r="20" />}
              {n === now && <circle className="pulse" r="16" />}
              {big ? <circle className="pin-dot" r="13" /> : <circle className="bulb" r={info.kind === "junction" ? 5.5 : 9} />}
              {stop >= 0 && <text className="stop-no" y="5.5" textAnchor="middle">{stop + 1}</text>}
              {(info.kind !== "junction" || onRoute.has(n)) && (
                <text className="label" x={big && (side === "l" || side === "r") ? dx * 1.35 : dx} y={big && side === "t" ? dy - 5 : big && side === "b" ? dy + 5 : dy} textAnchor={anchor}>{name(n)}</text>
              )}
            </g>
          );
        })}
        {drive && single && <Traveller d={single} />}
      </svg>
    </div>
  );
}
