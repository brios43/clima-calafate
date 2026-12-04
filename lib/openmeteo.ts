import type { ForecastPoint, SourceSeries } from "./types.ts";

/**
 * Open-Meteo: API pública y gratuita (uso no comercial), sin token, para cualquier coordenada.
 * Se piden modelos que Windy no tiene, así la segunda fuente es independiente.
 * Viento y ráfagas en nudos; lluvia en mm por hora; nubes en %.
 */
const BASE = "https://api.open-meteo.com/v1/forecast";
export const OPENMETEO_MODELS = [
  { id: "ukmo_seamless", short: "ukmo", name: "UKMO (Reino Unido)" },
  { id: "gem_seamless", short: "gem", name: "GEM (Canadá)" },
  { id: "meteofrance_seamless", short: "meteofrance", name: "Météo-France" },
  { id: "jma_seamless", short: "jma", name: "JMA (Japón)" },
] as const;
const FIELDS = [
  "wind_speed_10m",
  "wind_direction_10m",
  "wind_gusts_10m",
  "precipitation",
  "cloud_cover",
  "cloud_cover_low",
  "cloud_cover_mid",
];

const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : undefined);

export function openMeteoUrl(lat: number, lon: number): string {
  const q = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    hourly: FIELDS.join(","),
    models: OPENMETEO_MODELS.map((m) => m.id).join(","),
    wind_speed_unit: "kn",
    forecast_days: "7",
    timeformat: "unixtime",
  });
  return `${BASE}?${q}`;
}

/** Separa la respuesta multi-modelo en una serie por modelo (saltea horas sin viento). */
export function parseOpenMeteo(json: any): SourceSeries[] {
  const h = json?.hourly ?? {};
  const time: number[] = h.time ?? [];
  const out: SourceSeries[] = [];
  for (const m of OPENMETEO_MODELS) {
    const f = (k: string, i: number) => num(h[`${k}_${m.id}`]?.[i]);
    const points: ForecastPoint[] = [];
    for (let i = 0; i < time.length; i++) {
      const wind = f("wind_speed_10m", i);
      const dir = f("wind_direction_10m", i);
      if (wind === undefined || dir === undefined) continue;
      points.push({
        t: time[i] * 1000,
        wind,
        dir,
        gust: f("wind_gusts_10m", i),
        precip: f("precipitation", i),
        cloud: f("cloud_cover", i),
        lowCloud: f("cloud_cover_low", i),
        midCloud: f("cloud_cover_mid", i),
      });
    }
    if (points.length) out.push({ id: `om-${m.short}`, name: `Open-Meteo · ${m.name}`, points });
  }
  return out;
}

export async function fetchOpenMeteo(lat: number, lon: number, revalidate = 1800): Promise<SourceSeries[]> {
  const res = await fetch(openMeteoUrl(lat, lon), { next: { revalidate } } as RequestInit);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const series = parseOpenMeteo(await res.json());
  if (!series.length) throw new Error("ningún modelo respondió");
  return series;
}
