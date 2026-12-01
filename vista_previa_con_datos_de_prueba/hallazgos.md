# Hallazgos analíticos y acción recomendada

Generado el 2026-11-30 15:46 con `scripts/generar_hallazgos.py` a partir de los datos de PostgreSQL.
**Escenario:** E1 · Base · **Filtros:** ninguno (todo el escenario) · **Periodo climático:** 2025-11-01 a 2026-10-31 · **Umbrales:** 18–26 °C y ≤ 4 mm/día.

Resumen: 7 de 20 destinos evaluados son «Recomendado» (tasa 35.0 %, indicador medio 53.3/100).

## Hallazgo 1. La temperatura es la condición que más destinos incumplen

- **Situación observada:** De 20 destinos evaluados, 7 superan la lluvia máxima (4 mm/día) y 8 quedan fuera del rango 18–26 °C. Solo 7 cumplen ambas.
- **Indicador o visualización que lo sustenta:** KPI «Principal restricción» y gráfico de dispersión temperatura × lluvia.
- **Valores numéricos:**

```json
{
  "evaluados": 20,
  "fallan_lluvia": 7,
  "fallan_temp": 8,
  "recomendados": 7
}
```

- **Escenario y filtros:** E1 · Base, sin filtros (salvo que el hallazgo indique otra variante).
- **Limitaciones:** promedio de un año de reanálisis ERA5 (malla ~25 km, puede no representar el punto exacto en zonas de montaña); umbrales definidos por el analista; análisis descriptivo, sin relación causal.
- ✍️ **Interpretación propia:** _(complete con 1–2 frases)_

## Hallazgo 2. Galápagos concentra la mayor proporción de destinos recomendados

- **Situación observada:** Galápagos: 2 de 2 recomendados (100 %, indicador medio 78.3). Amazonía: 0 de 4 (0 %, indicador medio 41.3).
- **Indicador o visualización que lo sustenta:** Gráfico «Composición por región» (roll-up destino → región).
- **Valores numéricos:**

```json
{
  "Galápagos": {
    "recomendados": 2,
    "evaluados": 2,
    "indicador_medio": 78.35
  },
  "Costa": {
    "recomendados": 4,
    "evaluados": 6,
    "indicador_medio": 65.04
  },
  "Andes": {
    "recomendados": 1,
    "evaluados": 8,
    "indicador_medio": 44.33
  },
  "Amazonía": {
    "recomendados": 0,
    "evaluados": 4,
    "indicador_medio": 41.3
  }
}
```

- **Escenario y filtros:** E1 · Base, sin filtros (salvo que el hallazgo indique otra variante).
- **Limitaciones:** promedio de un año de reanálisis ERA5 (malla ~25 km, puede no representar el punto exacto en zonas de montaña); umbrales definidos por el analista; análisis descriptivo, sin relación causal.
- ✍️ **Interpretación propia:** _(complete con 1–2 frases)_

## Hallazgo 3. 1 destino(s) «Aceptable» están a menos de 1 °C o 0,5 mm/día del umbral

- **Situación observada:** Una variación pequeña en los datos o en los umbrales los convertiría en «Recomendado»: Guayaquil (brecha 0.83 °C / 0.00 mm). Su clasificación es sensible al umbral.
- **Indicador o visualización que lo sustenta:** Simulador de decisiones y columna «Brecha» de la tabla de detalle.
- **Valores numéricos:**

```json
{
  "Guayaquil": {
    "brecha_temp_c": 0.826,
    "brecha_lluvia_mm": 0.0
  }
}
```

- **Escenario y filtros:** E1 · Base, sin filtros (salvo que el hallazgo indique otra variante).
- **Limitaciones:** promedio de un año de reanálisis ERA5 (malla ~25 km, puede no representar el punto exacto en zonas de montaña); umbrales definidos por el analista; análisis descriptivo, sin relación causal.
- ✍️ **Interpretación propia:** _(complete con 1–2 frases)_

## Hallazgo 4. 5 destino(s) recomendados tienen meses que superan la lluvia máxima

- **Situación observada:** El promedio anual oculta la estacionalidad: Vilcabamba supera 4 mm/día en 3 mes(es), pico 8.2 mm/día en 03/2026; Puerto Baquerizo Moreno supera 4 mm/día en 3 mes(es), pico 5.4 mm/día en 02/2026; Montañita supera 4 mm/día en 2 mes(es), pico 5.6 mm/día en 03/2026; Puerto Ayora supera 4 mm/día en 1 mes(es), pico 4.4 mm/día en 02/2026.
- **Indicador o visualización que lo sustenta:** Gráfico «Estacionalidad mensual» (drill-down año → mes) en el detalle del destino.
- **Valores numéricos:**

```json
{
  "Vilcabamba": {
    "meses_sobre_umbral": 3,
    "pico_mm_dia": 8.21
  },
  "Puerto Baquerizo Moreno": {
    "meses_sobre_umbral": 3,
    "pico_mm_dia": 5.38
  },
  "Montañita": {
    "meses_sobre_umbral": 2,
    "pico_mm_dia": 5.62
  },
  "Puerto Ayora": {
    "meses_sobre_umbral": 1,
    "pico_mm_dia": 4.44
  },
  "Manta": {
    "meses_sobre_umbral": 1,
    "pico_mm_dia": 4.14
  }
}
```

- **Escenario y filtros:** E1 · Base, sin filtros (salvo que el hallazgo indique otra variante).
- **Limitaciones:** promedio de un año de reanálisis ERA5 (malla ~25 km, puede no representar el punto exacto en zonas de montaña); umbrales definidos por el analista; análisis descriptivo, sin relación causal.
- ✍️ **Interpretación propia:** _(complete con 1–2 frases)_

## Hallazgo 5. E2 · Cambio que altera: 2 destino(s) con diferencias frente a la base

- **Situación observada:** Se modificó el clima de un destino en una copia del JSON: la decisión cambia. Las diferencias se detallan en la sección de comparación.
- **Indicador o visualización que lo sustenta:** Sección «Comparación de escenarios».
- **Valores numéricos:**

```json
{
  "destinos_con_diferencias": 2,
  "destinos": 20
}
```

- **Escenario y filtros:** E1 · Base, sin filtros (salvo que el hallazgo indique otra variante).
- **Limitaciones:** promedio de un año de reanálisis ERA5 (malla ~25 km, puede no representar el punto exacto en zonas de montaña); umbrales definidos por el analista; análisis descriptivo, sin relación causal.
- ✍️ **Interpretación propia:** _(complete con 1–2 frases)_

## Hallazgo 6. E3 · Duplicado que conserva: 0 destino(s) con diferencias frente a la base

- **Situación observada:** Se duplicó una ficha del portal en una copia del HTML: tras la limpieza, la decisión no cambia. Indicador, clasificación y prioridad son idénticos en los 20 destinos.
- **Indicador o visualización que lo sustenta:** Sección «Comparación de escenarios».
- **Valores numéricos:**

```json
{
  "destinos_con_diferencias": 0,
  "destinos": 20
}
```

- **Escenario y filtros:** E1 · Base, sin filtros (salvo que el hallazgo indique otra variante).
- **Limitaciones:** promedio de un año de reanálisis ERA5 (malla ~25 km, puede no representar el punto exacto en zonas de montaña); umbrales definidos por el analista; análisis descriptivo, sin relación causal.
- ✍️ **Interpretación propia:** _(complete con 1–2 frases)_

## Acción recomendada

- **Qué:** concentrar la promoción de la próxima temporada en los destinos «Recomendado» de mayor prioridad (Salinas, Puerto Ayora, Puerto Baquerizo Moreno) y, para los destinos recomendados con meses lluviosos, comunicar la ventana de visita en vez de promoverlos todo el año. Revisar con el simulador los destinos «Aceptable» cercanos al umbral antes de descartarlos.
- **Quién:** equipo de planificación y promoción turística (agencia u operador, o Dirección de Promoción).
- **Evidencia:** KPI Recomendados = 7, tasa 35.0 %, principal restricción (lluvia: 7 destinos, temperatura: 8); ranking por indicador; estacionalidad mensual; comparación de escenarios (la decisión cambia con E2 y se conserva con E3).
- **Precaución:** la relación entre clima y atractivo turístico es descriptiva; no se afirma que el clima cause la demanda.

## Limitaciones generales

- Un único año climático; un año atípico (p. ej. El Niño/La Niña) puede alterar la clasificación.
- Coordenadas obtenidas por geocodificación de nombres: posibles ambigüedades.
- Solo dos variables (temperatura y lluvia); no se consideran costo, accesibilidad, seguridad ni demanda.
- Los umbrales y pesos son supuestos explícitos y configurables (ver simulador).
