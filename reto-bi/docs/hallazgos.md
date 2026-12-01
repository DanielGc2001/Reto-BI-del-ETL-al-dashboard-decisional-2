# Hallazgos analíticos y acción recomendada

Generado el 2026-12-01 12:49 con `scripts/generar_hallazgos.py` a partir de los datos de PostgreSQL.
**Escenario:** E1 · Base · **Filtros:** ninguno (todo el escenario) · **Periodo climático:** 2025-11-01 a 2026-10-31 · **Umbrales:** 18–26 °C y ≤ 4 mm/día.

Resumen: 5 de 19 destinos evaluados son «Recomendado» (tasa 26.3 %, indicador medio 40.5/100).

## Hallazgo 1. La temperatura es la condición que más destinos incumplen

- **Situación observada:** De 19 destinos evaluados, 9 superan la lluvia máxima (4 mm/día) y 10 quedan fuera del rango 18–26 °C. Solo 5 cumplen ambas.
- **Indicador o visualización que lo sustenta:** KPI «Principal restricción» y gráfico de dispersión temperatura × lluvia.
- **Valores numéricos:**

```json
{
  "evaluados": 19,
  "fallan_lluvia": 9,
  "fallan_temp": 10,
  "recomendados": 5
}
```

- **Escenario y filtros:** E1 · Base, sin filtros (salvo que el hallazgo indique otra variante).
- **Limitaciones:** promedio de un año de reanálisis ERA5 (malla ~25 km, puede no representar el punto exacto en zonas de montaña); umbrales definidos por el analista; análisis descriptivo, sin relación causal.
- ✍️ **Interpretación propia:** _(complete con 1–2 frases)_

## Hallazgo 2. Costa Del Pacifico concentra la mayor proporción de destinos recomendados

- **Situación observada:** Costa Del Pacifico: 3 de 4 recomendados (75 %, indicador medio 56.4). Andes: 0 de 8 (0 %, indicador medio 27.8).
- **Indicador o visualización que lo sustenta:** Gráfico «Composición por región» (roll-up destino → región).
- **Valores numéricos:**

```json
{
  "Costa Del Pacifico": {
    "recomendados": 3,
    "evaluados": 4,
    "indicador_medio": 56.44
  },
  "Galápagos": {
    "recomendados": 2,
    "evaluados": 3,
    "indicador_medio": 70.04
  },
  "Amazonía": {
    "recomendados": 0,
    "evaluados": 4,
    "indicador_medio": 27.8
  },
  "Andes": {
    "recomendados": 0,
    "evaluados": 8,
    "indicador_medio": 27.76
  }
}
```

- **Escenario y filtros:** E1 · Base, sin filtros (salvo que el hallazgo indique otra variante).
- **Limitaciones:** promedio de un año de reanálisis ERA5 (malla ~25 km, puede no representar el punto exacto en zonas de montaña); umbrales definidos por el analista; análisis descriptivo, sin relación causal.
- ✍️ **Interpretación propia:** _(complete con 1–2 frases)_

## Hallazgo 3. 1 destino(s) «Aceptable» están a menos de 1 °C o 0,5 mm/día del umbral

- **Situación observada:** Una variación pequeña en los datos o en los umbrales los convertiría en «Recomendado»: Isla Isabela (brecha 0.71 °C / 0.00 mm). Su clasificación es sensible al umbral.
- **Indicador o visualización que lo sustenta:** Simulador de decisiones y columna «Brecha» de la tabla de detalle.
- **Valores numéricos:**

```json
{
  "Isla Isabela": {
    "brecha_temp_c": 0.715,
    "brecha_lluvia_mm": 0.0
  }
}
```

- **Escenario y filtros:** E1 · Base, sin filtros (salvo que el hallazgo indique otra variante).
- **Limitaciones:** promedio de un año de reanálisis ERA5 (malla ~25 km, puede no representar el punto exacto en zonas de montaña); umbrales definidos por el analista; análisis descriptivo, sin relación causal.
- ✍️ **Interpretación propia:** _(complete con 1–2 frases)_

## Hallazgo 4. 5 destino(s) recomendados tienen meses que superan la lluvia máxima

- **Situación observada:** El promedio anual oculta la estacionalidad: Isla Santa Cruz supera 4 mm/día en 3 mes(es), pico 11.9 mm/día en 04/2026; Salinas supera 4 mm/día en 3 mes(es), pico 10.2 mm/día en 02/2026; Montañita supera 4 mm/día en 3 mes(es), pico 9.8 mm/día en 10/2026; Parque Nacional Machalilla supera 4 mm/día en 3 mes(es), pico 6.5 mm/día en 10/2026.
- **Indicador o visualización que lo sustenta:** Gráfico «Estacionalidad mensual» (drill-down año → mes) en el detalle del destino.
- **Valores numéricos:**

```json
{
  "Isla Santa Cruz": {
    "meses_sobre_umbral": 3,
    "pico_mm_dia": 11.89
  },
  "Salinas": {
    "meses_sobre_umbral": 3,
    "pico_mm_dia": 10.24
  },
  "Montañita": {
    "meses_sobre_umbral": 3,
    "pico_mm_dia": 9.77
  },
  "Parque Nacional Machalilla": {
    "meses_sobre_umbral": 3,
    "pico_mm_dia": 6.55
  },
  "Isla San Cristobal": {
    "meses_sobre_umbral": 1,
    "pico_mm_dia": 7.59
  }
}
```

- **Escenario y filtros:** E1 · Base, sin filtros (salvo que el hallazgo indique otra variante).
- **Limitaciones:** promedio de un año de reanálisis ERA5 (malla ~25 km, puede no representar el punto exacto en zonas de montaña); umbrales definidos por el analista; análisis descriptivo, sin relación causal.
- ✍️ **Interpretación propia:** _(complete con 1–2 frases)_

## Hallazgo 5. E2 · Cambio que altera: 5 destino(s) con diferencias frente a la base

- **Situación observada:** Se modificó el clima de un destino en una copia del JSON: la decisión cambia. Las diferencias se detallan en la sección de comparación.
- **Indicador o visualización que lo sustenta:** Sección «Comparación de escenarios».
- **Valores numéricos:**

```json
{
  "destinos_con_diferencias": 5,
  "destinos": 19
}
```

- **Escenario y filtros:** E1 · Base, sin filtros (salvo que el hallazgo indique otra variante).
- **Limitaciones:** promedio de un año de reanálisis ERA5 (malla ~25 km, puede no representar el punto exacto en zonas de montaña); umbrales definidos por el analista; análisis descriptivo, sin relación causal.
- ✍️ **Interpretación propia:** _(complete con 1–2 frases)_

## Hallazgo 6. E3 · Duplicado que conserva: 0 destino(s) con diferencias frente a la base

- **Situación observada:** Se duplicó una ficha del portal en una copia del HTML: tras la limpieza, la decisión no cambia. Indicador, clasificación y prioridad son idénticos en los 19 destinos.
- **Indicador o visualización que lo sustenta:** Sección «Comparación de escenarios».
- **Valores numéricos:**

```json
{
  "destinos_con_diferencias": 0,
  "destinos": 19
}
```

- **Escenario y filtros:** E1 · Base, sin filtros (salvo que el hallazgo indique otra variante).
- **Limitaciones:** promedio de un año de reanálisis ERA5 (malla ~25 km, puede no representar el punto exacto en zonas de montaña); umbrales definidos por el analista; análisis descriptivo, sin relación causal.
- ✍️ **Interpretación propia:** _(complete con 1–2 frases)_

## Acción recomendada

- **Qué:** concentrar la promoción de la próxima temporada en los destinos «Recomendado» de mayor prioridad (Isla Santa Cruz, Isla San Cristobal, Parque Nacional Machalilla) y, para los destinos recomendados con meses lluviosos, comunicar la ventana de visita en vez de promoverlos todo el año. Revisar con el simulador los destinos «Aceptable» cercanos al umbral antes de descartarlos.
- **Quién:** equipo de planificación y promoción turística (agencia u operador, o Dirección de Promoción).
- **Evidencia:** KPI Recomendados = 5, tasa 26.3 %, principal restricción (lluvia: 9 destinos, temperatura: 10); ranking por indicador; estacionalidad mensual; comparación de escenarios (la decisión cambia con E2 y se conserva con E3).
- **Precaución:** la relación entre clima y atractivo turístico es descriptiva; no se afirma que el clima cause la demanda.

## Limitaciones generales

- Un único año climático; un año atípico (p. ej. El Niño/La Niña) puede alterar la clasificación.
- Coordenadas obtenidas por geocodificación de nombres: posibles ambigüedades. Se corrigieron tres búsquedas en el ETL (`ALIAS_GEOCODING`): Salinas (se elegía la de Imbabura y no la de Santa Elena), Parque Nacional Cotopaxi (se elegía un pueblo de Esmeraldas) e Isla San Cristóbal (sin resultados con su nombre actual).
- Parque Nacional Cotopaxi: el punto disponible está cerca de la cumbre (5490 m; −6,8 °C de media), por lo que no representa las zonas bajas que suelen visitarse.
- El portal asocia algunas fichas con el texto de otro lugar (Cotacachi → Ibarra, Cotopaxi → Riobamba, Machalilla → Manta). El clima se calculó con el nombre de la ficha.
- El portal publica la misma página en `/amazoni/` y `/amazonia/`; el ETL elimina esos duplicados.
- Solo dos variables (temperatura y lluvia); no se consideran costo, accesibilidad, seguridad ni demanda.
- Los umbrales y pesos son supuestos explícitos y configurables (ver simulador).
