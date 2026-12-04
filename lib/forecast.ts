import { fetchSmn } from "./smn.ts";
import { fetchWindguru } from "./windguru.ts";
import { fetchWindy } from "./windy.ts";
import { fetchOpenMeteo } from "./openmeteo.ts";
import { buildReport, buildZonedReport, type Report, type Zone } from "./summary.ts";
import { LOCATIONS, type Location, type LocationKey } from "./locations.ts";
import type { SourceSeries } from "./types.ts";

export const REVALIDATE_SECONDS = 1800;

export interface ForecastResult extends Report {
  errors: string[];
}

/** Windy + Open-Meteo para un punto exacto. */
async function fetchPoint(lat: number, lon: number, errors: string[], prefix = ""): Promise<SourceSeries[]> {
  const [wy, om] = await Promise.allSettled([fetchWindy(lat, lon), fetchOpenMeteo(lat, lon)]);
  const out: SourceSeries[] = [];
  if (wy.status === "fulfilled") out.push(...wy.value);
  else errors.push(`${prefix}Windy: ${wy.reason?.message ?? wy.reason}`);
  if (om.status === "fulfilled") out.push(...om.value);
  else errors.push(`${prefix}Open-Meteo: ${om.reason?.message ?? om.reason}`);
  return out;
}

/**
 * Baja las fuentes de la localidad en paralelo; si una falla, sigue con las demás.
 * Windguru/SMN por spot o estación; Windy + Open-Meteo por cada punto exacto (zona).
 */
export async function getForecast(loc: LocationKey = "calafate"): Promise<ForecastResult> {
  const L: Location = LOCATIONS[loc];
  const errors: string[] = [];
  const points = L.points ?? [];
  const multi = points.length > 1;
  const [wg, smn, ...zones] = await Promise.allSettled([
    L.windguruSpot ? fetchWindguru(L.windguruSpot) : Promise.resolve([] as SourceSeries[]),
    L.smnStation ? fetchSmn(L.smnStation, L.smnName).then((s) => [s]) : Promise.resolve([] as SourceSeries[]),
    ...points.map((p) => fetchPoint(p.lat, p.lon, errors, multi ? `${p.label} · ` : "")),
  ]);
  const base: SourceSeries[] = [];
  if (wg.status === "fulfilled") base.push(...wg.value);
  else errors.push(`Windguru: ${wg.reason?.message ?? wg.reason}`);
  if (smn.status === "fulfilled") base.push(...smn.value);
  else errors.push(`SMN: ${smn.reason?.message ?? smn.reason}`);
  const zoneSeries = zones.map((z) => (z.status === "fulfilled" ? z.value : []));

  if (multi) {
    const zs: Zone[] = points.map((p, i) => ({ label: p.label, sources: [...base, ...zoneSeries[i]] }));
    return { ...buildZonedReport(zs, new Date(), 6, L.place, { windOnly: L.windOnly }), errors };
  }
  return { ...buildReport([...base, ...(zoneSeries[0] ?? [])], new Date(), 6, L.place, { windOnly: L.windOnly }), errors };
}
