import type { ForecastPoint, SourceSeries } from "./types.ts";

/**
 * Cliente de la API interna (no documentada) que usa windguru.cz en su propia web.
 * No requiere token, pero sí un Referer de windguru.cz.
 */
const BASE = "https://www.windguru.cz/int/iapi.php";
const HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36",
  Referer: "https://www.windguru.cz/",
};

export const WINDGURU_SPOT = 476668; // El Calafate (El Chaltén: 1309753)

interface ModelRef {
  id_model: number;
  initstr: string;
  rundef: string;
  cachefix?: string;
}

async function getJson(params: Record<string, string | number>, revalidate: number) {
  const url = `${BASE}?${new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]))}`;
  const res = await fetch(url, { headers: HEADERS, next: { revalidate } } as RequestInit);
  if (!res.ok) throw new Error(`Windguru HTTP ${res.status}`);
  return res.json();
}

type Num = number | null | undefined;
const num = (x: Num) => (typeof x === "number" && Number.isFinite(x) ? x : undefined);

export function parseWindguruForecast(json: any): SourceSeries {
  const f = json.fcst;
  const init = f.initstamp * 1000;
  const hours: number[] = f.hours;
  const points: ForecastPoint[] = [];
  for (let i = 0; i < hours.length; i++) {
    const wind = num(f.WINDSPD?.[i]);
    const dir = num(f.WINDDIR?.[i]);
    if (wind === undefined || dir === undefined) continue;
    const step = i > 0 ? hours[i] - hours[i - 1] : 1;
    // APCP1 = precipitación de la última hora; APCP = de las últimas 3 h.
    const precip = step <= 1 ? num(f.APCP1?.[i]) : num(f.APCP?.[i]) ?? num(f.APCP1?.[i]);
    points.push({
      t: init + hours[i] * 3600_000,
      wind,
      dir,
      gust: num(f.GUST?.[i]),
      precip,
      cloud: num(f.TCDC?.[i]),
      lowCloud: num(f.LCDC?.[i]),
      midCloud: num(f.MCDC?.[i]),
    });
  }
  return {
    id: `wg-${f.id_model}`,
    name: `Windguru · ${f.model_longname ?? f.model_name}`,
    issued: new Date(init).toISOString(),
    points,
  };
}

/** Baja todos los modelos que Windguru ofrece para el spot (GFS, IFS, ICON, GDPS...). */
export async function fetchWindguru(spot = WINDGURU_SPOT, revalidate = 1800): Promise<SourceSeries[]> {
  const meta = await getJson({ q: "forecast_spot", id_spot: spot }, revalidate);
  const models: ModelRef[] = meta?.tabs?.[0]?.id_model_arr ?? [];
  if (!models.length) throw new Error("Windguru: el spot no devolvió modelos");
  const results = await Promise.allSettled(
    models.map((m) =>
      getJson(
        {
          q: "forecast",
          id_model: m.id_model,
          rundef: m.rundef,
          initstr: m.initstr,
          id_spot: spot,
          cachefix: m.cachefix ?? "",
        },
        revalidate,
      ).then(parseWindguruForecast),
    ),
  );
  return results.flatMap((r) => (r.status === "fulfilled" && r.value.points.length ? [r.value] : []));
}
