import { fetchSmn } from "./smn.ts";
import { fetchWindguru } from "./windguru.ts";
import { buildReport, type Report } from "./summary.ts";
import type { SourceSeries } from "./types.ts";

export const REVALIDATE_SECONDS = 1800;

export interface ForecastResult extends Report {
  errors: string[];
}

/** Baja SMN + Windguru en paralelo; si una fuente falla, sigue con las demás. */
export async function getForecast(): Promise<ForecastResult> {
  const [wg, smn] = await Promise.allSettled([fetchWindguru(), fetchSmn()]);
  const sources: SourceSeries[] = [];
  const errors: string[] = [];
  if (wg.status === "fulfilled") sources.push(...wg.value);
  else errors.push(`Windguru: ${wg.reason?.message ?? wg.reason}`);
  if (smn.status === "fulfilled") sources.push(smn.value);
  else errors.push(`SMN: ${smn.reason?.message ?? smn.reason}`);
  return { ...buildReport(sources), errors };
}
