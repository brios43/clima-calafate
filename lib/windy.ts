import type { ForecastPoint, SourceSeries } from "./types.ts";

/**
 * API interna (no documentada) que usa windy.com para el pronóstico de un punto.
 * Responde sin token. Viento y ráfagas vienen en m/s; lluvia en mm por paso (3 h).
 */
const BASE = "https://node.windy.com/forecast/point";
const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36",
  Referer: "https://www.windy.com/",
};
const MS_TO_KT = 1.943844;
export const WINDY_MODELS = [
  { id: "ecmwf", name: "ECMWF 9 km" },
  { id: "gfs", name: "GFS 22 km" },
  { id: "icon", name: "ICON 13 km" },
] as const;

const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : undefined);

export function parseWindyPoint(json: any, model: { id: string; name: string }): SourceSeries {
  const d = json?.data ?? {};
  const ts: number[] = d.ts ?? [];
  const points: ForecastPoint[] = [];
  for (let i = 0; i < ts.length; i++) {
    const wind = num(d.wind?.[i]);
    const dir = num(d.windDir?.[i]);
    if (wind === undefined || dir === undefined) continue;
    const gust = num(d.windGust?.[i]);
    points.push({
      t: ts[i],
      wind: wind * MS_TO_KT,
      dir,
      gust: gust === undefined ? undefined : gust * MS_TO_KT,
      precip: num(d.precipAmount?.[i]),
    });
  }
  const ref = json?.header?.refTime as string | undefined;
  return { id: `windy-${model.id}`, name: `Windy · ${model.name}`, issued: ref, points };
}

/** Baja ECMWF, GFS e ICON de Windy para un punto; si alguno falla, sigue con los demás. */
export async function fetchWindy(lat: number, lon: number, revalidate = 1800): Promise<SourceSeries[]> {
  const results = await Promise.allSettled(
    WINDY_MODELS.map(async (m) => {
      const url = `${BASE}/${m.id}/v3.0/${lat}/${lon}?days=7&include=header&source=detail&step=1`;
      const res = await fetch(url, { headers: HEADERS, next: { revalidate } } as RequestInit);
      if (!res.ok) throw new Error(`Windy ${m.id} HTTP ${res.status}`);
      return parseWindyPoint(await res.json(), m);
    }),
  );
  const ok = results.flatMap((r) => (r.status === "fulfilled" && r.value.points.length ? [r.value] : []));
  if (!ok.length) throw new Error("Windy: ningún modelo respondió");
  return ok;
}
