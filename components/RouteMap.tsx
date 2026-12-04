"use client";
import { useState } from "react";

export interface RouteMapGeometry {
  w: number;
  h: number;
  lake: string;
  legs: string[];
  lakeLabel: { text: string; x: number; y: number };
  town: { name: string; x: number; y: number };
  points: { label: string; x: number; y: number; dx: number; dy: number; anchor: string }[];
  attribution: string;
}

export interface RouteMapDay {
  title: string;
  conclusion: string;
  periods: { label: string; hours: string; level: number; zones: { label: string; level: number; wind?: number; gust?: number; dir?: string }[] }[];
}

const STATUS = ["Operable", "Precaución", "Desfavorable"];
const DIR_DEG: Record<string, number> = { Norte: 0, Noreste: 45, Este: 90, Sudeste: 135, Sur: 180, Sudoeste: 225, Oeste: 270, Noroeste: 315 };
const BINS: [number, string][] = [[4, "0-3"], [7, "4-6"], [12, "7-11"], [16, "12-15"], [21, "16-20"], [26, "21-25"], [31, "26-30"], [36, "31-35"], [41, "36-40"]];
const kt = (v?: number) => {
  if (v === undefined) return "–";
  const r = Math.round(v);
  return BINS.find(([lim]) => r < lim)?.[1] ?? "más de 40";
};

/** Arrow showing where the wind blows TO (it comes from `dir`), drawn beside the pin. */
function WindArrow({ x, y, dir, side }: { x: number; y: number; dir: string; side: number }) {
  const a = ((DIR_DEG[dir] + 180) * Math.PI) / 180;
  const ux = Math.sin(a), uy = -Math.cos(a), half = 15;
  const cx = x + side * 26, cy = y - 18;
  const ex = cx + ux * half, ey = cy + uy * half;
  return (
    <g className="rm-arrow">
      <line x1={cx - ux * half} y1={cy - uy * half} x2={ex} y2={ey} />
      <path d={`M${ex + ux * 6},${ey + uy * 6} L${ex - uy * 5 - ux * 3},${ey + ux * 5 - uy * 3} L${ex + uy * 5 - ux * 3},${ey - ux * 5 - uy * 3}Z`} />
    </g>
  );
}

export function RouteMap({ geo, days }: { geo: RouteMapGeometry; days: RouteMapDay[] }) {
  const [day, setDay] = useState(0);
  const [per, setPer] = useState(0);
  const P = days[day]?.periods[per];
  if (!P) return null;
  const zone = (label: string) => P.zones.find((z) => z.label === label);
  return (
    <div className="rm">
      <div className="rm-controls">
        <div className="rm-seg" role="group" aria-label="Día">
          {days.map((d, i) => (
            <button key={d.title} type="button" aria-pressed={i === day} onClick={() => setDay(i)}>
              {d.title.split(" ")[0].slice(0, 3)} {d.title.split(" ")[1]}
            </button>
          ))}
        </div>
        <div className="rm-seg" role="group" aria-label="Franja">
          {days[0].periods.map((p, i) => (
            <button key={p.label} type="button" aria-pressed={i === per} onClick={() => setPer(i)}>
              {p.label.charAt(0) + p.label.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>
      <svg className="rm-map" viewBox={`0 0 ${geo.w} ${geo.h}`} role="img" aria-label={`Mapa del recorrido por el ${geo.lakeLabel.text}`}>
        <path className="rm-lake" d={geo.lake} />
        <text className="rm-lakename" x={geo.lakeLabel.x} y={geo.lakeLabel.y}>
          {geo.lakeLabel.text}
        </text>
        <g className="rm-town">
          <circle cx={geo.town.x} cy={geo.town.y} r={4} />
          <text x={geo.town.x + 8} y={geo.town.y + 18}>
            {geo.town.name}
          </text>
        </g>
        {geo.legs.map((d, i) => (
          <path key={i} className="rm-leg" d={d} />
        ))}
        {geo.points.map((pt, i) => {
          const z = zone(pt.label);
          const lvl = z?.level ?? 0;
          return (
            <g key={pt.label} className="rm-pin">
              <title>{`${pt.label}: ${STATUS[lvl]}, viento ${kt(z?.wind)} kt${z?.dir ? ` del ${z.dir}` : ""}, ráfagas ${kt(z?.gust)} kt`}</title>
              {z?.dir && z.dir in DIR_DEG && <WindArrow x={pt.x} y={pt.y} dir={z.dir} side={pt.anchor === "start" ? -1 : 1} />}
              <circle className={`rm-dot l${lvl}`} cx={pt.x} cy={pt.y} r={12} />
              <text className="rm-num" x={pt.x} y={pt.y}>
                {i + 1}
              </text>
              <text className="rm-lbl" x={pt.x + pt.dx} y={pt.y + pt.dy} textAnchor={pt.anchor as "start" | "end"}>
                {pt.label}
              </text>
              <text className="rm-wind" x={pt.x + pt.dx} y={pt.y + pt.dy + 16} textAnchor={pt.anchor as "start" | "end"}>
                {`${kt(z?.wind)} kt · ráf. ${kt(z?.gust)}`}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="rm-legend">
        <span><i className="rm-sw l0" />Operable</span>
        <span><i className="rm-sw l1" />Precaución</span>
        <span><i className="rm-sw l2" />Desfavorable</span>
        <span><i className="rm-dash" />Recorrido</span>
        <span>→ hacia dónde sopla el viento</span>
        <span className="rm-attr">{geo.attribution}</span>
      </div>
      <p className="rm-concl">
        {days[day].title} · {P.label} ({P.hours}): {STATUS[P.level]}. Día: {days[day].conclusion.charAt(0).toUpperCase() + days[day].conclusion.slice(1)}.
      </p>
    </div>
  );
}
