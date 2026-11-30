# Metodología

Cómo se pasa de los datos crudos de SMN y Windguru al reporte con semáforo y conclusiones. Todo el cálculo está en `lib/summary.ts`; las fuentes, en `lib/windguru.ts` y `lib/smn.ts`.

## 1. Fuentes

### Windguru (spot 476668, El Calafate)

API interna que usa windguru.cz en su propia web. No pide token, pero sí un encabezado `Referer` de windguru.cz.

1. `iapi.php?q=forecast_spot&id_spot=476668` devuelve qué modelos hay para el spot y su última corrida.
2. `iapi.php?q=forecast&id_model=…&rundef=…&initstr=…&id_spot=476668` devuelve el pronóstico de cada modelo.

Se usan los 4 modelos que ofrece el spot:

| id | Modelo | Resolución |
|---|---|---|
| 3 | GFS (EE. UU.) | 13 km |
| 117 | IFS-HRES (europeo, ECMWF) | 9 km |
| 45 | ICON (alemán) | 13 km |
| 59 | GDPS (canadiense) | 15 km |

Cada modelo trae listas con un valor por paso de tiempo. Los pasos son de 1 hora hasta ~120 h y de 3 horas después. Campos:

| Campo | Qué es | Unidad | Uso |
|---|---|---|---|
| `hours` | horas desde la corrida (`initstamp`) | h | eje de tiempo |
| `WINDSPD` | viento medio | kt | ✅ semáforo |
| `WINDDIR` | dirección de donde viene el viento | ° | ✅ texto ("del Oeste") |
| `GUST` | ráfagas | kt | ✅ semáforo, con peso reducido |
| `APCP1` | lluvia de la última hora | mm | ✅ en pasos horarios |
| `APCP` | lluvia de las últimas 3 horas | mm | ✅ en pasos de 3 h |
| `LCDC` | nubosidad **baja** | % | ✅ semáforo |
| `MCDC` | nubosidad **media** | % | ✅ semáforo |
| `HCDC` | nubosidad **alta** | % | ❌ no afecta la operación |
| `TCDC` | nubosidad **total** | % | solo para el texto ("sólo nubes altas") |
| `TMP`, `RH`, `SLP`… | temperatura, humedad, presión | | ❌ no se usan |

Ejemplo crudo (IFS-HRES, corrida del 30/11 a las 06 UTC):

```json
"hours": [0, 1, 2, 3],
"LCDC":  [0, 0, 0, 0],
"MCDC":  [30, 66, 45, 32],
"HCDC":  [40, 53, 52, 54],
"TCDC":  [58, 84, 74, 69]
```

### SMN (estación El Calafate Aero)

Datos abiertos del SMN, producto "Pronóstico 5 días":
`https://ssl.smn.gob.ar/dpd/descarga_opendata.php?file=pron5d/pronYYYYMMDD.txt` (por ejemplo `pron20261130.txt`).

Es un archivo de texto diario con ~200 estaciones. Para cada una trae una fila cada 3 horas, en hora local:

```
EL_CALAFATE_AERO
     FECHA *          TEMPERATURA      VIENTO      PRECIPITACION(mm)
                                    (DIR | KM/H)
 30/NOV/2026 15Hs.        13.6       270 |  28         0.0
```

Trae **solo temperatura, viento (dirección y km/h) y lluvia (mm)**. **No trae ráfagas ni nubosidad.** El viento se pasa a nudos (km/h ÷ 1,852). Si el archivo del día todavía no está publicado, se usa el del día anterior.

> La web del SMN también usa una API interna (`ws1.smn.gob.ar`) que publica el estado del cielo y la probabilidad de lluvia. Pide un token JWT que se genera en su web, y esa web está protegida por Cloudflare, así que no se usa.

## 2. Qué es la nubosidad y por qué solo bajas y medias

El porcentaje de nubosidad es **qué parte del cielo cubre esa capa de nubes**: 0% es cielo limpio y 100% es la capa cerrada. En aviación se suele expresar en octavos (100% = 8/8). No es una observación: es lo que calcula cada modelo para esa zona y esa hora.

| Capa | Altura aproximada | Impacto operativo |
|---|---|---|
| Bajas (`LCDC`) | hasta ~2.000 m | **alto**: tapan cerros y glaciares y bajan el techo |
| Medias (`MCDC`) | ~2.000 a 6.000 m | **medio**: con capa cerrada reducen la visibilidad en altura |
| Altas (`HCDC`) | más de ~6.000 m | **bajo**: cirros finos, casi no afectan la visibilidad |

**El total no es la suma** de las tres capas, porque las nubes se superponen vistas desde abajo. Ejemplo real: el martes 01/12 a las 19 h, IFS-HRES daba 87% de nubosidad total, pero toda de nubes altas (bajas y medias en 0%). Mirando el total el día parecería "nublado"; para operar, el cielo está limpio. Por eso el semáforo ignora las nubes altas y el total.

## 3. Cómo se combinan las fuentes

Para cada día y cada franja (mañana 07–13 h, tarde 13–20 h):

1. **Por fuente:** se toman los puntos de la franja y se calcula el **máximo** de viento y de ráfagas y la **suma** de lluvia.
2. **SMN y Windguru pesan 50% cada uno.** Los 4 modelos de Windguru se resumen primero en un solo valor (la **mediana** de los cuatro), que después se **promedia** con el SMN.
   - Viento: Windguru 10 kt y SMN 20 kt → **15 kt**.
   - Lluvia: una fuente "da lluvia" si pronostica 0,2 mm o más en la franja. Si Windguru da lluvia en 2 de sus 4 modelos (50%) y el SMN no (0%), la probabilidad es (50% + 0%) / 2 = **25%**.
3. **Ráfagas y nubes** salen solo de Windguru, porque el SMN no las publica. Las nubes son el promedio de todos los modelos y horas de la franja.
4. **Dirección:** promedio vectorial de todos los puntos, ponderado por la velocidad. Si las direcciones están muy dispersas, el texto dice "viento variable".
5. Si una de las dos fuentes falla, se usa la otra sola.

## 4. Semáforo

Cada franja toma **el peor** de estos indicadores:

| Indicador | 🟢 | 🟡 | 🔴 |
|---|---|---|---|
| Viento medio | < 12 kt | 12–20 kt | > 20 kt |
| Prob. de lluvia | ≤ 10% | hasta 60% | > 60% |
| Nubes bajas | < 50% | ≥ 50% | — |
| Nubes medias | < 75% | ≥ 75% | — |
| Ráfagas | ≤ 20 kt | > 20 kt | — |

**Las ráfagas pesan un nivel menos** que el viento, porque son picos esporádicos: entre 12 y 20 kt no cambian el color de la franja, y por encima de 20 kt la llevan como máximo a 🟡. En la tarjeta igual se muestran con su propio color (🟢 < 12, 🟡 12–20, 🔴 > 20), como información.

Los rangos de nudos del texto (7-11, 12-15, 16-20, 21-25…) coinciden con los cortes, así ningún rango queda partido entre dos colores.

## 5. Conclusiones

Se comparan los colores de la mañana y de la tarde de cada día:

| Mañana | Tarde | Conclusión |
|---|---|---|
| 🟢 | 🟢 | buenas condiciones durante toda la jornada |
| 🟢 | 🟡/🔴 | priorizar las operaciones durante la mañana |
| 🟡 | 🔴 | operar sólo durante la mañana y con precaución |
| peor por lluvia | mejor | evaluar la evolución de las precipitaciones durante la mañana |
| peor por nubes | mejor | evaluar la nubosidad durante la mañana |
| peor por viento | 🟢 | priorizar las operaciones durante la tarde |
| 🔴 | 🟡 | operar sólo durante la tarde y con precaución |
| 🟡 | 🟡 | operar con precaución durante toda la jornada |
| 🔴 | 🔴 | condiciones desfavorables, no se recomiendan operaciones |

Al final se agrupan los días que tienen la misma conclusión, por ejemplo "• Lunes y miércoles: priorizar las operaciones durante la mañana."

## 6. Textos

- **Rango de probabilidad de lluvia:** 0-10%, 10-40%, 40-70% o 70-100%. Si alguna fuente pronostica 1 mm o más, se agrega "(hasta X mm)".
- **Cielo:**
  - "Nubosidad baja abundante": nubes bajas de 50% o más.
  - "Cubierto con nubes medias": nubes medias de 75% o más.
  - "Parcialmente nublado": bajas o medias de 25% o más.
  - "Sólo nubes altas": total de 50% o más, con pocas bajas y medias.
  - "Despejado": todo lo demás.
- **Ráfagas en el texto:** se mencionan si superan al viento por más de 2 kt y llegan a 12 kt o más.
