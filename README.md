# Operational weather reports · GlacierSky & Solo Patagonia

A small Next.js app that builds an automatic weather report for **today and the next 5 days**, split into **morning (07–13 h)** and **afternoon (13–20 h)**, with a 🟢🟡🔴 traffic light and an operational conclusion per day. The same codebase serves two companies from the same group, each deployed as its own Vercel project:

| | GlacierSky (flights) | Solo Patagonia (boats) |
|---|---|---|
| Site | https://clima-glaciersky.vercel.app | https://clima-solopatagonia.vercel.app |
| Tabs | El Calafate · El Chaltén | Lago Argentino · Lago Viedma |
| Traffic light | wind, gusts, rain, low/mid clouds | **wind and gusts only** |
| Vercel project | `clima-calafate` (`BRAND` unset) | `clima-solopatagonia` (`BRAND=solopatagonia`) |

The old URL `clima-calafate.vercel.app` still points to the GlacierSky site.

The user-facing text (page and WhatsApp report) is in Spanish, because that is what the teams use.

## Locations and sources

| Tab | Where | Sources (equal weight per provider) |
|---|---|---|
| El Calafate | Windguru town spot + El Calafate airport | Windguru (4 models), SMN open data, Windy and Open-Meteo at the airport |
| El Chaltén | Aeroclub El Chaltén, on Lago Viedma, ~34 km SE of town | Windy, Open-Meteo |
| Lago Argentino | The full route, five zones: **Punta Bandera** (departure port), **Boca del Diablo**, **Canal de la Olla**, **Canal Upsala**, **Canal Spegazzini** | Windy, Open-Meteo, per zone |
| Lago Viedma | One point on the lake | Windy, Open-Meteo |

Why not Windguru or SMN everywhere? Windguru only has spots in the El Calafate and El Chaltén towns, and the SMN open data only covers the El Calafate airport. Windy and Open-Meteo accept any coordinate.

- **Windguru** has 4 models: GFS, IFS-HRES/ECMWF, ICON and GDPS.
- **SMN** is the 5-day open-data forecast from the national weather service.
- **Windy** has 3 models: ECMWF, GFS and ICON.
- **Open-Meteo** has 4 models chosen to differ from Windy's: UKMO, GEM, Météo-France and JMA. It also provides low and mid clouds.

Full details on each source, the blending and the rules are in [docs/METHODOLOGY.md](docs/METHODOLOGY.md).

## What the page shows

1. **Headline conclusions:** the week's recommendations, grouping days that share the same one.
2. **One card per day:** morning and afternoon side by side, each with its colour. Each period shows:
   - wind, gusts, rain probability, low clouds and mid clouds;
   - for boats, only wind and gusts;
   - with several zones (the Lago Argentino route), one compact row per zone with its colour, wind and gusts. The period takes the colour of the **worst** zone, because the boat goes through all of them.
3. **"★ Mejor franja":** when both periods have the same colour but one is clearly calmer, that one is highlighted.
4. **Route map** (Lago Argentino): the lake outline with the boat route 1 → 5, each stretch coloured by its traffic light, and an arrow showing where the wind blows. Pick the day and period above the map. The map is static geometry in `lib/maps/argentino.json`, built by `python3 scripts/build-route-map.py argentino` from the OpenStreetMap lake outline. The route is computed through the water, so it never crosses land. Re-run the script if the points change.
5. **Text to send:** the WhatsApp-formatted report. It is editable, with **Copy** and **Send via WhatsApp** buttons.
6. **Per-source detail:** a table with each model's numbers, so you can see where every value comes from.

JSON for every tab is at `/api/forecast?loc=<calafate|chalten|argentino|viedma>`. Each site only answers for its own locations.

## How it works

- **No AI and no API keys.** Every sentence comes from fixed rules in `lib/summary.ts`. There is no database and no paid service.
- **Refresh:** pages and the API regenerate at most every **30 minutes** (Vercel ISR).
- **Fault tolerant:** if a source fails, the report uses the others and the page says which one failed.
- **One codebase, two brands:** the `BRAND` environment variable selects the logo, colours, font, tabs and wording. Brands are defined in `lib/brands.ts`; locations, points and options in `lib/locations.ts`.

## Project structure

```
app/
  page.tsx              home = the brand's first location
  [loc]/page.tsx        the brand's other locations (/chalten, /viedma)
  api/forecast/route.ts same report as JSON
  layout.tsx            fonts, metadata and favicon per brand
  globals.css           styles (GlacierSky by default, Solo Patagonia overrides via data-brand)
components/
  ForecastPage.tsx      the report page (server component)
  ReportText.tsx        editable text + copy / WhatsApp (client component)
  RouteMap.tsx          route map with per-stretch colours and wind arrows (client component)
lib/
  brands.ts             GlacierSky and Solo Patagonia: logo, tabs, wording
  locations.ts          locations: Windguru spot, SMN station, exact points, wind-only flag
  windguru.ts           Windguru internal API client
  smn.ts                SMN open-data client and parser
  windy.ts              Windy point-forecast client
  openmeteo.ts          Open-Meteo client
  summary.ts            rules engine: blending, zones, traffic light, texts, conclusions
  forecast.ts           fetches the sources for a location and builds the report
  types.ts              shared types (normalized forecast point)
  maps/argentino.json   route map geometry (generated)
scripts/
  build-route-map.py    builds lib/maps/<slug>.json from OpenStreetMap
  summary.test.ts       tests
public/                 logos and favicons for both brands
docs/METHODOLOGY.md     detailed explanation of every calculation
```

## Changing the rules

All thresholds live in `THRESHOLDS` in `lib/summary.ts`:

| Parameter | Value | Meaning |
|---|---|---|
| `yellowKt` / `redKt` | 12 / 21 | wind: <12 kt 🟢 · 12–20 kt 🟡 · >20 kt 🔴 |
| `rainYellow` / `rainRed` | 0.1 / 0.6 | rain probability: ≤10% 🟢 · ≤60% 🟡 · >60% 🔴 |
| `rainMm` | 0.2 | mm in a period for a source to count as "rain" |
| `lowCloudYellow` | 50 | % of low clouds that turns a period 🟡 |
| `midCloudYellow` | 75 | % of mid clouds that turns a period 🟡 |

Other places to change things:

- The time periods are in `PERIODS`, and the conclusion sentences are in `dayConclusion()`.
- The boat tabs set `windOnly: true` in `lib/locations.ts`, so rain and clouds don't count there.

## Adding a location or a brand

- **New location:**
  1. Add it to `LOCATIONS` in `lib/locations.ts`, with a Windguru spot and SMN station if any, and one or more exact `points`.
  2. List it in the brand's `locations` in `lib/brands.ts`. The first one is the home page; the rest get `/<slug>`.
- **New brand:**
  1. Add an entry to `BRANDS` and put its logo and favicon in `public/`.
  2. Optionally add a `html[data-brand="…"]` block in `globals.css`.
  3. Create a Vercel project from this repo with `BRAND=<id>`.

## Development

Requires Node 22 or later.

```bash
npm install
npm run dev                          # GlacierSky at http://localhost:3000
BRAND=solopatagonia npm run dev      # Solo Patagonia
npm test                             # parsers, blending, zones and traffic light
npm run build
```

TypeScript is pinned to v5, because Next 15 does not support TypeScript 7 yet.

## Deploy

Both Vercel projects are connected to this repo, so every push to `main` deploys both sites. To deploy by hand:

```bash
npx vercel --prod                                   # GlacierSky (linked project)
VERCEL_PROJECT_ID=<solopatagonia project id> VERCEL_ORG_ID=<team id> npx vercel --prod
```

## Known limitations

- **Windguru and Windy** are read through the internal APIs their own websites use. They are not public or documented, can change without notice, and automated use may go against their terms.
- **Open-Meteo** is free for non-commercial use only. Commercial use requires a paid API plan.
- **SMN:** the API behind smn.gob.ar needs a token generated on its Cloudflare-protected website. That is why only the open data (temperature, wind, rain) is used, and only for the El Calafate airport. The open data has no gusts or clouds.
- **Rain probability** is estimated from how many sources forecast rain. No source publishes it directly.
- No source forecasts waves or ice (for example icebergs in the Upsala channel) on the lakes.
