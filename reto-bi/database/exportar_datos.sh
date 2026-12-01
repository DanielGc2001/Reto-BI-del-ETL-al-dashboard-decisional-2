#!/usr/bin/env bash
# Exporta los datos REALES de su PostgreSQL (ETL + modelo analítico) a database/datos.sql
# Uso: PGPASSWORD=... ./database/exportar_datos.sh   (usa PGHOST, PGPORT, PGUSER, PGDATABASE)
set -euo pipefail
cd "$(dirname "$0")"
pg_dump --data-only --inserts --no-owner --no-privileges \
  -h "${PGHOST:-localhost}" -p "${PGPORT:-5432}" -U "${PGUSER:-postgres}" -d "${PGDATABASE:-turismo_etl}" \
  -t escenarios -t resultados_destinos -t dim_destino -t clima_mensual   | sed '/^SET transaction_timeout/d' > datos.sql   # parámetro de PostgreSQL 17+; Docker usa la 16
echo "OK: database/datos.sql ($(grep -c '^INSERT' datos.sql) filas)"
