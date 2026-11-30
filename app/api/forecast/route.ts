import { getForecast, REVALIDATE_SECONDS } from "@/lib/forecast";

export const revalidate = 1800;

export async function GET() {
  const data = await getForecast();
  return Response.json(data, {
    headers: { "Cache-Control": `s-maxage=${REVALIDATE_SECONDS}, stale-while-revalidate=600` },
  });
}
