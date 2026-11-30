import type { Metadata } from "next";
import { DM_Sans, Poppins } from "next/font/google";
import "./globals.css";

const body = DM_Sans({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-body" });
const brand = Poppins({ subsets: ["latin"], weight: ["700", "800"], style: ["italic", "normal"], variable: "--font-brand" });

export const metadata: Metadata = {
  title: "GlacierSky · Reporte meteorológico",
  description: "Pronóstico operativo de 5 días para El Calafate, combinando SMN y Windguru",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${body.variable} ${brand.variable}`}>
      <body>{children}</body>
    </html>
  );
}
