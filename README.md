# GlacierSky · Reporte meteorológico operativo

Web que arma automáticamente el reporte del tiempo de **El Calafate** para **hoy y los próximos 4 días**, dividido en **mañana (07–13 h)** y **tarde (13–20 h)**, con semáforo 🟢🟡🔴 y conclusión operativa. Combina el **Servicio Meteorológico Nacional (SMN)** y **Windguru** en partes iguales.

- **Producción:** https://clima-calafate.vercel.app
- **Datos en JSON:** https://clima-calafate.vercel.app/api/forecast
- **Cómo se calcula todo (fuentes, nubes, semáforo, conclusiones):** [docs/METODOLOGIA.md](docs/METODOLOGIA.md)

## Qué muestra la página

1. **Condiciones para operar:** la conclusión de la semana, agrupando los días que tienen la misma recomendación.
2. **Tarjeta por día:** mañana y tarde lado a lado, cada una con su color y con viento, ráfagas, probabilidad de lluvia, nubes bajas y nubes medias. Cada dato tiene su propio color.
3. **Texto para enviar:** el reporte en formato WhatsApp. Se puede editar antes de copiar (por ejemplo, para agregar "OPERACIONES AL STROBEL PREVISTAS") y tiene botones **Copiar** y **Enviar por WhatsApp**.
4. **Detalle por fuente:** una tabla con lo que dice cada modelo, para ver de dónde sale cada número.

## Cómo funciona, en corto

- **Sin IA y sin claves:** el texto sale de reglas fijas (`lib/summary.ts`). No hay API keys, base de datos ni costos.
- **Actualización:** la página y `/api/forecast` se regeneran como máximo cada **30 minutos** (ISR de Vercel). La primera visita después de ese plazo recibe la versión guardada y dispara la actualización en segundo plano.
- **Tolerante a fallas:** si una fuente no responde, el reporte sale con la otra y la página lo avisa.

## Estructura

```
app/
  page.tsx              página principal (server component, revalida cada 30 min)
  api/forecast/route.ts el mismo reporte en JSON
  layout.tsx            fuentes (DM Sans + Poppins) y metadatos
  globals.css           estética GlacierSky
  icon.png              ícono de la pestaña
components/
  ReportText.tsx        texto editable + copiar / WhatsApp (client component)
lib/
  windguru.ts           cliente de la API interna de Windguru (4 modelos)
  smn.ts                cliente y parser de los datos abiertos del SMN
  summary.ts            motor de reglas: combinación, semáforo, textos, conclusiones
  forecast.ts           orquesta las fuentes y arma el reporte
  types.ts              tipos comunes (punto de pronóstico normalizado)
  summary.test.ts       tests
public/glaciersky-icon.png
docs/METODOLOGIA.md     explicación detallada de los cálculos
```

## Cambiar los criterios

Todos los umbrales están en `THRESHOLDS`, en `lib/summary.ts`:

| Parámetro | Valor | Significado |
|---|---|---|
| `yellowKt` / `redKt` | 12 / 21 | viento: <12 kt 🟢 · 12-20 kt 🟡 · >20 kt 🔴 |
| `rainYellow` / `rainRed` | 0.1 / 0.6 | prob. de lluvia: ≤10% 🟢 · ≤60% 🟡 · >60% 🔴 |
| `rainMm` | 0.2 | mm en la franja para considerar que una fuente "da lluvia" |
| `lowCloudYellow` | 50 | % de nubes bajas desde el que la franja pasa a 🟡 |
| `midCloudYellow` | 75 | % de nubes medias desde el que la franja pasa a 🟡 |

Las franjas horarias están en `PERIODS` y las frases de conclusión en `dayConclusion()`, en el mismo archivo.

## Desarrollo

Requiere Node 20 o superior.

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # tests del parser, la combinación y el semáforo
npm run build
```

> TypeScript está fijado en la v5: Next 15 todavía no es compatible con TypeScript 7.

## Deploy

El proyecto de Vercel se llama `clima-calafate`. Para publicar a mano:

```bash
npx vercel --prod
```

Si se conecta este repo a Vercel (Project → Settings → Git), cada push a `main` se publica solo.

## Limitaciones conocidas

- **Windguru** se lee con su API interna (la misma que usa windguru.cz), que no es pública ni documentada. Puede cambiar sin aviso, y su uso automatizado podría ir contra sus términos.
- **SMN:** la API interna que publica cielo y probabilidad de lluvia "oficial" pide un token que se genera en su web, y esa web está protegida por Cloudflare. Por eso se usan los datos abiertos, que traen solo temperatura, viento y lluvia.
- La **probabilidad de lluvia** es estimada a partir de cuántas fuentes pronostican lluvia; no es un dato que publique ninguna fuente.
