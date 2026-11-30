import type { Metadata } from "next";
import { ForecastPage } from "@/components/ForecastPage";

export const revalidate = 1800;
export const metadata: Metadata = { title: "El Chaltén · Reporte meteorológico GlacierSky" };

export default function Page() {
  return <ForecastPage loc="chalten" />;
}
