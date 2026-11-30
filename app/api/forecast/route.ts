import { getForecast, REVALIDATE_SECONDS } from "@/lib/forecast";
import { LOCATIONS, type LocationKey } from "@/lib/locations";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("loc") ?? "calafate";
  if (!(q in LOCATIONS)) return Response.json({ error: "loc inválida" }, { status: 400 });
  const data = await getForecast(q as LocationKey);
  return Response.json(data, {
    headers: { "Cache-Control": `s-maxage=${REVALIDATE_SECONDS}, stale-while-revalidate=600` },
  });
}
