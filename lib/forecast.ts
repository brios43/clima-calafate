import { fetchSmn } from "./smn.ts";
import { fetchWindguru } from "./windguru.ts";
import { fetchWindy } from "./windy.ts";
import { buildReport, type Report } from "./summary.ts";
import { LOCATIONS, type LocationKey } from "./locations.ts";
import type { SourceSeries } from "./types.ts";

export const REVALIDATE_SECONDS = 1800;

export interface ForecastResult extends Report {
  errors: string[];
}

/** Baja Windguru + SMN + Windy (según la localidad) en paralelo; si una fuente falla, sigue con las demás. */
export async function getForecast(loc: LocationKey = "calafate"): Promise<ForecastResult> {
  const L = LOCATIONS[loc];
  const [wg, smn, wy] = await Promise.allSettled([
    fetchWindguru(L.windguruSpot),
    L.smnStation ? fetchSmn(L.smnStation, L.smnName) : Promise.resolve(undefined),
    L.windy ? fetchWindy(L.windy.lat, L.windy.lon) : Promise.resolve([]),
  ]);
  const sources: SourceSeries[] = [];
  const errors: string[] = [];
  if (wg.status === "fulfilled") sources.push(...wg.value);
  else errors.push(`Windguru: ${wg.reason?.message ?? wg.reason}`);
  if (smn.status === "fulfilled") smn.value && sources.push(smn.value);
  else errors.push(`SMN: ${smn.reason?.message ?? smn.reason}`);
  if (wy.status === "fulfilled") sources.push(...wy.value);
  else errors.push(`Windy: ${wy.reason?.message ?? wy.reason}`);
  return { ...buildReport(sources, new Date(), 6, L.name), errors };
}
