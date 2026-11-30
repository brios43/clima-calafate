import type { ForecastPoint, SourceSeries } from "./types.ts";

/**
 * Datos abiertos del SMN: "Pronóstico 5 días" (pron5d), un .txt diario con
 * pronósticos cada 3 h para ~200 estaciones. Público, sin token.
 * https://www.smn.gob.ar/descarga-de-datos
 */
const BASE = "https://ssl.smn.gob.ar/dpd/descarga_opendata.php?file=pron5d/pron";
export const SMN_STATION = "EL_CALAFATE_AERO";

const KMH_TO_KT = 1 / 1.852;
const MONTHS: Record<string, number> = {
  ENE: 0, FEB: 1, MAR: 2, ABR: 3, MAY: 4, JUN: 5, JUL: 6, AGO: 7, SEP: 8, SET: 8, OCT: 9, NOV: 10, DIC: 11,
};
/** Argentina: UTC-3 todo el año. */
const AR_OFFSET_MS = -3 * 3600_000;

const LINE =
  /^\s*(\d{2})\/([A-Z]{3})\/(\d{4})\s+(\d{2})Hs\.\s+(-?[\d.]+)\s+(\d+)\s*\|\s*(\d+)\s+([\d.]+)/;

export function parseSmnPron5d(text: string, station = SMN_STATION): ForecastPoint[] {
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((l) => l.trim() === station);
  if (start < 0) return [];
  const points: ForecastPoint[] = [];
  let separators = 0;
  for (let i = start + 1; i < lines.length; i++) {
    const l = lines[i];
    if (/^=+\s*$/.test(l.trim())) {
      // Bloque: nombre, ===, encabezado, ===, datos, ===
      if (++separators >= 3) break;
      continue;
    }
    const m = LINE.exec(l);
    if (!m) continue;
    const [, dd, mon, yyyy, hh, , dir, kmh, mm] = m;
    const month = MONTHS[mon];
    if (month === undefined) continue;
    // La hora del archivo es hora local argentina.
    const t = Date.UTC(+yyyy, month, +dd, +hh) - AR_OFFSET_MS;
    points.push({ t, wind: +kmh * KMH_TO_KT, dir: +dir, precip: +mm });
  }
  return points;
}

function ymd(d: Date) {
  const ar = new Date(d.getTime() + AR_OFFSET_MS);
  return ar.toISOString().slice(0, 10).replaceAll("-", "");
}

/** Prueba el archivo de hoy y, si todavía no está publicado, el de ayer. */
export async function fetchSmn(
  station = SMN_STATION,
  name = "SMN · El Calafate Aero (pronóstico 5 días)",
  revalidate = 1800,
  now = new Date(),
): Promise<SourceSeries> {
  for (const back of [0, 1]) {
    const day = ymd(new Date(now.getTime() - back * 86400_000));
    const res = await fetch(`${BASE}${day}.txt`, { next: { revalidate } } as RequestInit);
    if (!res.ok) continue;
    const text = await res.text();
    const points = parseSmnPron5d(text, station);
    if (points.length) {
      return {
        id: "smn",
        name,
        issued: `${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6)}`,
        points,
      };
    }
  }
  throw new Error(`SMN: no se encontró el pronóstico de ${station}`);
}
