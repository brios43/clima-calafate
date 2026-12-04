/** Localidades disponibles. El SMN sólo publica en datos abiertos estaciones con código (pron5d). */

export interface Point {
  /** Nombre corto de la zona (se muestra cuando hay más de una). */
  label: string;
  lat: number;
  lon: number;
}

export interface Location {
  slug: string;
  /** Nombre de la solapa. */
  name: string;
  /** Nombre en el reporte. */
  place: string;
  windguruSpot?: number;
  smnStation?: string;
  smnName?: string;
  /** Puntos exactos para Windy + Open-Meteo. Con más de uno, cada franja toma el color del peor. */
  points?: Point[];
  /** Barcos: el semáforo mira sólo viento y ráfagas. */
  windOnly?: boolean;
}

export const LOCATIONS = {
  calafate: {
    slug: "calafate",
    name: "El Calafate",
    place: "El Calafate",
    windguruSpot: 476668,
    smnStation: "EL_CALAFATE_AERO",
    smnName: "SMN · El Calafate Aero (pronóstico 5 días)",
    // Windy + Open-Meteo en el aeropuerto (mismo lugar que la estación del SMN).
    points: [{ label: "Aeropuerto", lat: -50.2803, lon: -72.0531 }],
  },
  chalten: {
    slug: "chalten",
    name: "El Chaltén",
    place: "El Chaltén (aeroclub)",
    // Windguru sólo tiene spot en el pueblo (1309753) y el SMN no publica Chaltén en datos abiertos.
    // Aeroclub El Chaltén S.C., a orillas del lago Viedma (~34 km al SE del pueblo, 270 m).
    points: [{ label: "Aeroclub", lat: -49.5336, lon: -72.5256 }],
  },
  // Solo Patagonia (barcos). Windguru y SMN no tienen nada sobre los lagos: sólo Windy + Open-Meteo.
  argentino: {
    slug: "argentino",
    name: "Lago Argentino",
    place: "Lago Argentino",
    windOnly: true,
    points: [
      { label: "Punta Bandera", lat: -50.2942624, lon: -72.8098706 },
      { label: "Lago Argentino", lat: -50.2412002, lon: -72.8454468 },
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
