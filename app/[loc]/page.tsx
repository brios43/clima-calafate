import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ForecastPage } from "@/components/ForecastPage";
import { brandLocations, currentBrand } from "@/lib/brands";

export const revalidate = 1800;
export const dynamicParams = false;

/** El resto de las localidades de la marca: /chalten, /viedma… */
export function generateStaticParams() {
  return brandLocations().slice(1).map((l) => ({ loc: l.slug }));
}

const find = (slug: string) => brandLocations().slice(1).find((l) => l.slug === slug);

export async function generateMetadata({ params }: { params: Promise<{ loc: string }> }): Promise<Metadata> {
  const l = find((await params).loc);
  return { title: l ? `${l.name} · ${currentBrand().title}` : currentBrand().title };
}

export default async function Page({ params }: { params: Promise<{ loc: string }> }) {
  const l = find((await params).loc);
  if (!l) notFound();
  return <ForecastPage loc={l.key} />;
}
