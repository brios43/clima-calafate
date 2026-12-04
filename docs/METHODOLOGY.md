# Methodology

How raw data from the sources becomes the report with traffic lights and conclusions.

- All the calculation lives in `lib/summary.ts`.
- The sources live in `lib/windguru.ts`, `lib/smn.ts`, `lib/windy.ts` and `lib/openmeteo.ts`.
- Locations and their points live in `lib/locations.ts`.

## 1. Sources

### Windguru (El Calafate town spot 476668)

Windguru is read through the internal API that windguru.cz uses on its own site. It needs no token, only a `Referer` header from windguru.cz.

1. `iapi.php?q=forecast_spot&id_spot=476668` returns the models available for the spot and their latest run.
2. `iapi.php?q=forecast&id_model=…&rundef=…&initstr=…&id_spot=476668` returns each model's forecast.

| id | Model | Resolution |
|---|---|---|
| 3 | GFS (US) | 13 km |
| 117 | IFS-HRES (ECMWF, Europe) | 9 km |
| 45 | ICON (Germany) | 13 km |
| 59 | GDPS (Canada) | 15 km |

Time steps are 1 hour up to about 120 h, then 3 hours.

| Field | Meaning | Unit | Used for |
|---|---|---|---|
| `WINDSPD` | mean wind | kt | ✅ traffic light |
| `WINDDIR` | direction the wind comes from | ° | ✅ text ("del Oeste") |
| `GUST` | gusts | kt | ✅ traffic light, with reduced weight |
| `APCP1` / `APCP` | rain over the last 1 h / 3 h | mm | ✅ rain |
| `LCDC` / `MCDC` | **low** / **mid** cloud cover | % | ✅ traffic light |
| `HCDC` | **high** cloud cover | % | ❌ does not affect operations |
| `TCDC` | **total** cloud cover | % | text only ("sólo nubes altas") |

Windguru only has spots in the El Calafate and El Chaltén towns. The El Chaltén spot is not used, because operations there are at the aeroclub, ~34 km away.

### SMN (El Calafate Aero station)

This is the SMN open-data product "Pronóstico 5 días":
`https://ssl.smn.gob.ar/dpd/descarga_opendata.php?file=pron5d/pronYYYYMMDD.txt`

It is a daily text file with ~200 stations, one row every 3 hours in local time.

- It has **only temperature, wind (direction and km/h) and rain (mm)**: no gusts and no clouds.
- Wind is converted to knots (km/h ÷ 1.852).
- If today's file is not published yet, yesterday's is used.

The SMN website's internal API (`ws1.smn.gob.ar`), which has per-town forecasts including El Chaltén, needs a JWT generated on its Cloudflare-protected site, so it is not used.

### Windy (any coordinate)

`https://node.windy.com/forecast/point/{ecmwf|gfs|icon}/v3.0/{lat}/{lon}` is the internal API windy.com uses. It needs no token.

- Models: ECMWF 9 km, GFS 22 km and ICON 13 km.
- Fields: wind and gusts (m/s, converted to knots), direction, and rain per 3-hour step.
- No cloud layers.

### Open-Meteo (any coordinate)

`https://api.open-meteo.com/v1/forecast` is a public API with no key. It is free for non-commercial use.

- Models are chosen to be independent from Windy's: **UKMO** (UK), **GEM** (Canada), **Météo-France** and **JMA** (Japan).
- Fields, hourly: wind, gusts, direction, rain, and total/low/mid cloud cover.
- Not every model has every field. For example, JMA has no gusts and Météo-France only reaches ~4–5 days. Missing values are skipped.

### Which sources each location uses

| Location | Point(s) | Sources |
|---|---|---|
| El Calafate | Windguru town spot; airport -50.2803, -72.0531 | Windguru, SMN, Windy, Open-Meteo |
| El Chaltén | Aeroclub -49.5336, -72.5256 | Windy, Open-Meteo |
| Lago Argentino | Punta Bandera -50.2943, -72.8099 · Boca del Diablo -50.2387, -72.8786 · Canal de la Olla -50.1381, -73.0869 · Canal Upsala -50.0067, -73.2674 · Canal Spegazzini -50.1594, -73.2411 | Windy, Open-Meteo (per zone) |
| Lago Viedma | -49.5152, -72.8992 | Windy, Open-Meteo |

## 2. Cloud cover: why only low and mid

Cloud cover is **how much of the sky a layer covers**: 0% is clear and 100% is a closed layer.

| Layer | Approx. height | Operational impact |
|---|---|---|
| Low | up to ~2,000 m | **high**: hides mountains and glaciers, lowers the ceiling |
| Mid | ~2,000–6,000 m | **medium**: a closed layer reduces visibility aloft |
| High | above ~6,000 m | **low**: thin cirrus |

The total is not the sum of the layers, because layers overlap when seen from below. A sky with 87% total cover can be entirely high cloud. That is why the traffic light ignores high and total cloud.

## 3. Blending the sources

For each day and each period (morning 07–13 h, afternoon 13–20 h):

1. **Per source (model):** take the points inside the period. Wind and gusts use the **maximum**; rain uses the **sum**.
2. **Equal weight per provider.** Within a provider (Windguru, Windy, Open-Meteo) the models are reduced to their **median**. Then the providers (plus SMN) are **averaged**.
   - Example: Windguru median 10 kt and Windy median 20 kt → **15 kt**.
3. **Rain probability:** a model "has rain" if it forecasts ≥ 0.2 mm in the period. Each provider contributes the fraction of its models with rain, and the providers are averaged.
4. **Clouds:** the average of every model and hour that has them. That means Windguru and Open-Meteo; SMN and Windy have no clouds.
5. **Direction:** a vector average of all points, weighted by speed. If directions are very spread out, the text says "viento variable".
6. If a source fails, the others are used.

## 4. Several zones (Lago Argentino)

A location can have several points. Lago Argentino uses the whole boat route: Punta Bandera, Boca del Diablo, Canal de la Olla, Canal Upsala and Canal Spegazzini. Each zone gets its own full calculation (section 3). Then, for each period:

- The period takes the values and colour of the **worst zone** (higher level; on a tie, more wind, then more gusts), because the boat goes through all of them.
- Every zone is still shown. The page has one row per zone with its colour, wind and gusts. The WhatsApp text names the worst stretch and gives one light per zone, for example: `Viento del Oeste de 12-15 kt, ráfagas de 26-30 kt (peor tramo: Punta Bandera). Punta Bandera 🟡 · Boca del Diablo 🟢 · Canal de la Olla 🟢 · Canal Upsala 🟢 · Canal Spegazzini 🟢.`

The zones are not averaged, because an average would hide that part of the trip is in worse conditions.

## 5. Traffic light

Each period takes **the worst** of these indicators:

| Indicator | 🟢 | 🟡 | 🔴 |
|---|---|---|---|
| Mean wind | < 12 kt | 12–20 kt | > 20 kt |
| Rain probability | ≤ 10% | up to 60% | > 60% |
| Low clouds | < 50% | ≥ 50% | — |
| Mid clouds | < 75% | ≥ 75% | — |
| Gusts | ≤ 20 kt | > 20 kt | — |

**Gusts weigh one level less** than wind, because they are occasional peaks. Between 12 and 20 kt they do not change the colour; above 20 kt they make it 🟡 at most.

**Boats (`windOnly`):** for Lago Argentino and Lago Viedma only wind and gusts count. Rain and clouds are neither scored nor shown.

The knot ranges in the text (7-11, 12-15, 16-20, 21-25…) match the cut-offs, so no range straddles two colours.

## 6. Conclusions

Each day's morning and afternoon colours are compared:

| Morning | Afternoon | Conclusion (Spanish text) |
|---|---|---|
| 🟢 | 🟢 | buenas condiciones durante toda la jornada |
| 🟢 | 🟡/🔴 | priorizar las operaciones durante la mañana |
| 🟡 | 🔴 | operar sólo durante la mañana y con precaución |
| worse due to rain | better | evaluar la evolución de las precipitaciones durante la mañana |
| worse due to clouds | better | evaluar la nubosidad durante la mañana |
| worse due to wind | 🟢 | priorizar las operaciones durante la tarde |
| 🔴 | 🟡 | operar sólo durante la tarde y con precaución |
| 🟡 | 🟡 | operar con precaución durante toda la jornada, unless one period is clearly better (below) |
| 🔴 | 🔴 | condiciones desfavorables, no se recomiendan operaciones |

**Both 🟡, but one is clearly better.** A period is clearly better if it is not worse on any factor (wind, gusts, rain, clouds) and wins on at least one of these:

- one level lower on a factor;
- at least 3 kt less wind;
- at least 4 kt fewer gusts.

The conclusion then becomes "operar con precaución, priorizando la mañana/tarde", and that period gets the "★ Mejor franja" badge.

Days with the same conclusion are grouped at the end, for example: "• Lunes y miércoles: priorizar las operaciones durante la mañana."

## 7. Texts

- **Rain probability range:** 0-10%, 10-40%, 40-70% or 70-100%. If any source forecasts ≥ 1 mm, "(hasta X mm)" is added.
- **Sky:**
  - "nubosidad baja abundante": low ≥ 50%;
  - "cubierto con nubes medias": mid ≥ 75%;
  - "parcialmente nublado": low or mid ≥ 25%;
  - "sólo nubes altas": total ≥ 50% with little low/mid cloud;
  - otherwise "despejado".
- **Gusts in the text** are mentioned when they exceed the wind by more than 2 kt and reach 12 kt or more.
