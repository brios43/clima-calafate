import { getForecast, REVALIDATE_SECONDS } from "@/lib/forecast";
import { currentBrand } from "@/lib/brands";
import type { LocationKey } from "@/lib/locations";

export async function GET(req: Request) {
  const { locations } = currentBrand();
  const q = new URL(req.url).searchParams.get("loc") ?? locations[0];
  if (!locations.includes(q as LocationKey)) return Response.json({ error: "loc inválida" }, { status: 400 });
  const data = await getForecast(q as LocationKey);
  return Response.json(data, {
    headers: { "Cache-Control": `s-maxage=${REVALIDATE_SECONDS}, stale-while-revalidate=600` },
  });
}
