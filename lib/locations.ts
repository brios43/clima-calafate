/** Localidades disponibles. El SMN sólo publica en datos abiertos estaciones con código (pron5d). */
export const LOCATIONS = {
  calafate: {
    slug: "calafate",
    name: "El Calafate",
    path: "/",
    windguruSpot: 476668,
    smnStation: "EL_CALAFATE_AERO",
    smnName: "SMN · El Calafate Aero (pronóstico 5 días)",
    point: undefined,
  },
  chalten: {
    slug: "chalten",
    name: "El Chaltén",
    path: "/chalten",
    // Windguru sólo tiene spot en el pueblo (1309753), no en el aeroclub: no se usa.
    windguruSpot: undefined,
    // El pronóstico por localidad del SMN (código 1830) no está en los datos abiertos:
    // la web está detrás de Cloudflare y su API pide un token que dura 1 h.
    smnStation: undefined,
    smnName: undefined,
    // Aeroclub El Chaltén S.C., a orillas del lago Viedma (~34 km al SE del pueblo, 270 m).
    // Windy + Open-Meteo aceptan cualquier coordenada; el pueblo, reparado, da mucho menos viento.
    point: { lat: -49.5336, lon: -72.5256, label: "El Chaltén (aeroclub)" },
  },
} as const;

export type LocationKey = keyof typeof LOCATIONS;
export type Location = (typeof LOCATIONS)[LocationKey];
