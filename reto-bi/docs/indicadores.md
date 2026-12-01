# Diccionario de KPI

Todos los KPI se calculan en PostgreSQL sobre la vista `v_resultados` (granularidad: **un destino en un escenario**) con los filtros activos del dashboard. Validación independiente: `database/validaciones.sql` (consulta `kpi_independiente`) y [`validaciones.md`](validaciones.md).

**Filtros aplicables a todos los KPI:** escenario (slice), región, clasificación y búsqueda por nombre (dice).

| # | Nombre | Significado | Fórmula | Unidad | Referencia de comparación | Dirección esperada | Interpretación | Responsable | Acción que orienta |
|---|---|---|---|---|---|---|---|---|---|
| 1 | **Destinos evaluados** | Destinos con datos climáticos completos que entran al ranking | `COUNT(*) WHERE prioridad IS NOT NULL` (se muestra «de N» = total filtrado) | destinos | Total de destinos del portal | ↑ (idealmente = total) | Si es menor al total, hay destinos sin coordenadas o sin clima: la decisión es parcial. | Analista de datos (ETL) | Revisar la geocodificación o la descarga de los destinos «Sin datos». |
| 2 | **Recomendados** | Destinos que cumplen **ambas** condiciones de la regla | `COUNT(*) WHERE clasificacion = 'Recomendado'` | destinos | Escenario base | ↑ | Tamaño de la lista priorizada para promoción. | Jefe/a de planificación turística | Definir cuántos destinos incluir en la campaña. |
| 3 | **Tasa de recomendación** | Proporción de destinos evaluados que cumplen la regla | `100 × Recomendados ÷ Evaluados` | % | ≥ 50 % se muestra en verde; < 50 % en ámbar | ↑ | Una tasa muy baja indica umbrales exigentes o un portafolio climáticamente difícil; muy alta, que la regla no discrimina. | Planificación turística | Ajustar umbrales (simulador) o diversificar el portafolio. |
| 4 | **Indicador medio** | Calidad climática promedio de los destinos filtrados | `AVG(indicador)`, con `indicador = 100 × (peso_T·puntaje_T + peso_Ll·puntaje_Ll)`; `puntaje_T = max(0, 1 − |T − centro| / (T_máx − T_mín))`, `puntaje_Ll = max(0, 1 − P / (2·Ll_máx))` | puntos (0–100) | Escenario base | ↑ | 50 ≈ en el límite de los umbrales; 100 = clima ideal según la regla. | Analista de datos | Comparar regiones o escenarios por calidad climática global. |
| 5 | **Variación vs. base** | Cambio del escenario activo frente al escenario base con los mismos filtros | `Recomendados(escenario) − Recomendados(base)`; detalle: `Indicador medio(escenario) − Indicador medio(base)` | destinos / puntos | Escenario base (E1) | Depende del escenario: E2 ≠ 0 (cambia), E3 = 0 (se conserva) | Mide el efecto de un cambio en los datos de entrada sobre la decisión. Los escenarios se **comparan, nunca se suman**. | Analista de datos | Verificar la robustez de la decisión antes de comunicarla. |
| 6 | **Principal restricción** | Condición de la regla que más destinos incumplen | `fallan_lluvia = COUNT(*) WHERE prioridad IS NOT NULL AND precipitacion > lluvia_max`; `fallan_temp = COUNT(*) WHERE prioridad IS NOT NULL AND temperatura NOT BETWEEN temp_min AND temp_max`; se muestra la mayor | destinos | — | ↓ | Indica qué variable limita más la selección. | Planificación turística | Si es la lluvia: comunicar temporadas secas; si es la temperatura: revisar el rango de confort del público objetivo. |

## Indicadores de apoyo (tabla de detalle y comparación)

| Nombre | Fórmula | Unidad | Uso |
|---|---|---|---|
| Prioridad | `ROW_NUMBER() OVER (ORDER BY indicador DESC, destino_id)` dentro del escenario (calculada por el ETL) | posición | Orden de priorización (1 = mejor) |
| Brecha térmica | `GREATEST(temp_min − T, T − temp_max, 0)` | °C | Cuánto le falta a un destino para entrar al rango |
| Brecha de lluvia | `GREATEST(P − lluvia_max, 0)` | mm/día | Exceso de lluvia sobre el máximo |
| Δ indicador vs. base | `indicador(escenario) − indicador(base)` | puntos | Efecto del escenario en cada destino |
| Temperatura / lluvia mensual | `Σ temp_suma ÷ Σ n_dias_temp`, `Σ precip_total_mm ÷ Σ n_dias_lluvia` | °C, mm/día | Estacionalidad; el roll-up a año reproduce el valor anual del ETL |
