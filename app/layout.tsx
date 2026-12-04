import type { Metadata } from "next";
import { DM_Sans, Poppins, Work_Sans } from "next/font/google";
import { currentBrand } from "@/lib/brands";
import "./globals.css";

const body = DM_Sans({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-body" });
const brandFont = Poppins({ subsets: ["latin"], weight: ["700", "800"], style: ["italic", "normal"], variable: "--font-brand" });
// Tipografía de solopatagonia.com
const work = Work_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-work" });

export function generateMetadata(): Metadata {
  const b = currentBrand();
  return { title: b.title, description: b.description, icons: { icon: b.favicon, apple: b.favicon } };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const b = currentBrand();
  return (
    <html lang="es" data-brand={b.id} className={`${body.variable} ${brandFont.variable} ${work.variable}`}>
      <body>{children}</body>
    </html>
  );
}
