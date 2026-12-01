# Validación de resultados

Generado automáticamente por `scripts/validar.py` el 2026-12-01 12:49. Resultado: **40 de 40 verificaciones correctas**.

Cada fila compara lo que entrega la API del dashboard (lo que ve el usuario) con una consulta SQL **independiente** de `database/validaciones.sql`, escrita directamente sobre las tablas y sin usar las vistas ni el código del backend. Tolerancia numérica: 1e-6 (1e-4 para porcentajes redondeados).

| ID | Condición evaluada | Resultado esperado (SQL) | Resultado observado (dashboard/API) | Estado | Evidencia |
|---|---|---|---|---|---|
| V1.1 | KPI 1 · Destinos evaluados (escenario=base) | 19 | 19 | ✅ Correcto | `kpi_independiente` vs `GET /api/dashboard` |
| V1.2 | KPI 2 · Recomendados (escenario=base) | 5 | 5 | ✅ Correcto | `kpi_independiente` vs `GET /api/dashboard` |
| V1.3 | KPI 3 · Tasa de recomendación (%) (escenario=base) | 26.3158 | 26.3158 | ✅ Correcto | `kpi_independiente` vs `GET /api/dashboard` |
| V1.4 | KPI 4 · Indicador medio (escenario=base) | 40.4836 | 40.4836 | ✅ Correcto | `kpi_independiente` vs `GET /api/dashboard` |
| V1.5 | KPI 6 · Destinos que superan la lluvia máxima (escenario=base) | 9 | 9 | ✅ Correcto | `kpi_independiente` vs `GET /api/dashboard` |
| V1.6 | KPI 6 · Destinos fuera del rango térmico (escenario=base) | 10 | 10 | ✅ Correcto | `kpi_independiente` vs `GET /api/dashboard` |
| V2.1 | KPI 1 · Destinos evaluados (escenario=escenario_1, región=Amazonía) | 4 | 4 | ✅ Correcto | `kpi_independiente` vs `GET /api/dashboard` |
| V2.2 | KPI 2 · Recomendados (escenario=escenario_1, región=Amazonía) | 0 | 0 | ✅ Correcto | `kpi_independiente` vs `GET /api/dashboard` |
| V2.3 | KPI 3 · Tasa de recomendación (%) (escenario=escenario_1, región=Amazonía) | 0.0000 | 0.0000 | ✅ Correcto | `kpi_independiente` vs `GET /api/dashboard` |
| V2.4 | KPI 4 · Indicador medio (escenario=escenario_1, región=Amazonía) | 27.8022 | 27.8022 | ✅ Correcto | `kpi_independiente` vs `GET /api/dashboard` |
| V2.5 | KPI 6 · Destinos que superan la lluvia máxima (escenario=escenario_1, región=Amazonía) | 4 | 4 | ✅ Correcto | `kpi_independiente` vs `GET /api/dashboard` |
| V2.6 | KPI 6 · Destinos fuera del rango térmico (escenario=escenario_1, región=Amazonía) | 1 | 1 | ✅ Correcto | `kpi_independiente` vs `GET /api/dashboard` |
| V3.1 | KPI 1 · Destinos evaluados (escenario=base, región=Andes, clase=Aceptable) | 5 | 5 | ✅ Correcto | `kpi_independiente` vs `GET /api/dashboard` |
| V3.2 | KPI 2 · Recomendados (escenario=base, región=Andes, clase=Aceptable) | 0 | 0 | ✅ Correcto | `kpi_independiente` vs `GET /api/dashboard` |
| V3.3 | KPI 3 · Tasa de recomendación (%) (escenario=base, región=Andes, clase=Aceptable) | 0.0000 | 0.0000 | ✅ Correcto | `kpi_independiente` vs `GET /api/dashboard` |
| V3.4 | KPI 4 · Indicador medio (escenario=base, región=Andes, clase=Aceptable) | 35.1301 | 35.1301 | ✅ Correcto | `kpi_independiente` vs `GET /api/dashboard` |
| V3.5 | KPI 6 · Destinos que superan la lluvia máxima (escenario=base, región=Andes, clase=Aceptable) | 1 | 1 | ✅ Correcto | `kpi_independiente` vs `GET /api/dashboard` |
| V3.6 | KPI 6 · Destinos fuera del rango térmico (escenario=base, región=Andes, clase=Aceptable) | 4 | 4 | ✅ Correcto | `kpi_independiente` vs `GET /api/dashboard` |
| V4.escenario_1 | KPI 5 · Variación de recomendados vs. base (escenario_1) | 1 | 1 | ✅ Correcto | `variacion_vs_base` vs `GET /api/dashboard` |
| V4.escenario_2 | KPI 5 · Variación de recomendados vs. base (escenario_2) | 0 | 0 | ✅ Correcto | `variacion_vs_base` vs `GET /api/dashboard` |
| V5.1 | Los tres escenarios tienen el mismo número de filas y destinos distintos | filas = destinos, iguales en todos | {"base": [19, 19], "escenario_1": [19, 19], "escenario_2": [19, 19]} | ✅ Correcto | `integridad_escenarios` |
| V5.2 | E2 (cambio que altera): destinos afectados en el dashboard = diferencias en SQL (≥ 1) | isla-isabela, isla-san-cristobal, montanita, parque-nacional-machalilla, salinas | isla-isabela, isla-san-cristobal, montanita, parque-nacional-machalilla, salinas | ✅ Correcto | `diferencias_base_variante('escenario_1')` vs `GET /api/comparacion` |
| V5.3 | E2: al menos un destino entra o sale de «Recomendado» (la decisión cambia) | ≥ 1 | Isla Isabela | ✅ Correcto | `GET /api/comparacion` columna «cambio» |
| V5.4 | E3 (duplicado que conserva): 0 diferencias en SQL y en el dashboard | 0 / 0 | 0 / 0 | ✅ Correcto | `diferencias_base_variante('escenario_2')` (= consulta `diferencias_escenario_2` del ETL) |
| V6.base | Simulador con los umbrales ORIGINALES reproduce lo almacenado por el ETL (base) | 0 diferencias | 0 diferencias | ✅ Correcto | `POST /api/simulacion` |
| V6.escenario_1 | Simulador con los umbrales ORIGINALES reproduce lo almacenado por el ETL (escenario_1) | 0 diferencias | 0 diferencias | ✅ Correcto | `POST /api/simulacion` |
| V6.escenario_2 | Simulador con los umbrales ORIGINALES reproduce lo almacenado por el ETL (escenario_2) | 0 diferencias | 0 diferencias | ✅ Correcto | `POST /api/simulacion` |
| V7.1 | Simulador vs SQL equivalente (base: 16.0–27.0 °C, ≤ 3.0 mm/día, peso T 0.5) | 4 recomendados; 0 discrepancias | 4 recomendados; 0 discrepancias | ✅ Correcto | `simulacion_independiente` vs `POST /api/simulacion` |
| V7.2 | Simulador vs SQL equivalente (base: 20.0–24.0 °C, ≤ 6.0 mm/día, peso T 0.7) | 1 recomendados; 0 discrepancias | 1 recomendados; 0 discrepancias | ✅ Correcto | `simulacion_independiente` vs `POST /api/simulacion` |
| V7.3 | Simulador vs SQL equivalente (escenario_1: 15.0–25.0 °C, ≤ 2.5 mm/día, peso T 0.3) | 1 recomendados; 0 discrepancias | 1 recomendados; 0 discrepancias | ✅ Correcto | `simulacion_independiente` vs `POST /api/simulacion` |
| V7.4 | Las simulaciones no modifican PostgreSQL (huella md5 antes = después) | a796ecd34ecc… | a796ecd34ecc… | ✅ Correcto | `huella_datos` |
| V7.5 | Umbrales incoherentes (mín > máx) se rechazan con un mensaje | HTTP 422 | HTTP 422: La temperatura mínima debe ser menor que la máxima. | ✅ Correcto | `POST /api/simulacion` |
| V8.Amazonía | Filtro región=Amazonía: tabla, KPI y gráfico de composición muestran las mismas filas | 4 | tabla 4 · KPI 4 · composición 4 | ✅ Correcto | `filas_por_region` |
| V8.Andes | Filtro región=Andes: tabla, KPI y gráfico de composición muestran las mismas filas | 8 | tabla 8 · KPI 8 · composición 8 | ✅ Correcto | `filas_por_region` |
| V8.Costa Del Pacifico | Filtro región=Costa Del Pacifico: tabla, KPI y gráfico de composición muestran las mismas filas | 4 | tabla 4 · KPI 4 · composición 4 | ✅ Correcto | `filas_por_region` |
| V8.Galápagos | Filtro región=Galápagos: tabla, KPI y gráfico de composición muestran las mismas filas | 3 | tabla 3 · KPI 3 · composición 3 | ✅ Correcto | `filas_por_region` |
| V8.clase | Filtro clase=Recomendado: todas las filas son «Recomendado» | 100 % | 5/5 | ✅ Correcto | `GET /api/dashboard?clase=Recomendado` |
| V8.rollup | Roll-up mes → año de clima_mensual = promedio anual del ETL | 0 | 0 | ✅ Correcto | `rollup_mensual_vs_anual` |
| V9.1 | Selección sin resultados: la API responde 200 con 0 filas y KPI vacíos (la interfaz muestra «∅ Ningún destino…») | HTTP 200 · 0 filas · indicador medio nulo | HTTP 200 · 0 filas · indicador medio None | ✅ Correcto | `GET /api/dashboard?q=zzz-no-existe` |
| V9.2 | Destino inexistente devuelve 404 controlado | HTTP 404 | HTTP 404 | ✅ Correcto | `GET /api/destinos/no-existe` |

## Verificación visual (capturas)

| Comprobación | Evidencia |
|---|---|
| Vista general con KPI, gráficos y escenario activo | `screenshots/01_vista_general.png` |
| Filtros E2 + región: KPI, ranking y dispersión se actualizan | `screenshots/02_filtros_e2_costa.png` |
| Comparación E2 (entra/sale/cambia) y E3 (0 diferencias) | `screenshots/03_escenarios_e2.png`, `screenshots/03_escenarios_e3.png` |
| Simulador con umbrales modificados | `screenshots/04_simulador.png` |
| Drill-down a un destino | `screenshots/05_detalle_destino.png` |
| Selección sin resultados | `screenshots/07_sin_resultados.png` |

## Cómo repetir la validación

```bash
# con el backend en ejecución (uvicorn) y el entorno virtual del backend activo
python scripts/validar.py
```
Las consultas pueden ejecutarse también a mano en psql/pgAdmin: `database/validaciones.sql`.
