# Pasos para terminar y entregar el Reto BI

La aplicación está completa y probada de punta a punta, pero **sus datos reales están en su PostgreSQL**: hay que conectarla, generar las evidencias con esos datos y subir todo a GitHub. Calcule unos 30–45 minutos.

## 0. Ubicación de carpetas (recomendada)
```
Documentos/
├── proyecto_turismo_etl/    ← su Reto ETL (ya ejecutado: tiene data/ y la base turismo_etl cargada)
└── reto-bi/                 ← descomprima aquí este proyecto
```

## 1. Conectar a su base (2 min)
En `reto-bi/`, copie `.env.example` a `.env` y ponga su contraseña de PostgreSQL (la misma del ETL).

## 2. Ampliar el modelo analítico (2 min)
Abra una terminal en `reto-bi/` y ejecute (usa el entorno virtual del ETL):
```
..\proyecto_turismo_etl\.venv\Scripts\python database\ampliar_modelo.py --etl-dir ..\proyecto_turismo_etl
```
Debe terminar con `Control roll-up mensual = promedio anual del ETL: OK`.

## 3. Ejecutar el dashboard (5 min la primera vez)
Doble clic en `iniciar.bat` (requiere Python y Node.js 18+). Se abre http://localhost:8000.

## 4. Generar evidencias con SUS datos (deje el dashboard abierto; otra terminal en `reto-bi/`)
```
backend\.venv\Scripts\python scripts\validar.py             → docs/validaciones.md (debe decir 40/40 aprox.)
backend\.venv\Scripts\python scripts\generar_hallazgos.py   → docs/hallazgos.md (complete las líneas ✍️)
database\exportar_datos.bat                                 → database/datos.sql (respaldo de datos)
```
Capturas: hágalas a mano (Win+Shift+S) con los nombres de `screenshots/README.md`, o automáticas:
`backend\.venv\Scripts\pip install playwright` → `backend\.venv\Scripts\playwright install chromium` → `backend\.venv\Scripts\python scripts\capturas.py`.

## 5. Revisar y personalizar
- `docs/hallazgos.md`: escriba su interpretación en las líneas ✍️.
- `README.md`: ponga el enlace del video (línea «Video de demostración»).
- Si la audiencia/decisión de `docs/diseno.md` no coincide con su enfoque, ajústela.

## 6. Subir a GitHub (repositorio PÚBLICO)
```
git init
git add .
git commit -m "Reto BI: dashboard Clima & Destinos Ecuador"
git branch -M main
git remote add origin https://github.com/SU_USUARIO/reto-bi.git
git push -u origin main
```
El `.gitignore` ya excluye `.env`, `node_modules/`, `.venv/` y `frontend/dist/`. Antes de subir, compruebe que `.env` NO aparece en `git status`.

## 7. Video de demostración (5–8 min sugerido)
1. Problema, audiencia y decisión (encabezado).
2. Prueba de los 5 segundos: KPI y principal restricción.
3. Filtros: escenario, región, clase; clic en región (drill-down) y «Ecuador» (roll-up); Año/Trimestre/Mes.
4. Clic en un destino → panel de detalle.
5. Comparación: E2 (qué entra/sale y por qué) y E3 (0 diferencias, mismas filas).
6. Simulador: mueva umbrales, muestre entran/salen y «Valores originales».
7. Búsqueda sin resultados → estado vacío → Restablecer.
8. `python scripts/validar.py` en la terminal y los hallazgos.
Súbalo a YouTube (no listado) o Google Drive con acceso «cualquiera con el enlace».

## 8. PDF para el EVA (un solo archivo)
Haga un documento de 1 página con lo siguiente y expórtelo a PDF:

- **Estudiante:** _Nombres y apellidos_
- **Aplicación:** Clima & Destinos Ecuador · Dashboard BI
- **Problema abordado:** Priorizar destinos turísticos del Ecuador según temperatura media y lluvia media, a partir de los datos integrados del Reto ETL (ecuador.travel + Open-Meteo/ERA5) en PostgreSQL. La aplicación web (React + FastAPI + PostgreSQL) muestra 6 KPI, ranking, relación temperatura–lluvia, composición por región, estacionalidad mensual, comparación de los tres escenarios del ETL y un simulador de umbrales que no modifica los datos almacenados.
- **Repositorio GitHub:** _https://github.com/…/reto-bi_
- **Video de demostración:** _https://…_

Verifique que ambos enlaces abren en una ventana de incógnito antes de subir.
