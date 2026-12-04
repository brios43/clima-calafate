import { test } from "node:test";
import assert from "node:assert/strict";
import { parseSmnPron5d } from "./smn.ts";
import { parseWindyPoint } from "./windy.ts";
import { parseOpenMeteo } from "./openmeteo.ts";
import { buildReport, buildZonedReport, knotRange, ktLevel, rainLevel } from "./summary.ts";
import type { SourceSeries } from "./types.ts";

const SMN_SAMPLE = `OTRA_ESTACION
================================================================================================
     FECHA *          TEMPERATURA      VIENTO      PRECIPITACION(mm)
================================================================================================
 30/NOV/2026 00Hs.        19.0        38 |   5         0.0
================================================================================================
EL_CALAFATE_AERO
================================================================================================
     FECHA *          TEMPERATURA      VIENTO      PRECIPITACION(mm)
                                    (DIR | KM/H)
================================================================================================
 30/NOV/2026 09Hs.         9.0       276 |  14         0.0
 01/DIC/2026 15Hs.        14.8       276 |  37         1.5
================================================================================================
SIGUIENTE
 30/NOV/2026 09Hs.         9.0       276 |  99         0.0
`;

test("parsea la estación correcta del SMN, en hora local y nudos", () => {
  const pts = parseSmnPron5d(SMN_SAMPLE);
  assert.equal(pts.length, 2);
  assert.equal(new Date(pts[0].t).toISOString(), "2026-11-30T12:00:00.000Z"); // 09 h AR = 12 UTC
  assert.ok(Math.abs(pts[0].wind - 14 / 1.852) < 1e-9);
  assert.equal(pts[1].precip, 1.5);
});

test("rangos de nudos alineados con los cortes 12 / 20", () => {
  assert.equal(knotRange(5), "4-6");
  assert.equal(knotRange(11.4), "7-11");
  assert.equal(knotRange(12), "12-15");
  assert.equal(knotRange(20), "16-20");
  assert.equal(knotRange(20.6), "21-25");
});

test("semáforo: <12 verde, 12-20 amarillo, >20 rojo", () => {
  assert.deepEqual([ktLevel(11.4), ktLevel(12), ktLevel(20), ktLevel(21)], [0, 1, 1, 2]);
  assert.deepEqual([rainLevel(0), rainLevel(0.2), rainLevel(0.6), rainLevel(0.8)], [0, 1, 1, 2]);
});

/** Serie sintética: viento/ráfaga/lluvia constantes por franja para el día dado. */
function series(id: string, day: string, m: [number, number, number], a: [number, number, number]): SourceSeries {
  const base = Date.parse(`${day}T00:00:00-03:00`);
  const points = [];
  for (let h = 0; h < 24; h++) {
    const [wind, gust, precip] = h < 13 ? m : a;
    points.push({ t: base + h * 3600_000, wind, gust, precip, dir: 270, cloud: 50, lowCloud: 40 });
  }
  return { id, name: id, points };
}

test("ráfagas en amarillo con el resto en verde → franja verde", () => {
  const day = "2026-11-30";
  const src = [1, 2, 3].map((i) => series(`s${i}`, day, [9, 15, 0], [9, 15, 0]));
  const r = buildReport(src, new Date(`${day}T10:00:00-03:00`), 1);
  assert.deepEqual(r.days[0].periods.map((p) => p.level), [0, 0]);
  assert.equal(r.days[0].conclusion, "buenas condiciones durante toda la jornada");
});

test("nubes bajas ≥50% → amarillo", () => {
  const day = "2026-11-30";
  const src = [series("a", day, [5, 6, 0], [5, 6, 0])];
  for (const pt of src[0].points) pt.lowCloud = pt.t < Date.parse(`${day}T13:00:00-03:00`) ? 60 : 10;
  const r = buildReport(src, new Date(`${day}T10:00:00-03:00`), 1);
  const [m, a] = r.days[0].periods;
  assert.deepEqual([m.level, a.level], [1, 0]);
  assert.match(m.text, /Nubosidad baja abundante/);
  assert.equal(r.days[0].conclusion, "evaluar la nubosidad durante la mañana");
});

test("mañana tranquila, tarde con viento fuerte", () => {
  const day = "2026-11-30";
  const src = [1, 2, 3].map((i) => series(`s${i}`, day, [9, 15, 0], [22, 30, 0]));
  const r = buildReport(src, new Date(`${day}T10:00:00-03:00`), 1);
  const [m, a] = r.days[0].periods;
  assert.equal(r.days[0].title, "LUNES 30/11");
  assert.equal(m.text, "🟢 MAÑANA (07-13 h): Viento del Oeste de 7-11 kt, ráfagas de 12-15 kt. Prob. de precipitaciones 0-10%. Parcialmente nublado.");
  assert.equal(a.text, "🔴 TARDE (13-20 h): Viento del Oeste de 21-25 kt, ráfagas de 26-30 kt. Prob. de precipitaciones 0-10%. Parcialmente nublado.");
  assert.equal(r.days[0].conclusion, "priorizar las operaciones durante la mañana");
  assert.match(r.text, /• Lunes: priorizar las operaciones durante la mañana\./);
});

test("lluvia en la mañana con viento suave → evaluar precipitaciones", () => {
  const day = "2026-12-03";
  const src = [
    series("a", day, [5, 8, 0.2], [8, 10, 0]),
    series("b", day, [5, 8, 0.3], [8, 10, 0]),
    series("c", day, [5, 8, 0], [8, 10, 0]),
    series("d", day, [5, 8, 0], [8, 10, 0]),
  ]; // 2 de 4 fuentes con lluvia = 50% → 🟡
  const r = buildReport(src, new Date(`${day}T08:00:00-03:00`), 1);
  const [m, a] = r.days[0].periods;
  assert.equal(m.level, 1);
  assert.equal(a.level, 0);
  assert.equal(m.rainRange, "40-70%");
  assert.equal(r.days[0].conclusion, "evaluar la evolución de las precipitaciones durante la mañana");
});

test("SMN y Windguru pesan 50/50 (los 4 modelos de Windguru cuentan como uno)", () => {
  const day = "2026-11-30";
  const wg = [1, 2, 3, 4].map((i) => series(`wg-${i}`, day, [10, 12, 0], [10, 12, 0]));
  const smn = series("smn", day, [20, 20, 1], [20, 20, 0]);
  const r = buildReport([...wg, smn], new Date(`${day}T10:00:00-03:00`), 1);
  const [m] = r.days[0].periods;
  assert.equal(m.wind, 15); // (10 + 20) / 2, no la mediana de 5 valores (=10)
  assert.equal(m.rainProb, 0.5); // SMN llueve, Windguru no → 50%
});

test("nubes medias: ≥75% → amarillo; nubes altas no cuentan", () => {
  const day = "2026-11-30";
  const src = [series("wg-1", day, [5, 6, 0], [5, 6, 0])];
  const noon = Date.parse(`${day}T13:00:00-03:00`);
  for (const pt of src[0].points) {
    pt.lowCloud = 0;
    pt.midCloud = pt.t < noon ? 80 : 0;
    pt.cloud = pt.t < noon ? 80 : 95; // a la tarde: 95% total, todo nubes altas
  }
  const r = buildReport(src, new Date(`${day}T10:00:00-03:00`), 1);
  const [m, a] = r.days[0].periods;
  assert.deepEqual([m.level, a.level], [1, 0]);
  assert.match(m.text, /Cubierto con nubes medias/);
  assert.match(a.text, /Sólo nubes altas/);
});

test("las dos franjas en amarillo pero la mañana más tranquila → priorizar la mañana", () => {
  const day = "2026-12-01";
  // Mañana 12-15 kt con ráfagas 16-20; tarde 16-20 kt con ráfagas 21-25 (caso real del 01/12).
  const src = [1, 2, 3].map((i) => series(`s${i}`, day, [14, 18, 0], [18, 23, 0]));
  const r = buildReport(src, new Date(`${day}T06:00:00-03:00`), 1);
  const [m, a] = r.days[0].periods;
  assert.deepEqual([m.level, a.level], [1, 1]);
  assert.equal(r.days[0].conclusion, "operar con precaución, priorizando la mañana");
  assert.equal(r.days[0].best, "manana");
});

test("las dos franjas en amarillo y parecidas → precaución toda la jornada, sin franja destacada", () => {
  const day = "2026-12-01";
  const src = [1, 2, 3].map((i) => series(`s${i}`, day, [14, 18, 0], [15, 19, 0]));
  const r = buildReport(src, new Date(`${day}T06:00:00-03:00`), 1);
  assert.equal(r.days[0].conclusion, "operar con precaución durante toda la jornada");
  assert.equal(r.days[0].best, undefined);
});

test("por defecto: hoy + 5 días y el texto nombra la localidad", () => {
  const r = buildReport([], new Date("2026-11-30T10:00:00-03:00"), undefined, "El Chaltén");
  assert.equal(r.days.length, 6);
  assert.match(r.text, /^Envío el reporte meteorológico de El Chaltén/);
});

test("Windy: m/s → nudos y sus modelos pesan como un solo proveedor", () => {
  const s = parseWindyPoint(
    { header: { refTime: "2026-11-30T00:00:00Z" }, data: { ts: [1, 2], wind: [5, null], windGust: [10, 1], windDir: [270, 90], precipAmount: [0.4, 0] } },
    { id: "ecmwf", name: "ECMWF 9 km" },
  );
  assert.equal(s.id, "windy-ecmwf");
  assert.equal(s.points.length, 1); // el paso sin viento se descarta
  assert.ok(Math.abs(s.points[0].wind - 9.72) < 0.01);
  assert.ok(Math.abs(s.points[0].gust! - 19.44) < 0.01);

  const day = "2026-11-30";
  const wg = [1, 2, 3, 4].map((i) => series(`wg-${i}`, day, [10, 12, 0], [10, 12, 0]));
  const wy = [1, 2, 3].map((i) => series(`windy-${i}`, day, [20, 24, 0], [20, 24, 0]));
  const r = buildReport([...wg, ...wy], new Date(`${day}T10:00:00-03:00`), 1);
  assert.equal(r.days[0].periods[0].wind, 15); // (10 + 20) / 2
});

test("Open-Meteo: una serie por modelo, con nubes, y pesa como un solo proveedor", () => {
  const t0 = Date.parse("2026-11-30T10:00:00-03:00") / 1000;
  const h: Record<string, unknown[]> = { time: [t0, t0 + 3600] };
  for (const m of ["ukmo_seamless", "gem_seamless", "meteofrance_seamless", "jma_seamless"]) {
    h[`wind_speed_10m_${m}`] = m === "meteofrance_seamless" ? [null, null] : [20, 22];
    h[`wind_direction_10m_${m}`] = [270, 270];
    h[`wind_gusts_10m_${m}`] = m === "jma_seamless" ? [null, null] : [30, 32];
    h[`precipitation_${m}`] = [0, 0];
    h[`cloud_cover_low_${m}`] = [80, 80];
    h[`cloud_cover_mid_${m}`] = [0, 0];
  }
  const om = parseOpenMeteo({ hourly: h });
  assert.deepEqual(om.map((s) => s.id), ["om-ukmo", "om-gem", "om-jma"]); // Météo-France sin datos se descarta
  assert.equal(om[2].points[0].gust, undefined);
  assert.equal(om[0].points[0].lowCloud, 80);

  const day = "2026-11-30";
  const wy = [1, 2, 3].map((i) => series(`windy-${i}`, day, [10, 12, 0], [10, 12, 0]));
  const r = buildReport([...wy, ...om], new Date(`${day}T08:00:00-03:00`), 1);
  const p = r.days[0].periods[0];
  assert.equal(p.wind, 16); // (10 + 22) / 2
  assert.equal(p.cloudLevel, 1); // nubes bajas de Open-Meteo cuentan
});

test("zonas: la franja toma el color de la peor y guarda las dos", () => {
  const day = "2026-12-05";
  const puerto = { label: "Punta Bandera", sources: [1, 2].map((i) => series(`p${i}`, day, [8, 10, 0], [8, 10, 0])) };
  const adentro = { label: "Lago adentro", sources: [1, 2].map((i) => series(`a${i}`, day, [14, 18, 0], [6, 8, 0])) };
  const r = buildZonedReport([puerto, adentro], new Date(`${day}T06:00:00-03:00`), 1, "Lago Argentino", { windOnly: true });
  const [m, a] = r.days[0].periods;
  assert.equal(m.level, 1);
  assert.equal(m.worstZone, "Lago adentro");
  assert.deepEqual(m.zones!.map((z) => z.level), [0, 1]);
  assert.equal(a.level, 0);
  assert.equal(r.days[0].best, "tarde");
  assert.deepEqual(r.zones, ["Punta Bandera", "Lago adentro"]);
  assert.match(m.text, /Punta Bandera 🟢 7-11 kt · Lago adentro 🟡 12-15 kt \(ráf. 16-20\)/);
  assert.equal(new Set(r.sources.map((s) => s.id)).size, 4); // ids de zonas no chocan
});

test("windOnly: lluvia y nubes no cambian el color ni aparecen en el texto", () => {
  const day = "2026-12-05";
  const src = [1, 2].map((i) => series(`s${i}`, day, [8, 10, 5], [8, 10, 5]));
  const boat = buildReport(src, new Date(`${day}T06:00:00-03:00`), 1, "Lago Viedma", { windOnly: true });
  const plane = buildReport(src, new Date(`${day}T06:00:00-03:00`), 1, "El Calafate");
  assert.equal(boat.days[0].periods[0].level, 0);
  assert.equal(plane.days[0].periods[0].level, 2);
  assert.doesNotMatch(boat.text, /precipitaciones/);
  assert.match(boat.text, /Sólo cuenta el viento/);
});
