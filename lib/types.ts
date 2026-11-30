/** Un punto de pronóstico normalizado (todas las fuentes se llevan a esto). */
export interface ForecastPoint {
  /** Instante UTC en milisegundos. */
  t: number;
  /** Viento medio en nudos. */
  wind: number;
  /** Dirección de donde viene el viento, en grados. */
  dir: number;
  /** Ráfaga en nudos (solo Windguru). */
  gust?: number;
  /** Precipitación acumulada en el paso, mm. */
  precip?: number;
  /** Nubosidad total, % (solo Windguru). */
  cloud?: number;
  /** Nubosidad baja (hasta ~2.000 m), % (solo Windguru, campo LCDC). */
  lowCloud?: number;
  /** Nubosidad media (~2.000-6.000 m), % (solo Windguru, campo MCDC). */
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
