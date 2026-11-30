/** Localidades disponibles. El SMN sólo publica en datos abiertos estaciones con código (pron5d). */
export const LOCATIONS = {
  calafate: {
    slug: "calafate",
    name: "El Calafate",
    path: "/",
    windguruSpot: 476668,
    smnStation: "EL_CALAFATE_AERO",
    smnName: "SMN · El Calafate Aero (pronóstico 5 días)",
  },
  chalten: {
    slug: "chalten",
    name: "El Chaltén",
    path: "/chalten",
    windguruSpot: 1309753,
    // El pronóstico por localidad del SMN (smn.gob.ar/pronostico/?loc=10821) no está en
    // los datos abiertos: la web está detrás de Cloudflare y su API pide token.
    smnStation: undefined,
    smnName: undefined,
  },
} as const;

export type LocationKey = keyof typeof LOCATIONS;
export type Location = (typeof LOCATIONS)[LocationKey];
