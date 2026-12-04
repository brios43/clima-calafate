/** Un punto de pronóstico normalizado (todas las fuentes se llevan a esto). */
export interface ForecastPoint {
  /** Instante UTC en milisegundos. */
  t: number;
  /** Viento medio en nudos. */
  wind: number;
  /** Dirección de donde viene el viento, en grados. */
  dir: number;
  /** Ráfaga en nudos (si la fuente la trae). */
  gust?: number;
  /** Precipitación acumulada en el paso, mm. */
  precip?: number;
  /** Nubosidad total, % (Windguru / Open-Meteo). */
  cloud?: number;
  /** Nubosidad baja (hasta ~2.000 m), % (Windguru LCDC / Open-Meteo). */
  lowCloud?: number;
  /** Nubosidad media (~2.000-6.000 m), % (Windguru MCDC / Open-Meteo). */
  midCloud?: number;
}

export interface SourceSeries {
  /** Identificador corto, p. ej. "wg-gfs" o "smn". */
  id: string;
  /** Nombre legible, p. ej. "Windguru · GFS 13 km". */
  name: string;
  /** Hora de corrida del modelo / emisión, ISO. */
  issued?: string;
  points: ForecastPoint[];
}
