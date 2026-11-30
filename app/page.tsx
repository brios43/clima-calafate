import { ForecastPage } from "@/components/ForecastPage";

export const revalidate = 1800; // re-consulta las APIs como máximo cada 30 min

export default function Page() {
  return <ForecastPage loc="calafate" />;
}
