# Diseño del dashboard · «Clima & Destinos Ecuador»

## 1. Definición previa (antes de implementar)

| Elemento | Definición |
|---|---|
| **Audiencia** | Equipo de **planificación y promoción turística** (agencia/operador de turismo o Dirección de Promoción de un organismo de turismo). Personas que deciden qué destinos destacar en paquetes y campañas; no programan ni escriben SQL. |
| **Decisión** | **Priorizar** qué destinos del Ecuador incluir/destacar en la oferta y promoción de la próxima temporada según sus condiciones climáticas (temperatura media dentro de un rango de confort y lluvia media por debajo de un máximo), y **evaluar** qué tan robusta es esa selección ante cambios en los datos o en los umbrales. |
| **Alcance** | **Táctico**: planificación de temporada (meses), no la operación diaria ni la estrategia de largo plazo. |
| **Frecuencia** | **Trimestral** o cada vez que se recarga el ETL (al planificar una campaña/temporada). Propósito: revisar el ranking, detectar destinos en la frontera del umbral y la estacionalidad antes de comprometer presupuesto de promoción. |

### Preguntas de negocio que responde el dashboard

1. ¿Qué destinos conviene **priorizar** y en qué orden? → KPI 2–4, ranking, tabla de detalle.
2. ¿Qué **condición** (temperatura o lluvia) explica que un destino no sea recomendado y por cuánto falla? → KPI 6, dispersión, columna «Brecha».
3. ¿Qué **regiones** concentran los destinos recomendados? → composición por región (drill-down).
4. ¿En qué **meses** se superan los umbrales aunque el promedio anual cumpla? → estacionalidad, panel de detalle.
5. ¿Qué tan **sensible** es la selección a cambios en los datos (escenarios) o en los umbrales (simulador)? → comparación de escenarios y simulador.

### Wireframe

![Wireframe](wireframe.png)

Fuente editable: [`wireframe.html`](wireframe.html). Principio aplicado: **ningún componente sin pregunta**; cada tarjeta del dashboard muestra en su subtítulo la pregunta que responde.

## 2. Stack tecnológico y justificación

| Capa | Tecnología | Por qué |
|---|---|---|
| Presentación | **React 18 + Vite** | Componentes reutilizables (tarjetas, KPI, chips, badges, estados), recarga instantánea en desarrollo, build estático liviano. |
| Interfaz | **Tailwind CSS 4** | Diseño propio y consistente con tokens de color/tipografía; responsive sin hojas CSS extensas. |
| Gráficos | **Apache ECharts 5** (módulos seleccionados) | Barras, dispersión, líneas, apiladas, áreas y líneas de referencia (umbrales), eventos de clic para drill-down, tooltips; renderer SVG. |
| API / procesamiento | **FastAPI (Python)** + **psycopg 3** con pool | Mismo lenguaje del Reto ETL (mantenibilidad), validación de parámetros con Pydantic, documentación automática en `/docs`, consultas SQL parametrizadas. |
| Datos | **PostgreSQL** (obligatorio) | Base generada por el ETL + tablas/vistas analíticas. |
| Despliegue | **Docker Compose** (opcional) o `iniciar.bat` | Un comando levanta BD, API y frontend; también funciona sin Docker con la base del ETL ya existente. |

**Conectividad:** solo el backend conoce las credenciales (`.env`); el navegador consume `/api`. **Facilidad de desarrollo:** Python reutiliza el conocimiento del ETL y React/Tailwind aceleran la UI. **Personalización:** no se usa ninguna plataforma de BI (Power BI, Streamlit, Dash, etc.); toda la interfaz es propia. **Mantenibilidad:** SQL centralizado en `backend/app/analitica.py` y `database/*.sql`. **Despliegue:** el backend sirve también el build del frontend (un solo proceso) o se usa Docker Compose.

## 3. Arquitectura

```
┌───────────────────────── Navegador (React + ECharts) ─────────────────────────┐
│ KPI · ranking · dispersión · composición · estacionalidad · escenarios ·      │
│ simulador · tabla · panel de destino · hallazgos                              │
└──────────────────────────────┬────────────────────────────────────────────────┘
                               │ HTTP/JSON  (GET /api/... , POST /api/simulacion)
┌──────────────────────────────▼────────────────────────────────────────────────┐
│ FastAPI · capa de procesamiento analítico (backend/app/analitica.py)          │
│ filtros parametrizados · agregaciones · KPI · comparación de escenarios ·     │
│ regla de decisión con umbrales como PARÁMETROS (simulador) · hallazgos        │
│ Sesión PostgreSQL en modo READ ONLY                                           │
└──────────────────────────────┬────────────────────────────────────────────────┘
                               │ psycopg 3 (pool) · credenciales en .env
┌──────────────────────────────▼────────────────────────────────────────────────┐
│ PostgreSQL                                                                    │
│ Reto ETL: escenarios, resultados_destinos                                     │
│ Modelo analítico: dim_destino, clima_mensual, v_resultados, v_clima_mensual   │
└───────────────────────────────────────────────────────────────────────────────┘
```

### Endpoints

| Método y ruta | Uso en la interfaz |
|---|---|
| `GET /api/meta` | Escenarios con sus umbrales y etiquetas, regiones, periodo, última actualización |
| `GET /api/dashboard?escenario&region&clase&q` | KPI, filas de detalle (ranking, dispersión, tabla), composición por región |
| `GET /api/tendencia?...&grano=anio|trimestre|mes` | Serie temporal (roll-up / drill-down temporal) |
| `GET /api/comparacion?variante&region&q` | Base vs. variante: resumen, integridad, destinos afectados |
| `POST /api/simulacion` | Regla recalculada con umbrales nuevos (sin escribir en la BD) |
| `GET /api/destinos/{id}?escenario` | Panel de detalle de un destino |
| `GET /api/hallazgos?escenario` | Hallazgos calculados con los datos |

## 4. Datos: tablas, vistas y granularidad

| Objeto | Origen | Granularidad (una fila =) |
|---|---|---|
| `escenarios` | Reto ETL | un escenario con sus umbrales (`temp_min`, `temp_max`, `lluvia_max`, pesos) y `fecha_carga` |
| `resultados_destinos` | Reto ETL | **un destino evaluado en un escenario** (clave `escenario_id` + `destino_id`) |
| `dim_destino` | `database/ampliar_modelo.py` (reutiliza `data/html`, `data/json` y `src/` del ETL) | un destino (región, coordenadas, elevación, URL, descripción) |
| `clima_mensual` | `database/ampliar_modelo.py` | **un escenario × destino × mes**, con sumas y conteos para que el roll-up sea exacto |
| `v_resultados` | vista | escenario × destino + región + umbrales + cumplimiento (`temp_ok`, `lluvia_ok`) + brechas |
| `v_clima_mensual` | vista | escenario × destino × mes con promedios |

**Ajuste para la explotación analítica.** Las tablas del ETL no tenían región ni dimensión temporal (solo promedios anuales). `ampliar_modelo.py` **no vuelve a descargar ni cambia la regla**: lee los HTML/JSON que el ETL ya guardó y agrega la dimensión geográfica y la mensual. El escenario E2 usa para `clima_mensual` la copia modificada `data/escenarios/clima_<destino>_escenario1.json`, igual que en el ETL. El propio script comprueba que el roll-up mensual reproduce exactamente los promedios anuales almacenados.

**Equivalencia de nombres de escenarios.**

| Actividad | `escenario_id` en PostgreSQL | Etiqueta en el dashboard |
|---|---|---|
| Escenario 1 · Base | `base` | E1 · Base |
| Escenario 2 · Cambio que altera la decisión | `escenario_1` | E2 · Cambio que altera |
| Escenario 3 · Cambio que conserva la decisión (duplicado) | `escenario_2` | E3 · Duplicado que conserva |

## 5. Visualizaciones y su justificación

| Gráfico | Necesidad analítica | Por qué este tipo |
|---|---|---|
| **Ranking** (barras horizontales ordenadas) | Comparar entidades | La longitud de barra es la codificación más precisa para comparar el indicador; el orden = prioridad; el color = clasificación (estado). |
| **Dispersión temperatura × lluvia** con zona de la regla | Relacionar variables | La regla usa dos variables: ver cada destino frente al rectángulo «Recomendado» muestra cuál condición falla y por cuánto. |
| **Composición por región** (barras apiladas) | Analizar composición | Cuántos destinos de cada clase hay por región; es el roll-up destino → región y el punto de entrada del drill-down. |
| **Estacionalidad** (líneas temporales; temperatura y lluvia en paneles separados) | Analizar tendencias | `clima_mensual` sí tiene dimensión temporal válida (nov-2025 a oct-2026). Se usan **dos paneles con su propia escala** en lugar de doble eje. |
| **Clases por escenario** (barras apiladas) + **dumbbell** base vs variante | Comparar escenarios | Los escenarios se muestran lado a lado, **nunca sumados**; el dumbbell muestra el desplazamiento del indicador de los destinos afectados. |
| **Tabla de detalle** | Identificar entidades | Valores exactos, clasificación, prioridad, brecha al umbral y Δ vs base; ordenable. |

**Colores con significado:** la clasificación usa una paleta de **estado** fija (verde = Recomendado, ámbar = Aceptable, rojo = No recomendado, gris = Sin datos), siempre acompañada de icono y texto (no depende solo del color). Los escenarios usan una paleta **categórica** distinta (azul = base, naranja = E2, turquesa = E3). Los ejes y la rejilla son recesivos.

## 6. Interactividad y operaciones OLAP

| Interacción | Operación OLAP | Detalle |
|---|---|---|
| Selector de escenario | **Slice** | Fija la dimensión «escenario» en un valor. |
| Filtros de región + clase + búsqueda | **Dice** | Subcubo con varias dimensiones restringidas a la vez. |
| Clic en una región del gráfico de composición / migas «Ecuador › Región» | **Drill-down** país → región → destino | Filtra todo el dashboard a la región. |
| «Ecuador» en las migas o «Restablecer» | **Roll-up** región → país | Vuelve a la vista agregada. |
| Año → Trimestre → Mes en estacionalidad | **Drill-down / roll-up temporal** | Promedios ponderados por días (exactos). |
| Clic en barra, punto o fila | Drill-down a la entidad | Panel con la ficha, los 3 escenarios y la estacionalidad del destino. |

Cada cambio de filtro actualiza KPI, ranking, dispersión, composición, estacionalidad, comparación, simulador y tabla. Los filtros activos se muestran como etiquetas removibles.

## 7. Experiencia de usuario

- Encabezado con problema de negocio, **escenario activo**, periodo y **última actualización** (`MAX(escenarios.fecha_carga)`).
- Estados de **carga**, **error** (con «Reintentar») y **sin resultados** (con «Restablecer filtros») en cada sección.
- Diseño **responsive**: rejilla de 12 columnas en escritorio, una columna en móvil; tablas con desplazamiento horizontal.
- Formatos numéricos `es-EC` (coma decimal), unidades en cada etiqueta (°C, mm/día, /100, %).
- **Prueba de los cinco segundos**: (1) los KPI dicen cuántos destinos se recomiendan y cuál es la restricción principal; (2) el rojo/ámbar y la tarjeta «Requiere atención» señalan qué mirar; (3) cada gráfico indica dónde hacer clic para profundizar.
