/** Available locations. SMN open data (pron5d) only covers coded stations. */

export interface Point {
  /** Short zone name (shown when there is more than one). */
  label: string;
  lat: number;
  lon: number;
}

export interface Location {
  slug: string;
  /** Tab name. */
  name: string;
  /** Name used in the report. */
  place: string;
  windguruSpot?: number;
  smnStation?: string;
  smnName?: string;
  /** Exact points for Windy + Open-Meteo. With more than one, each period takes the worst one's colour. */
  points?: Point[];
  /** Boats: the traffic light only looks at wind and gusts. */
  windOnly?: boolean;
  /** Route map (lib/maps/<map>.json, built by scripts/build-route-map.py). */
  map?: string;
}

export const LOCATIONS = {
  calafate: {
    slug: "calafate",
    name: "El Calafate",
    place: "El Calafate",
    windguruSpot: 476668,
    smnStation: "EL_CALAFATE_AERO",
    smnName: "SMN · El Calafate Aero (pronóstico 5 días)",
    // Windy + Open-Meteo at the airport (same place as the SMN station).
    points: [{ label: "Aeropuerto", lat: -50.2803, lon: -72.0531 }],
  },
  chalten: {
    slug: "chalten",
    name: "El Chaltén",
    place: "El Chaltén (aeroclub)",
    // Windguru only has a town spot (1309753) and SMN open data has no El Chaltén.
    // Aeroclub El Chaltén S.C., on the shore of Lago Viedma (~34 km SE of town, 270 m).
    points: [{ label: "Aeroclub", lat: -49.5336, lon: -72.5256 }],
  },
  // Solo Patagonia (boats). Windguru and SMN have nothing on the lakes: Windy + Open-Meteo only.
  argentino: {
    slug: "argentino",
    name: "Lago Argentino",
    place: "Lago Argentino",
    windOnly: true,
    map: "argentino",
    points: [
      // The full route, in sailing order.
      { label: "Punta Bandera", lat: -50.2942624, lon: -72.8098706 },
      { label: "Boca del Diablo", lat: -50.2387488, lon: -72.8786163 },
      { label: "Canal de la Olla", lat: -50.1381055, lon: -73.0869388 },
      { label: "Canal Upsala", lat: -50.0066877, lon: -73.2673851 },
      { label: "Canal Spegazzini", lat: -50.1594126, lon: -73.2411205 },
    ],
  },
  viedma: {
    slug: "viedma",
    name: "Lago Viedma",
    place: "Lago Viedma",
    windOnly: true,
    points: [{ label: "Lago Viedma", lat: -49.5152065, lon: -72.899164 }],
  },
} satisfies Record<string, Location>;

export type LocationKey = keyof typeof LOCATIONS;
