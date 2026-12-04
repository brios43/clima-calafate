import type { SourceSeries } from "./types.ts";

/**
 * Motor de reglas: combina todas las fuentes y arma el resumen por día / franja.
 * Es determinístico y sin IA: los umbrales de abajo son la "política" operativa.
 */

export const AR_OFFSET_MS = -3 * 3600_000; // Argentina, UTC-3 sin horario de verano

/** Franjas horarias (hora local, [desde, hasta)). */
export const PERIODS = [
  { key: "manana", label: "MAÑANA", hours: "07-13 h", from: 7, to: 13 },
  { key: "tarde", label: "TARDE", hours: "13-20 h", from: 13, to: 20 },
] as const;
export type PeriodKey = (typeof PERIODS)[number]["key"];

/** Rangos de nudos alineados con los cortes del semáforo (12 y 20 kt). */
const WIND_BINS: [number, string][] = [
  [4, "0-3"],
  [7, "4-6"],
  [12, "7-11"],
  [16, "12-15"],
  [21, "16-20"],
  [26, "21-25"],
  [31, "26-30"],
  [36, "31-35"],
  [41, "36-40"],
];
export function knotRange(v: number): string {
  const r = Math.round(v);
  for (const [lim, label] of WIND_BINS) if (r < lim) return label;
  return "más de 40";
}

/**
 * Semáforo (nivel 0 🟢, 1 🟡, 2 🔴). Cada franja toma el peor de:
 *  - viento medio:  <12 kt 🟢 · 12-20 kt 🟡 · >20 kt 🔴
 *  - prob. de lluvia (fracción de fuentes que dan lluvia): ≤10% 🟢 · hasta 60% 🟡 · >60% 🔴
 *  - nubosidad (Windguru): bajas ≥50% → 🟡 · medias ≥75% → 🟡 (las altas no cuentan)
 *  - ráfagas: pesan un nivel menos (son picos esporádicos):
 *      12-20 kt no cambian la franja · >20 kt la llevan como mucho a 🟡
 */
export const THRESHOLDS = {
  yellowKt: 12,
  redKt: 21, // "más de 20" sobre el valor redondeado
  rainYellow: 0.1,
  rainRed: 0.6,
  rainMm: 0.2, // mm en la franja para considerar que una fuente "da lluvia"
  lowCloudYellow: 50, // % de nubes bajas (techo, tapan cerros)
  midCloudYellow: 75, // % de nubes medias
};
export const LIGHTS = ["🟢", "🟡", "🔴"] as const;

const DAY_NAMES = ["DOMINGO", "LUNES", "MARTES", "MIÉRCOLES", "JUEVES", "VIERNES", "SÁBADO"];
const DIRS = ["Norte", "Noreste", "Este", "Sudeste", "Sur", "Sudoeste", "Oeste", "Noroeste"];

export interface PeriodSummary {
  key: PeriodKey;
  label: string;
  hours: string;
  level: number;
  windLevel: number;
  gustLevel: number;
  rainLevel: number;
  cloudLevel: number;
  lowCloudLevel: number;
  midCloudLevel: number;
  wind?: number; // nudos (consenso)
  gust?: number; // nudos (consenso)
  dir?: string; // "Oeste" | "variable"
  rainProb: number; // 0..1, fracción de fuentes que dan lluvia
  rainRange: string; // "0-10%" ...
  rainMax: number; // mm, la fuente más lluviosa
  cloud?: number; // % total
  lowCloud?: number; // % nubes bajas
  midCloud?: number; // % nubes medias
  sky?: string;
  sources: number;
  perSource: { id: string; name: string; wind?: number; gust?: number; rain?: number }[];
  /** Con varias zonas: el resumen de cada una (la franja toma el color de la peor). */
  zones?: ZonePeriod[];
  /** Zona que define el color de la franja. */
  worstZone?: string;
  text: string;
}

export interface ZonePeriod {
  label: string;
  level: number;
  wind?: number;
  gust?: number;
  dir?: string;
  rainRange: string;
}

/** Una zona de una localidad (p. ej. "Punta Bandera" y "Lago adentro") con sus fuentes. */
export interface Zone {
  label: string;
  sources: SourceSeries[];
}

export interface DaySummary {
  date: string; // YYYY-MM-DD local
  title: string; // "LUNES 30/11"
  dayName: string; // "lunes"
  periods: PeriodSummary[];
  conclusion: string;
  /** Franja recomendada cuando una es claramente mejor que la otra. */
  best?: PeriodKey;
}

export interface Report {
  place: string;
  /** Nombres de las zonas cuando la localidad tiene más de una. */
  zones?: string[];
  windOnly?: boolean;
  generatedAt: string;
  sources: { id: string; name: string; issued?: string }[];
  days: DaySummary[];
  conclusions: { days: string; text: string }[];
  text: string;
}

const median = (xs: number[]) => {
  if (!xs.length) return undefined;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : undefined);

/** Proveedor de una serie: todos los modelos de Windguru (o de Windy, u Open-Meteo) cuentan como uno solo. */
export const providerOf = (id: string) =>
  id.startsWith("wg-") ? "windguru" : id.startsWith("windy-") ? "windy" : id.startsWith("om-") ? "openmeteo" : id;

/**
 * Combina un valor con el mismo peso por proveedor: dentro de cada proveedor se
 * resume con `within` (mediana por defecto) y luego se promedian los proveedores.
 */
function blend<T extends { id: string }>(
  rows: T[],
  pick: (r: T) => number | undefined,
  within: (xs: number[]) => number | undefined = median,
): number | undefined {
  const byProvider = new Map<string, number[]>();
  for (const r of rows) {
    const v = pick(r);
    if (v === undefined) continue;
    const k = providerOf(r.id);
    byProvider.set(k, [...(byProvider.get(k) ?? []), v]);
  }
  return mean([...byProvider.values()].flatMap((xs) => {
    const v = within(xs);
    return v === undefined ? [] : [v];
  }));
}

export function ktLevel(v: number | undefined) {
  if (v === undefined) return 0;
  const r = Math.round(v);
  return r >= THRESHOLDS.redKt ? 2 : r >= THRESHOLDS.yellowKt ? 1 : 0;
}
export function rainLevel(p: number) {
  return p > THRESHOLDS.rainRed ? 2 : p > THRESHOLDS.rainYellow ? 1 : 0;
}
export function rainRange(p: number) {
  if (p <= 0.1) return "0-10%";
  if (p <= 0.4) return "10-40%";
  if (p <= 0.7) return "40-70%";
  return "70-100%";
}

function dirName(deg: number) {
  return DIRS[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
}

/** Describe el cielo según nubes bajas y medias (las altas no afectan la operación). */
function skyPhrase(low?: number, mid?: number, total?: number) {
  if (low === undefined && mid === undefined) return undefined;
  const l = low ?? 0,
    m = mid ?? 0;
  if (l >= THRESHOLDS.lowCloudYellow) return "nubosidad baja abundante";
  if (m >= THRESHOLDS.midCloudYellow) return "cubierto con nubes medias";
  if (Math.max(l, m) >= 25) return "parcialmente nublado";
  return total !== undefined && total >= 50 ? "sólo nubes altas" : "despejado";
}

/** Cierra una lista en castellano: "a, b y c". */
function joinEs(xs: string[]) {
  return xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`;
}

function summarizePeriod(
  sources: SourceSeries[],
  startMs: number,
  endMs: number,
  p: (typeof PERIODS)[number],
  windOnly = false,
): Omit<PeriodSummary, "text"> {
  const perSource: PeriodSummary["perSource"] = [];
  let u = 0,
    v = 0,
    n = 0;
  const clouds: number[] = [];
  const lowClouds: number[] = [];
  const midClouds: number[] = [];
  for (const s of sources) {
    const pts = s.points.filter((x) => x.t >= startMs && x.t < endMs);
    if (!pts.length) continue;
    const gusts = pts.flatMap((x) => (x.gust === undefined ? [] : [x.gust]));
    const rains = pts.flatMap((x) => (x.precip === undefined ? [] : [x.precip]));
    perSource.push({
      id: s.id,
      name: s.name,
      wind: Math.max(...pts.map((x) => x.wind)),
      gust: gusts.length ? Math.max(...gusts) : undefined,
      rain: rains.length ? rains.reduce((a, b) => a + b, 0) : undefined,
    });
    for (const x of pts) {
      const r = (x.dir * Math.PI) / 180;
      u += Math.sin(r) * x.wind;
      v += Math.cos(r) * x.wind;
      n += x.wind;
      if (x.cloud !== undefined) clouds.push(x.cloud);
      if (x.lowCloud !== undefined) lowClouds.push(x.lowCloud);
      if (x.midCloud !== undefined) midClouds.push(x.midCloud);
    }
  }
  // Peso igual por proveedor (p. ej. SMN 50% / Windguru 50%): primero se resume cada proveedor
  // (mediana de sus modelos) y después se promedian los proveedores disponibles.
  const wind = blend(perSource, (s) => s.wind);
  const gust = blend(perSource, (s) => s.gust);
  const withRain = perSource.filter((s) => s.rain !== undefined);
  const rainProb = blend(withRain, (s) => (s.rain! >= THRESHOLDS.rainMm ? 1 : 0), mean) ?? 0;
  const rainMax = Math.max(0, ...withRain.map((s) => s.rain!));
  // Dirección: media vectorial; si es muy dispersa, "variable".
  const steadiness = n ? Math.hypot(u, v) / n : 0;
  const dir = n ? (steadiness > 0.5 ? dirName((Math.atan2(u, v) * 180) / Math.PI) : "variable") : undefined;
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : undefined);
  const cloud = avg(clouds);
  const lowCloud = avg(lowClouds);
  const midCloud = avg(midClouds);

  const windLevel = ktLevel(wind);
  const gustLevel = ktLevel(gust);
  // Con windOnly (barcos) la lluvia y las nubes no cuentan para el semáforo.
  const rl = windOnly ? 0 : rainLevel(rainProb);
  const lowCloudLevel = !windOnly && lowCloud !== undefined && lowCloud >= THRESHOLDS.lowCloudYellow ? 1 : 0;
  const midCloudLevel = !windOnly && midCloud !== undefined && midCloud >= THRESHOLDS.midCloudYellow ? 1 : 0;
  const cloudLevel = Math.max(lowCloudLevel, midCloudLevel);
  const gustEffect = Math.max(0, gustLevel - 1); // las ráfagas pesan un nivel menos

  return {
    key: p.key,
    label: p.label,
    hours: p.hours,
    level: Math.max(windLevel, gustEffect, rl, cloudLevel),
    windLevel,
    gustLevel,
    rainLevel: rl,
    cloudLevel,
    lowCloudLevel,
    midCloudLevel,
    wind,
    gust,
    dir,
    rainProb,
    rainRange: rainRange(rainProb),
    rainMax,
    cloud,
    lowCloud,
    midCloud,
    sky: windOnly ? undefined : skyPhrase(lowCloud, midCloud, cloud),
    sources: perSource.length,
    perSource,
  };
}

function periodText(s: Omit<PeriodSummary, "text">, windOnly = false): string {
  const head = `${LIGHTS[s.level]} ${s.label} (${s.hours}):`;
  if (s.wind === undefined) return `⚪ ${s.label} (${s.hours}): sin datos.`;
  const dir = s.dir === "variable" ? "variable " : s.dir ? `del ${s.dir} ` : "";
  let wind = `Viento ${dir}de ${knotRange(s.wind)} kt`;
  if (s.gust !== undefined && Math.round(s.gust) > Math.round(s.wind) + 2 && ktLevel(s.gust) > 0)
    wind += `, ráfagas de ${knotRange(s.gust)} kt`;
  const mm = s.rainMax >= 1 ? ` (hasta ${s.rainMax.toFixed(1).replace(".", ",")} mm)` : "";
  const rain = windOnly ? "" : ` Prob. de precipitaciones ${s.rainRange}${mm}.`;
  const sky = s.sky ? ` ${s.sky.charAt(0).toUpperCase()}${s.sky.slice(1)}.` : "";
  const zones = s.zones?.length
    ? ` ${s.zones
        .map((z) => {
          if (z.wind === undefined) return `${z.label} ${LIGHTS[z.level]} s/d`;
          const g = z.gust !== undefined && Math.round(z.gust) > Math.round(z.wind) + 2 ? ` (ráf. ${knotRange(z.gust)})` : "";
          return `${z.label} ${LIGHTS[z.level]} ${knotRange(z.wind)} kt${g}`;
        })
        .join(" · ")}.`
    : "";
  return `${head} ${wind}.${rain}${sky}${zones}`;
}

const worse = (x: RawPeriod, y: RawPeriod) =>
  x.level !== y.level ? x.level > y.level : (x.wind ?? -1) !== (y.wind ?? -1) ? (x.wind ?? -1) > (y.wind ?? -1) : (x.gust ?? -1) > (y.gust ?? -1);

/**
 * Junta la misma franja de varias zonas: manda la peor (el barco pasa por todas),
 * pero se guarda el detalle de cada zona para mostrarlas juntas.
 */
export function mergeZones(parts: { label: string; period: RawPeriod }[]): RawPeriod {
  const withData = parts.filter((x) => x.period.wind !== undefined);
  const pool = withData.length ? withData : parts;
  const worst = pool.reduce((a, b) => (worse(b.period, a.period) ? b : a));
  return {
    ...worst.period,
    perSource: parts.flatMap((x) => x.period.perSource),
    sources: parts.reduce((n, x) => n + x.period.sources, 0),
    zones: parts.map(({ label, period: q }) => ({ label, level: q.level, wind: q.wind, gust: q.gust, dir: q.dir, rainRange: q.rainRange })),
    worstZone: worst.label,
  };
}

type RawPeriod = Omit<PeriodSummary, "text">;

/**
 * ¿La franja `x` es claramente mejor que `y` aunque tengan el mismo color?
 * No puede ser peor en ningún factor y tiene que ganar en alguno: un nivel menos
 * en viento, ráfagas, lluvia o nubes, o al menos 3 kt menos de viento / 4 kt menos de ráfaga.
 */
export function clearlyBetter(x: RawPeriod, y: RawPeriod): boolean {
  const keys = ["windLevel", "gustLevel", "rainLevel", "cloudLevel"] as const;
  if (keys.some((k) => x[k] > y[k])) return false;
  if (keys.some((k) => x[k] < y[k])) return true;
  const dWind = (y.wind ?? 0) - (x.wind ?? 0);
  const dGust = (y.gust ?? y.wind ?? 0) - (x.gust ?? x.wind ?? 0);
  return dWind >= 3 || dGust >= 4;
}

function dayConclusion(periods: RawPeriod[]): { text: string; best?: PeriodKey } {
  const [m, a] = periods;
  if (!m || !a || m.wind === undefined || a.wind === undefined)
    return { text: "datos parciales, revisar más cerca de la fecha" };
  // ¿El color de la franja lo pone la lluvia/nubosidad y no el viento?
  const skyDriven = (x: typeof m) => x.windLevel < x.level && Math.max(0, x.gustLevel - 1) < x.level;
  if (m.level === 0 && a.level === 0) return { text: "buenas condiciones durante toda la jornada" };
  if (m.level < a.level)
    return {
      text: m.level === 0 ? "priorizar las operaciones durante la mañana" : "operar sólo durante la mañana y con precaución",
      best: "manana",
    };
  if (a.level < m.level) {
    if (skyDriven(m))
      return {
        text:
          m.rainLevel === m.level
            ? "evaluar la evolución de las precipitaciones durante la mañana"
            : "evaluar la nubosidad durante la mañana",
      };
    return {
      text: a.level === 0 ? "priorizar las operaciones durante la tarde" : "operar sólo durante la tarde y con precaución",
      best: "tarde",
    };
  }
  if (m.level === 1) {
    // Mismo color: si una franja es claramente más tranquila, se resalta.
    if (clearlyBetter(m, a)) return { text: "operar con precaución, priorizando la mañana", best: "manana" };
    if (clearlyBetter(a, m)) return { text: "operar con precaución, priorizando la tarde", best: "tarde" };
    return { text: "operar con precaución durante toda la jornada" };
  }
  return { text: "condiciones desfavorables, no se recomiendan operaciones" };
}

/** Fecha local (UTC-3) como YYYY-MM-DD para un instante. */
export function localDate(ms: number) {
  return new Date(ms + AR_OFFSET_MS).toISOString().slice(0, 10);
}

/** Etiqueta las series de una zona para que no choquen con las de otra. */
const tagZone = (z: Zone, i: number): SourceSeries[] =>
  z.sources.map((s) => ({ ...s, id: `z${i}:${s.id}`, name: `${z.label} · ${s.name}` }));

/** `days` incluye hoy: 6 = hoy + los próximos 5 días. */
export interface ReportOptions {
  /** Barcos: el semáforo mira sólo viento y ráfagas (sin lluvia ni nubes). */
  windOnly?: boolean;
}

export function buildReport(
  sources: SourceSeries[],
  now = new Date(),
  days = 6,
  place = "El Calafate",
  opts: ReportOptions = {},
): Report {
  return assemble((a, b, p) => summarizePeriod(sources, a, b, p, opts.windOnly), sources, now, days, place, opts);
}

/** Igual que buildReport pero con varias zonas: cada franja toma el color de la zona peor. */
export function buildZonedReport(
  zones: Zone[],
  now = new Date(),
  days = 6,
  place = "El Calafate",
  opts: ReportOptions = {},
): Report {
  if (zones.length === 1) return buildReport(zones[0].sources, now, days, place, opts);
  const tagged = zones.map((z, i) => ({ label: z.label, sources: tagZone(z, i) }));
  const r = assemble(
    (a, b, p) => mergeZones(tagged.map((z) => ({ label: z.label, period: summarizePeriod(z.sources, a, b, p, opts.windOnly) }))),
    tagged.flatMap((z) => z.sources),
    now,
    days,
    place,
    opts,
  );
  return { ...r, zones: zones.map((z) => z.label) };
}

function assemble(
  summarize: (startMs: number, endMs: number, p: (typeof PERIODS)[number]) => RawPeriod,
  sources: SourceSeries[],
  now: Date,
  days: number,
  place: string,
  opts: ReportOptions,
): Report {
  const todayLocal = localDate(now.getTime());
  const [y, mo, d] = todayLocal.split("-").map(Number);
  const out: DaySummary[] = [];

  for (let i = 0; i < days; i++) {
    // Medianoche local del día i, expresada en UTC.
    const dayStartUtc = Date.UTC(y, mo - 1, d + i) - AR_OFFSET_MS;
    const local = new Date(dayStartUtc + AR_OFFSET_MS);
    const raw = PERIODS.map((p) => summarize(dayStartUtc + p.from * 3600_000, dayStartUtc + p.to * 3600_000, p));
    const dd = String(local.getUTCDate()).padStart(2, "0");
    const mm = String(local.getUTCMonth() + 1).padStart(2, "0");
    const dayName = DAY_NAMES[local.getUTCDay()];
    const concl = dayConclusion(raw);
    out.push({
      date: local.toISOString().slice(0, 10),
      title: `${dayName} ${dd}/${mm}`,
      dayName: dayName.toLowerCase(),
      periods: raw.map((r) => ({ ...r, text: periodText(r, opts.windOnly) })),
      conclusion: concl.text,
      best: concl.best,
    });
  }

  // Agrupar días con la misma conclusión, en orden de aparición.
  const groups = new Map<string, string[]>();
  for (const day of out) groups.set(day.conclusion, [...(groups.get(day.conclusion) ?? []), day.dayName]);
  const conclusions = [...groups].map(([text, names]) => {
    const list = joinEs(names);
    return { days: list.charAt(0).toUpperCase() + list.slice(1), text };
  });

  const lines = [`Envío el reporte meteorológico de ${place} para los próximos días`, ""];
  for (const day of out) {
    lines.push(`*${day.title}*`, ...day.periods.map((p) => p.text), "");
  }
  lines.push("*CONCLUSIÓN OPERATIVA:*", "");
  for (const c of conclusions) lines.push(`• ${c.days}: ${c.text}.`);
  lines.push(
    "",
    opts.windOnly
      ? "Semáforo: viento 🟢 <12 kt · 🟡 12-20 kt · 🔴 >20 kt. Sólo cuenta el viento; las ráfagas pesan un nivel menos."
      : "Semáforo: viento 🟢 <12 kt · 🟡 12-20 kt · 🔴 >20 kt. Lluvia y nubes bajas/medias suman; las ráfagas pesan un nivel menos.",
  );

  return {
    place,
    windOnly: opts.windOnly,
    generatedAt: now.toISOString(),
    sources: sources.map(({ id, name, issued }) => ({ id, name, issued })),
    days: out,
    conclusions,
    text: lines.join("\n"),
  };
}
