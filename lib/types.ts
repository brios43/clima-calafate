/** A normalized forecast point (every source is converted to this). */
export interface ForecastPoint {
  /** UTC instant in milliseconds. */
  t: number;
  /** Mean wind in knots. */
  wind: number;
  /** Direction the wind comes from, in degrees. */
  dir: number;
  /** Gust in knots (if the source has it). */
  gust?: number;
  /** Precipitation accumulated over the step, mm. */
  precip?: number;
  /** Total cloud cover, % (Windguru / Open-Meteo). */
  cloud?: number;
  /** Low cloud cover (up to ~2,000 m), % (Windguru LCDC / Open-Meteo). */
  lowCloud?: number;
  /** Mid cloud cover (~2,000-6,000 m), % (Windguru MCDC / Open-Meteo). */
  midCloud?: number;
}

export interface SourceSeries {
  /** Short id, e.g. "wg-gfs" or "smn". */
  id: string;
  /** Display name, e.g. "Windguru · GFS 13 km". */
  name: string;
  /** Model run / issue time, ISO. */
  issued?: string;
  points: ForecastPoint[];
}
