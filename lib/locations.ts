/** Localidades disponibles. El SMN sólo publica en datos abiertos estaciones con código (pron5d). */
export const LOCATIONS = {
  calafate: {
    slug: "calafate",
    name: "El Calafate",
    path: "/",
    windguruSpot: 476668,
    smnStation: "EL_CALAFATE_AERO",
    smnName: "SMN · El Calafate Aero (pronóstico 5 días)",
    windy: undefined,
  },
  chalten: {
    slug: "chalten",
    name: "El Chaltén",
    path: "/chalten",
    windguruSpot: 1309753,
    // El pronóstico por localidad del SMN (código 1830) no está en los datos abiertos:
    // la web está detrás de Cloudflare y su API pide un token que dura 1 h.
    smnStation: undefined,
    smnName: undefined,
    // Mismo punto que el spot de Windguru: centro del pueblo (393 m).
    windy: { lat: -49.335, lon: -72.88 },
  },
} as const;

export type LocationKey = keyof typeof LOCATIONS;
export type Location = (typeof LOCATIONS)[LocationKey];
