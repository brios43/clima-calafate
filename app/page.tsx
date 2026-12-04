import { ForecastPage } from "@/components/ForecastPage";
import { currentBrand } from "@/lib/brands";

export const revalidate = 1800; // re-fetch the APIs at most every 30 min

/** Home = the brand's first location (El Calafate / Lago Argentino). */
export default function Page() {
  return <ForecastPage loc={currentBrand().locations[0]} />;
}
