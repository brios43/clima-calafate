import { getForecast } from "@/lib/forecast";
import { ReportText } from "@/components/ReportText";
import { RouteMap, type RouteMapGeometry } from "@/components/RouteMap";
import argentinoMap from "@/lib/maps/argentino.json";
import { knotRange } from "@/lib/summary";
import { LOCATIONS, type Location, type LocationKey } from "@/lib/locations";
import { brandLocations, currentBrand } from "@/lib/brands";

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("es-AR", {
    timeZone: "America/Argentina/Rio_Gallegos",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
const kt = (v?: number) => (v === undefined ? "–" : Math.round(v).toString());
const STATUS = ["Operable", "Precaución", "Desfavorable"];

const LIGHT = ["🟢", "🟡", "🔴"];
/** Route maps built by scripts/build-route-map.py, keyed by LOCATIONS[...].map. */
const MAPS: Record<string, RouteMapGeometry> = { argentino: argentinoMap };
const DIR_SHORT: Record<string, string> = {
  Norte: "N", Noreste: "NE", Este: "E", Sudeste: "SE", Sur: "S", Sudoeste: "SO", Oeste: "O", Noroeste: "NO", variable: "var.",
};

/** "Punta Bandera (salida) · Open-Meteo · UKMO (Reino Unido)" → "Punta Bandera · OM UKMO" */
const colName = (name: string) =>
  name
    .replace(/ \([^)]*\)/g, "")
    .replace("Windguru · ", "WG ")
    .replace("Windy · ", "Windy ")
    .replace("Open-Meteo · ", "OM ");

export async function ForecastPage({ loc }: { loc: LocationKey }) {
  const brand = currentBrand();
  const locs = brandLocations(brand);
  const r = await getForecast(loc);
  const L: Location = LOCATIONS[loc];
  const mapGeo = L.map ? MAPS[L.map] : undefined;
  // With zones, ids look like "z0:windy-ecmwf".
  const ids = r.sources.map((s) => s.id.replace(/^z\d+:/, ""));
  const hasSmn = ids.includes("smn");
  const hasWindy = ids.some((id) => id.startsWith("windy-"));
  const hasWg = ids.some((id) => id.startsWith("wg-"));
  const hasOm = ids.some((id) => id.startsWith("om-"));
  const multi = [hasWg && "Windguru", hasWindy && "Windy", hasOm && "Open-Meteo"].filter(Boolean) as string[];
  const providers = [hasWg && "Windguru", hasSmn && "SMN", hasWindy && "Windy", hasOm && "Open-Meteo"].filter(Boolean);
  return (
    <>
      <header className="brandbar">
        <div className="brandbar-inner">
          <a className="brand" href={brand.site} target="_blank" rel="noreferrer">
            <img src={brand.logo.src} alt={brand.wordmark ? "" : brand.name} width={brand.logo.width} height={brand.logo.height} />
            {brand.wordmark && (
              <span className="wordmark">
                GLACIER<span>SKY</span>
              </span>
            )}
          </a>
          <span className="brand-tag">Reporte meteorológico operativo</span>
        </div>
      </header>

      <section className="hero">
        <div className="hero-inner">
          <nav className="tabs" aria-label="Localidad">
            {locs.map((l) => (
              <a key={l.key} href={l.path} className={l.key === loc ? "tab active" : "tab"} aria-current={l.key === loc ? "page" : undefined}>
                {l.name}
              </a>
            ))}
          </nav>
          <p className="eyebrow">{r.place} · Hoy y los próximos {r.days.length - 1} días</p>
          <h1>{brand.heading}</h1>
          <ul className="hero-concl">
            {r.conclusions.map((c) => (
              <li key={c.text}>
                <strong>{c.days}:</strong> {c.text}.
              </li>
            ))}
          </ul>
          <p className="meta">
            Actualizado {fmt(r.generatedAt)} · Se refresca cada 30 min · Fuentes: {providers.join(" + ")}
          </p>
        </div>
      </section>

    <main>
      {r.errors.length > 0 && (
        <div className="warn">
          Algunas fuentes no respondieron: {r.errors.join(" · ")}. El resumen usa las fuentes disponibles.
        </div>
      )}

      <section className={r.zones ? "grid zoned" : "grid"}>
        {r.days.map((d) => (
          <article key={d.date} className="day">
            <h2>{d.title}</h2>
            <div className="periods">
              {d.periods.map((p) => (
                <div key={p.key} className={`period lvl${p.level}${d.best === p.key ? " best" : ""}`}>
                  <div className="period-head">
                    <span className="plabel">
                      {p.label} <span className="phours">{p.hours}</span>
                    </span>
                    <span className="badges">
                      <span className={`status s${p.level}`}>{STATUS[p.level]}</span>
                      {d.best === p.key && <span className="best-tag">★ Mejor franja</span>}
                    </span>
                  </div>
                  {p.zones && (
                    <ul className="zones">
                      <li className="zones-head">
                        <span className="zname">Tramo</span>
                        <span className="zdir">dir.</span>
                        <span className="zwind">viento / ráf. (kt)</span>
                      </li>
                      {p.zones.map((z) => (
                        <li key={z.label} className={`zone lvl${z.level}${z.label === p.worstZone && p.zones!.some((o) => o.level !== z.level || o.wind !== z.wind) ? " worst" : ""}`}>
                          <span className="zname">
                            {LIGHT[z.level]} {z.label}
                          </span>
                          <span className="zdir" title={z.dir ? `Viento del ${z.dir}` : undefined}>
                            {z.dir ? DIR_SHORT[z.dir] ?? z.dir : ""}
                          </span>
                          <span className="zwind">
                            {z.wind === undefined ? "s/d" : knotRange(z.wind)}
                            {z.gust !== undefined && <small> / {knotRange(z.gust)}</small>}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {p.wind === undefined ? (
                    <p className="nodata">Sin datos</p>
                  ) : r.windOnly && p.zones ? null : (
                    <dl>
                      <div className={`m lvl${p.windLevel}`}>
                        <dt>Viento{p.dir && p.dir !== "variable" ? ` · ${p.dir}` : ""}</dt>
                        <dd>{knotRange(p.wind)} <small>kt</small></dd>
                      </div>
                      <div className={`m lvl${p.gustLevel}`}>
                        <dt>Ráfagas</dt>
                        <dd>{p.gust === undefined ? "–" : knotRange(p.gust)} <small>kt</small></dd>
                      </div>
                      {!r.windOnly && (
                        <>
                          <div className={`m lvl${p.rainLevel}`}>
                            <dt>Prob. lluvia</dt>
                            <dd>{p.rainRange}</dd>
                          </div>
                          <div className={`m lvl${p.lowCloudLevel}`}>
                            <dt>Nubes bajas</dt>
                            <dd>{p.lowCloud === undefined ? "–" : `${Math.round(p.lowCloud)}%`}</dd>
                          </div>
                          <div className={`m lvl${p.midCloudLevel}`}>
                            <dt>Nubes medias</dt>
                            <dd>{p.midCloud === undefined ? "–" : `${Math.round(p.midCloud)}%`}</dd>
                          </div>
                        </>
                      )}
                    </dl>
                  )}
                  {p.sky && <p className="sky">{p.sky.charAt(0).toUpperCase() + p.sky.slice(1)}</p>}
                </div>
              ))}
            </div>
            <p className="concl">→ {d.conclusion.charAt(0).toUpperCase() + d.conclusion.slice(1)}</p>
          </article>
        ))}
      </section>

      {mapGeo && r.zones && (
        <section>
          <h2>Recorrido</h2>
          <RouteMap
            geo={mapGeo}
            days={r.days.map((d) => ({
              title: d.title,
              conclusion: d.conclusion,
              periods: d.periods.map((p) => ({ label: p.label, hours: p.hours, level: p.level, zones: p.zones ?? [] })),
            }))}
          />
        </section>
      )}

      <section>
        <h2>Texto para enviar</h2>
        <ReportText initial={r.text} hint={brand.editHint} />
      </section>

      <details>
        <summary>Detalle por fuente (viento máx / ráfaga máx en kt / lluvia mm)</summary>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Día</th>
                <th>Franja</th>
                {r.sources.map((s) => (
                  <th key={s.id}>{colName(s.name)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {r.days.flatMap((d) =>
                d.periods.map((p) => (
                  <tr key={d.date + p.key}>
                    <td>{d.title}</td>
                    <td>{p.label}</td>
                    {r.sources.map((s) => {
                      const x = p.perSource.find((y) => y.id === s.id);
                      return (
                        <td key={s.id}>
                          {x ? `${kt(x.wind)} / ${kt(x.gust)} / ${x.rain?.toFixed(1) ?? "–"}` : "–"}
                        </td>
                      );
                    })}
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>
        <p className="hint">
          Para {multi.join(" y ")} se toma la mediana de sus modelos
          {providers.length > 1 ? ` y se promedian las fuentes con el mismo peso (${providers.join(" / ")})` : ""}
          (viento = máximo de cada fuente en la franja{r.windOnly ? "" : "; lluvia = probabilidad de que la fuente pronostique ≥0,2 mm"}).
          {loc === "chalten" &&
            " El Chaltén se pronostica en el aeroclub (orilla del lago Viedma, ~34 km al SE del pueblo): Windguru sólo tiene el pueblo y el SMN no publica Chaltén en datos abiertos."}
          {r.zones &&
            ` Se calcula cada zona por separado (${r.zones.join(" y ")}) y la franja toma el color de la peor, porque el barco pasa por todas.`}
          {r.windOnly
            ? " Windguru y el SMN no tienen pronósticos sobre los lagos. Semáforo: sólo cuenta el viento: <12 kt 🟢, 12-20 kt 🟡, >20 kt 🔴; ráfagas pesan un nivel menos (12-20 kt no cambian el color, >20 kt → como mucho 🟡)."
            : <>
                {` Nubosidad sale de ${[hasWg && "Windguru", hasOm && "Open-Meteo"].filter(Boolean).join(" y ")}.`} Semáforo (gana el peor): viento &lt;12 kt 🟢, 12-20 kt 🟡, &gt;20 kt 🔴;
                probabilidad de lluvia hasta 10% 🟢, hasta 60% 🟡, más de 60% 🔴;
                nubes bajas ≥50% o medias ≥75% → 🟡 (las altas no cuentan); ráfagas pesan un nivel menos (12-20 kt no cambian el color, &gt;20 kt → como mucho 🟡).
              </>}
          Mañana = 07–13 h, tarde = 13–20 h.
        </p>
        <ul className="hint">
          {r.sources.map((s) => (
            <li key={s.id}>
              {s.name}
              {s.issued && ` — corrida ${s.issued.length > 10 ? fmt(s.issued) : s.issued}`}
            </li>
          ))}
        </ul>
      </details>
    </main>
    </>
  );
}
