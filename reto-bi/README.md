# Clima & Destinos Ecuador · Dashboard BI

**Aplicación web de inteligencia de negocios** que convierte los resultados del *Reto ETL: dos fuentes, una decisión* (portal ecuador.travel + API de clima Open-Meteo, cargados en PostgreSQL) en una herramienta para **priorizar destinos turísticos del Ecuador según su temperatura y su lluvia**, comparar escenarios y simular cambios en la regla de decisión, sin notebooks, sin SQL y sin tocar el código.

> 🎥 **Video de demostración:** _[enlace al video]_ · 📄 Documentación: [diseño](docs/diseno.md) · [KPI](docs/indicadores.md) · [validaciones](docs/validaciones.md) · [hallazgos](docs/hallazgos.md) · [wireframe](docs/wireframe.png)

![Vista general](screenshots/01_vista_general.png)

---

## 1. Problema, audiencia y objetivo

| | |
|---|---|
| **Pregunta de negocio** | ¿Qué destinos turísticos del Ecuador conviene priorizar considerando su temperatura y sus condiciones de lluvia? |
| **Audiencia** | Equipo de planificación y promoción turística (agencia/operador o Dirección de Promoción). |
| **Decisión** | Priorizar qué destinos destacar en la oferta/campaña de la próxima temporada y evaluar la robustez de esa selección. |
| **Alcance / frecuencia** | Táctico · trimestral o en cada recarga del ETL. |
| **Regla (del ETL)** | *Recomendado* si la temperatura media está en `[temp_min, temp_max]` **y** la lluvia media ≤ `lluvia_max`; *Aceptable* si cumple una; *No recomendado* si ninguna. Indicador 0–100 y prioridad (1 = mejor). |

Preguntas que responde el dashboard: (1) qué destinos priorizar y en qué orden; (2) qué condición explica que un destino no sea recomendado; (3) qué regiones concentran los recomendados; (4) en qué meses se superan los umbrales; (5) qué tan sensible es la selección a cambios en los datos y en los umbrales. Detalle en [`docs/diseno.md`](docs/diseno.md).

## 2. Tecnologías

| Capa | Tecnología |
|---|---|
| Frontend | React 18 + Vite, Tailwind CSS 4, Apache ECharts 5 |
| Backend | Python · FastAPI · psycopg 3 (pool, sesión de solo lectura) |
| Base de datos | PostgreSQL (la misma base del Reto ETL) |
| Despliegue | `iniciar.bat` (Windows) · Docker Compose (opcional) |

No se usa ninguna plataforma de BI (Power BI, Streamlit, Dash, Metabase, etc.): la interfaz y la lógica analítica son propias. Justificación del stack en [`docs/diseno.md#2`](docs/diseno.md).

## 3. Arquitectura

```
React + ECharts (KPI, gráficos, filtros, simulador, tabla)
        │  HTTP/JSON  /api/...
FastAPI — capa analítica: filtros parametrizados, KPI, escenarios, regla con umbrales como parámetros
        │  psycopg 3 · credenciales solo en .env (servidor)
PostgreSQL — escenarios, resultados_destinos (ETL) + dim_destino, clima_mensual, v_resultados, v_clima_mensual
```

| Objeto | Granularidad |
|---|---|
| `resultados_destinos` (ETL) | un destino en un escenario |
| `escenarios` (ETL) | un escenario con sus umbrales y fecha de carga |
| `dim_destino` (nuevo) | un destino: región, coordenadas, elevación, URL |
| `clima_mensual` (nuevo) | escenario × destino × mes (sumas y conteos → roll-up exacto) |
| `v_resultados`, `v_clima_mensual` (vistas) | consultas reutilizadas por la API |

## 4. Funcionalidades

- **6 KPI**: destinos evaluados, recomendados, tasa de recomendación, indicador medio, variación vs. base, principal restricción ([diccionario](docs/indicadores.md)).
- **Gráficos**: ranking (barras ordenadas), dispersión temperatura × lluvia con la zona de la regla, composición por región (barras apiladas), estacionalidad mensual (líneas temporales), clases por escenario y dumbbell base vs. variante.
- **Filtros**: escenario, región, clasificación y búsqueda; etiquetas de filtros activos; **Restablecer**.
- **OLAP**: *slice* (escenario), *dice* (región + clase + texto), *drill-down* país → región → destino y año → trimestre → mes, *roll-up* con las migas «Ecuador».
- **Detalle de destino** (clic en barra, punto o fila): cumplimiento de cada condición, brecha al umbral, estacionalidad y resultado en los 3 escenarios.
- **Comparación de escenarios**: E2 (cambio que altera) muestra qué destinos entran/salen/cambian de posición y los valores que lo explican; E3 (duplicado) demuestra 0 diferencias y el mismo número de filas.
- **Simulador**: escenario, umbral mínimo y máximo de temperatura, lluvia máxima y peso; selección original vs. simulada, entran/salen, restablecer. **No escribe en PostgreSQL** (sesión `READ ONLY`, umbrales como parámetros).
- **Hallazgos** calculados con los datos y acción recomendada.
- Estados de carga, error y sin resultados; diseño responsive; última actualización visible.

| | |
|---|---|
| ![Escenarios](screenshots/03_escenarios_e2.png) | ![Simulador](screenshots/04_simulador.png) |
| ![Detalle](screenshots/05_detalle_destino.png) | ![Móvil](screenshots/08_movil.png) |
| ![Filtros](screenshots/02_filtros.png) | ![Hallazgos](screenshots/06_hallazgos.png) |

## 5. Instalación y ejecución

### Requisitos
- PostgreSQL con la base del **Reto ETL** ya cargada (tablas `escenarios` y `resultados_destinos`) y la carpeta del proyecto ETL con `data/` y `src/`.
- Python 3.10+ y Node.js 18+ (solo para compilar el frontend).

### Paso 1 · Configurar la conexión
```bash
cp .env.example .env        # Windows: copy .env.example .env
# edite PGPASSWORD (y PGUSER/PGDATABASE si cambian). Puede ser la misma base del ETL.
```

### Paso 2 · Inicializar el modelo analítico (una vez, o tras cada recarga del ETL)
Usa el entorno virtual **del proyecto ETL** (ya tiene pandas, sqlalchemy y bs4). No descarga nada nuevo: reutiliza `data/html`, `data/json` y `data/escenarios`.
```bash
# Windows
..\proyecto_turismo_etl\.venv\Scripts\python database\ampliar_modelo.py --etl-dir ..\proyecto_turismo_etl
# Linux / macOS
../proyecto_turismo_etl/.venv/bin/python database/ampliar_modelo.py --etl-dir ../proyecto_turismo_etl
```
Crea `dim_destino`, `clima_mensual` y las vistas, y comprueba que el roll-up mensual reproduce los promedios del ETL.

### Paso 3 · Ejecutar
**Windows (un clic):** doble clic en `iniciar.bat` → abre <http://localhost:8000>.

**Manual (desarrollo):**
```bash
# terminal 1 · API
cd backend && python -m venv .venv && .venv/bin/pip install -r requirements.txt   # Windows: .venv\Scripts\pip
.venv/bin/uvicorn app.main:app --reload --port 8000                               # docs: http://localhost:8000/docs
# terminal 2 · interfaz
cd frontend && npm install && npm run dev                                         # http://localhost:5173
```
**Producción local:** `cd frontend && npm run build`; luego el backend sirve también la interfaz en <http://localhost:8000>.

### Opción Docker (recomendada para reproducir: no requiere el proyecto ETL)
```bash
cp .env.example .env            # Windows: copy .env.example .env · defina PGPASSWORD (cualquier valor)
docker compose up --build -d    # http://localhost:8080  (API en :8000, PostgreSQL en :5433)
docker compose down             # detener
```
**Inicialización de la base:** en el primer arranque se ejecutan automáticamente `database/01_esquema_etl.sql`, `02_modelo_analitico.sql` y `datos.sql` (19 destinos × 3 escenarios y clima mensual, incluidos en el repositorio).
Si los datos cambian: `database/exportar_datos.sh` (o `.bat`) regenera `datos.sql` y `docker compose down -v && docker compose up --build -d` recarga la base de Docker.

## 6. Validación y hallazgos
Última ejecución: **40 de 40 verificaciones correctas** ([`docs/validaciones.md`](docs/validaciones.md)).
```bash
python scripts/validar.py             # ≈40 comprobaciones API vs SQL independiente → docs/validaciones.md
python scripts/generar_hallazgos.py   # hallazgos con los datos reales → docs/hallazgos.md
python scripts/capturas.py            # opcional: capturas en screenshots/ (requiere playwright)
```

## 7. Estructura del repositorio
```
reto-bi/
├── backend/            app/main.py (rutas) · app/analitica.py (SQL y lógica) · app/db.py · Dockerfile
├── frontend/           src/App.jsx · src/components/ · src/lib/ · Dockerfile · nginx.conf
├── database/           01_esquema_etl.sql · 02_modelo_analitico.sql · ampliar_modelo.py
│                       datos.sql (respaldo) · validaciones.sql · exportar_datos.(sh|bat)
├── docs/               diseno.md · wireframe.png · indicadores.md · validaciones.md · hallazgos.md
├── scripts/            validar.py · generar_hallazgos.py · capturas.py
├── screenshots/
├── docker-compose.yml · iniciar.bat · .env.example · .gitignore
```

## 8. Fuentes y licencias
- Portal oficial de turismo del Ecuador, <https://ecuador.travel/> (fichas de destino).
- Zippenfenig, P. (2023). *Open-Meteo.com Weather API*. Zenodo. doi:10.5281/zenodo.7970649 — datos ERA5 (ECMWF/Copernicus), licencia CC BY 4.0.

Uso de IA: el código se elaboró con apoyo de un asistente de IA, permitido por la actividad.
