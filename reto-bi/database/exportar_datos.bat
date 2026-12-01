@echo off
REM Exporta los datos REALES de su PostgreSQL a database\datos.sql
REM Requiere pg_dump en el PATH (C:\Program Files\PostgreSQL\16\bin). Pedira la contrasena.
cd /d "%~dp0"
if "%PGHOST%"=="" set PGHOST=localhost
if "%PGPORT%"=="" set PGPORT=5432
if "%PGUSER%"=="" set PGUSER=postgres
if "%PGDATABASE%"=="" set PGDATABASE=turismo_etl
pg_dump --data-only --inserts --no-owner --no-privileges -h %PGHOST% -p %PGPORT% -U %PGUSER% -d %PGDATABASE% -t escenarios -t resultados_destinos -t dim_destino -t clima_mensual -f datos.sql
if errorlevel 1 (echo ERROR: no se pudo exportar. Verifique que pg_dump este en el PATH.& goto :fin)
REM transaction_timeout solo existe en PostgreSQL 17+; Docker usa la 16
findstr /V /B /C:"SET transaction_timeout" datos.sql > datos.tmp
move /Y datos.tmp datos.sql >nul
echo OK: database\datos.sql creado
:fin
pause
