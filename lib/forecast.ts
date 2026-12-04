import { fetchSmn } from "./smn.ts";
import { fetchWindguru } from "./windguru.ts";
import { fetchWindy } from "./windy.ts";
import { fetchOpenMeteo } from "./openmeteo.ts";
import { buildReport, type Report } from "./summary.ts";
import { LOCATIONS, type LocationKey } from "./locations.ts";
import type { SourceSeries } from "./types.ts";

export const REVALIDATE_SECONDS = 1800;

export interface ForecastResult extends Report {
  errors: string[];
}

/** Baja Windguru + SMN + Windy + Open-Meteo (según la localidad) en paralelo; si una fuente falla, sigue con las demás. */
export async function getForecast(loc: LocationKey = "calafate"): Promise<ForecastResult> {
  const L = LOCATIONS[loc];
  const none = Promise.resolve([] as SourceSeries[]);
  const jobs: [string, Promise<SourceSeries[]>][] = [
    ["Windguru", L.windguruSpot ? fetchWindguru(L.windguruSpot) : none],
    ["SMN", L.smnStation ? fetchSmn(L.smnStation, L.smnName).then((s) => [s]) : none],
    ["Windy", L.point ? fetchWindy(L.point.lat, L.point.lon) : none],
    ["Open-Meteo", L.point ? fetchOpenMeteo(L.point.lat, L.point.lon) : none],
  ];
  const results = await Promise.allSettled(jobs.map(([, p]) => p));
  const sources: SourceSeries[] = [];
  const errors: string[] = [];
  results.forEach((r, i) => {
    if (r.status === "fulfilled") sources.push(...r.value);
    else errors.push(`${jobs[i][0]}: ${r.reason?.message ?? r.reason}`);
  });
  return { ...buildReport(sources, new Date(), 6, L.point?.label ?? L.name), errors };
}
