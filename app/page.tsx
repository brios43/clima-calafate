import { ForecastPage } from "@/components/ForecastPage";
import { currentBrand } from "@/lib/brands";

export const revalidate = 1800; // re-consulta las APIs como máximo cada 30 min

/** Inicio = primera localidad de la marca (El Calafate / Lago Argentino). */
export default function Page() {
  return <ForecastPage loc={currentBrand().locations[0]} />;
}
