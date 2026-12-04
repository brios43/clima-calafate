import { getForecast } from "@/lib/forecast";
import { ReportText } from "@/components/ReportText";
import { knotRange } from "@/lib/summary";
import { LOCATIONS, type LocationKey } from "@/lib/locations";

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

export async function ForecastPage({ loc }: { loc: LocationKey }) {
  const r = await getForecast(loc);
  const hasSmn = r.sources.some((s) => s.id === "smn");
  const hasWindy = r.sources.some((s) => s.id.startsWith("windy-"));
  const hasWg = r.sources.some((s) => s.id.startsWith("wg-"));
  const hasOm = r.sources.some((s) => s.id.startsWith("om-"));
  const multi = [hasWg && "Windguru", hasWindy && "Windy", hasOm && "Open-Meteo"].filter(Boolean) as string[];
  const providers = [hasWg && "Windguru", hasSmn && "SMN", hasWindy && "Windy", hasOm && "Open-Meteo"].filter(Boolean);
  return (
    <>
      <header className="brandbar">
        <div className="brandbar-inner">
          <a className="brand" href="https://glaciersky.com.ar" target="_blank" rel="noreferrer">
            <img src="/glaciersky-icon.png" alt="" width={44} height={41} />
            <span className="wordmark">
              GLACIER<span>SKY</span>
            </span>
          </a>
          <span className="brand-tag">Reporte meteorológico operativo</span>
        </div>
      </header>

      <section className="hero">
        <div className="hero-inner">
          <nav className="tabs" aria-label="Localidad">
            {Object.values(LOCATIONS).map((l) => (
              <a key={l.slug} href={l.path} className={l.slug === loc ? "tab active" : "tab"} aria-current={l.slug === loc ? "page" : undefined}>
                {l.name}
              </a>
            ))}
          </nav>
          <p className="eyebrow">{r.place} · Hoy y los próximos {r.days.length - 1} días</p>
          <h1>Condiciones para operar</h1>
          <ul className="hero-concl">
            {r.conclusions.map((c) => (
              <li key={c.text}>
                <strong>{c.days}:</strong> {c.text}.
              </li>
            ))}
          </ul>
          <p className="meta">
            Actualizado {fmt(r.generatedAt)} · Se refresca cada 30 min · Fuentes: {r.sources.map((x) => x.name.split(" · ")[0]).filter((v, i, xs) => xs.indexOf(v) === i).join(" + ")}
          </p>
        </div>
      </section>

    <main>
      {r.errors.length > 0 && (
        <div className="warn">
          Algunas fuentes no respondieron: {r.errors.join(" · ")}. El resumen usa las fuentes disponibles.
        </div>
      )}

      <section className="grid">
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
                  {p.wind === undefined ? (
                    <p className="nodata">Sin datos</p>
                  ) : (
                    <dl>
                      <div className={`m lvl${p.windLevel}`}>
                        <dt>Viento{p.dir && p.dir !== "variable" ? ` · ${p.dir}` : ""}</dt>
                        <dd>{knotRange(p.wind)} <small>kt</small></dd>
                      </div>
                      <div className={`m lvl${p.gustLevel}`}>
                        <dt>Ráfagas</dt>
                        <dd>{p.gust === undefined ? "–" : knotRange(p.gust)} <small>kt</small></dd>
                      </div>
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

      <section>
        <h2>Texto para enviar</h2>
        <ReportText initial={r.text} />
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
                  <th key={s.id}>{s.name.replace("Windguru · ", "WG ").replace("Windy · ", "Windy ").replace("Open-Meteo · ", "OM ").replace(/ \(.*\)/, "")}</th>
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
          (viento = máximo de cada fuente en la franja; lluvia = probabilidad de que la fuente pronostique ≥0,2 mm).
          {loc === "chalten" &&
            " El Chaltén se pronostica en el aeroclub (orilla del lago Viedma, ~34 km al SE del pueblo): Windguru sólo tiene el pueblo y el SMN no publica Chaltén en datos abiertos."}
          {hasOm ? " Nubosidad sale sólo de Open-Meteo." : " Nubosidad sale sólo de Windguru."} Semáforo (gana el peor): viento &lt;12 kt 🟢, 12-20 kt 🟡, &gt;20 kt 🔴;
          probabilidad de lluvia hasta 10% 🟢, hasta 60% 🟡, más de 60% 🔴;
          nubes bajas ≥50% o medias ≥75% → 🟡 (las altas no cuentan); ráfagas pesan un nivel menos (12-20 kt no cambian el color, &gt;20 kt → como mucho 🟡).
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
