import { LOCATIONS, type Location, type LocationKey } from "./locations.ts";

/**
 * Cada empresa es un proyecto de Vercel distinto que sale del mismo código.
 * La marca se elige con la variable de entorno BRAND (por defecto GlacierSky).
 */
export interface Brand {
  id: "glaciersky" | "solopatagonia";
  name: string;
  site: string;
  /** Primera localidad = página de inicio; las demás en /<slug>. */
  locations: LocationKey[];
  logo: { src: string; width: number; height: number };
  /** GlacierSky dibuja su wordmark en texto; Solo Patagonia usa el logo completo. */
  wordmark: boolean;
  favicon: string;
  title: string;
  description: string;
  heading: string;
  editHint: string;
}

export const BRANDS: Record<Brand["id"], Brand> = {
  glaciersky: {
    id: "glaciersky",
    name: "GlacierSky",
    site: "https://glaciersky.com.ar",
    locations: ["calafate", "chalten"],
    logo: { src: "/glaciersky-icon.png", width: 44, height: 41 },
    wordmark: true,
    favicon: "/glaciersky-favicon.png",
    title: "GlacierSky · Reporte meteorológico",
    description: "Pronóstico operativo de hoy y 5 días para El Calafate y El Chaltén",
    heading: "Condiciones para operar",
    editHint: "Podés editar el texto antes de copiarlo (p. ej. agregar “OPERACIONES AL STROBEL PREVISTAS”).",
  },
  solopatagonia: {
    id: "solopatagonia",
    name: "Solo Patagonia",
    site: "https://solopatagonia.com",
    locations: ["argentino", "viedma"],
    logo: { src: "/solopatagonia-logo.png", width: 160, height: 48 },
    wordmark: false,
    favicon: "/solopatagonia-favicon.png",
    title: "Solo Patagonia · Reporte meteorológico",
    description: "Pronóstico de navegación de hoy y 5 días para los lagos Argentino y Viedma",
    heading: "Condiciones para navegar",
    editHint: "Podés editar el texto antes de copiarlo (p. ej. agregar las salidas previstas).",
  },
};

export function currentBrand(): Brand {
  const id = process.env.BRAND as Brand["id"] | undefined;
  return (id && BRANDS[id]) || BRANDS.glaciersky;
}

/** Localidades de la marca con su ruta: la primera es "/", el resto "/<slug>". */
export function brandLocations(b: Brand = currentBrand()): (Location & { key: LocationKey; path: string })[] {
  return b.locations.map((key, i) => ({ ...LOCATIONS[key], key, path: i === 0 ? "/" : `/${LOCATIONS[key].slug}` }));
}
