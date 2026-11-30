import { getForecast } from "@/lib/forecast";
import { ReportText } from "@/components/ReportText";
import { knotRange } from "@/lib/summary";

export const revalidate = 1800; // re-consulta las APIs como máximo cada 30 min

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("es-AR", {
    timeZone: "America/Argentina/Rio_Gallegos",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
const kt = (v?: number) => (v === undefined ? "–" : Math.round(v).toString());
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const STATUS = ["Operable", "Precaución", "Desfavorable"];

function Row({ label, value, level }: { label: string; value: string; level: number }) {
  return (
    <div className="row">
      <dt>{label}</dt>
      <dd className={`v${level}`}>{value}</dd>
    </div>
  );
}

export default async function Page() {
  const r = await getForecast();
  return (
    <>
      <header className="topbar">
        <div className="wrap topbar-inner">
          <a className="brand" href="https://glaciersky.com.ar" target="_blank" rel="noreferrer">
            <img src="/glaciersky-icon.png" alt="" width={36} height={34} />
            <span className="wordmark">
              GLACIER<span>SKY</span>
            </span>
          </a>
          <span className="updated">Actualizado {fmt(r.generatedAt)}</span>
        </div>
      </header>

    <main className="wrap">
      <div className="intro">
        <h1>Pronóstico operativo · El Calafate</h1>
        <p className="meta">Hoy y los próximos 4 días. Fuentes: SMN y Windguru (50% cada una). Se actualiza cada 30 minutos.</p>
      </div>

      {r.errors.length > 0 && (
        <div className="warn">
          Algunas fuentes no respondieron: {r.errors.join(" · ")}. El resumen usa las fuentes disponibles.
        </div>
      )}

      <section className="summary">
        <h2>Conclusión operativa</h2>
        <ul>
          {r.conclusions.map((c) => (
            <li key={c.text}>
              <strong>{c.days}:</strong> {c.text}.
            </li>
          ))}
        </ul>
      </section>

      <section className="days">
        {r.days.map((d) => (
          <article key={d.date} className="day">
            <div className="day-head">
              <h3>{d.title}</h3>
              <p>{cap(d.conclusion)}</p>
            </div>
            <div className="periods">
              {d.periods.map((p) => (
                <div key={p.key} className="period">
                  <div className="period-head">
                    <span className="plabel">
                      {cap(p.label.toLowerCase())} <small>{p.hours}</small>
                    </span>
                    <span className={`status s${p.level}`}>{STATUS[p.level]}</span>
                  </div>
                  {p.wind === undefined ? (
                    <p className="nodata">Sin datos</p>
                  ) : (
                    <dl>
                      <Row label={`Viento${p.dir && p.dir !== "variable" ? ` del ${p.dir}` : ""}`} level={p.windLevel} value={`${knotRange(p.wind)} kt`} />
                      <Row label="Ráfagas" level={p.gustLevel} value={p.gust === undefined ? "–" : `${knotRange(p.gust)} kt`} />
                      <Row label="Prob. de lluvia" level={p.rainLevel} value={p.rainRange} />
                      <Row label="Nubes bajas" level={p.lowCloudLevel} value={p.lowCloud === undefined ? "–" : `${Math.round(p.lowCloud)}%`} />
                      <Row label="Nubes medias" level={p.midCloudLevel} value={p.midCloud === undefined ? "–" : `${Math.round(p.midCloud)}%`} />
                    </dl>
                  )}
                  {p.sky && <p className="sky">{cap(p.sky)}</p>}
                </div>
              ))}
            </div>
          </article>
        ))}
      </section>

      <section>
        <h2>Texto para WhatsApp</h2>
        <ReportText initial={r.text} />
      </section>

      <details>
        <summary>Detalle por fuente</summary>
        <p className="hint">Viento máx. / ráfaga máx. en kt / lluvia en mm, por franja.</p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Día</th>
                <th>Franja</th>
                {r.sources.map((s) => (
                  <th key={s.id}>{s.name.replace("Windguru · ", "WG ").replace(/ \(.*\)/, "")}</th>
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
          SMN y Windguru pesan 50% cada uno: para Windguru se toma la mediana de sus 4 modelos y se promedia con el SMN
          (viento = máximo de cada fuente en la franja; lluvia = probabilidad de que la fuente pronostique ≥0,2 mm).
          Ráfagas y nubosidad salen sólo de Windguru. Estado (gana el peor): viento menor a 12 kt operable, 12-20 kt precaución, más de 20 kt desfavorable;
          probabilidad de lluvia hasta 10% operable, hasta 60% precaución, más de 60% desfavorable;
          nubes bajas desde 50% o medias desde 75% pasan a precaución (las altas no cuentan); las ráfagas pesan un nivel menos.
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
