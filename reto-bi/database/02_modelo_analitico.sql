-- =============================================================================
-- 02_modelo_analitico.sql  ·  Ajustes del modelo para la explotación analítica (BI)
--
-- Se ejecuta DESPUÉS de 01_esquema_etl.sql (las tablas del Reto ETL).
-- No modifica ni reemplaza los datos del ETL: AGREGA
--   · dim_destino     → dimensión geográfica/descriptiva (región, coordenadas, fuente)
--   · clima_mensual   → hecho mensual por escenario (dimensión temporal válida)
--   · vistas          → consultas reutilizables por la API
-- Idempotente: puede ejecutarse varias veces.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- DIMENSIÓN DESTINO  (granularidad: 1 fila por destino, independiente del escenario)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS dim_destino (
    destino_id          VARCHAR(100) PRIMARY KEY,
    nombre              VARCHAR(200) NOT NULL,
    region              VARCHAR(60)  NOT NULL,            -- Andes, Costa, Amazonía, Galápagos...
    descripcion         TEXT,
    url_fuente          TEXT,
    latitud             DOUBLE PRECISION,
    longitud            DOUBLE PRECISION,
    elevacion_m         DOUBLE PRECISION,                 -- elevación del punto geocodificado
    elevacion_celda_m   DOUBLE PRECISION,                 -- elevación de la celda ERA5
    distancia_celda_km  DOUBLE PRECISION,                 -- distancia punto ↔ celda ERA5
    fecha_inicio        DATE,
    fecha_fin           DATE
);

-- -----------------------------------------------------------------------------
-- HECHO CLIMA MENSUAL  (granularidad: 1 fila por escenario × destino × mes)
-- Se guardan SUMAS y CONTEOS para que el roll-up (mes → trimestre → año) sea exacto:
--   temperatura anual = Σ temp_suma / Σ n_dias_temp   (igual al promedio diario del ETL)
--   lluvia mm/día     = Σ precip_total_mm / Σ n_dias_lluvia
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS clima_mensual (
    escenario_id     VARCHAR(30)  NOT NULL REFERENCES escenarios (escenario_id) ON DELETE CASCADE,
    destino_id       VARCHAR(100) NOT NULL,
    mes              DATE         NOT NULL,               -- primer día del mes
    temp_suma        DOUBLE PRECISION NOT NULL,
    n_dias_temp      INTEGER      NOT NULL,
    precip_total_mm  DOUBLE PRECISION NOT NULL,
    n_dias_lluvia    INTEGER      NOT NULL,
    dias_lluviosos   INTEGER      NOT NULL,               -- días con >= 1 mm
    PRIMARY KEY (escenario_id, destino_id, mes),
    CONSTRAINT ck_mes_primer_dia CHECK (EXTRACT(DAY FROM mes) = 1)
);
CREATE INDEX IF NOT EXISTS ix_clima_mensual_destino ON clima_mensual (destino_id);

-- -----------------------------------------------------------------------------
-- VISTA PRINCIPAL: resultado de cada destino en cada escenario + dimensión + regla
-- (granularidad: 1 fila por escenario × destino). Las columnas de cumplimiento se
-- derivan de los umbrales GUARDADOS del escenario, no se recalculan con otros.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_resultados AS
SELECT r.escenario_id,
       r.destino_id,
       r.nombre,
       COALESCE(d.region, 'Sin región')                     AS region,
       r.temperatura_c,
       r.precipitacion_mm_dia,
       r.indicador,
       r.clasificacion,
       r.prioridad,
       e.temp_min, e.temp_max, e.lluvia_max, e.peso_temp, e.peso_lluvia,
       (r.temperatura_c BETWEEN e.temp_min AND e.temp_max)  AS temp_ok,
       (r.precipitacion_mm_dia <= e.lluvia_max)             AS lluvia_ok,
       -- distancia (°C) al rango aceptable: 0 si está dentro
       GREATEST(e.temp_min - r.temperatura_c, r.temperatura_c - e.temp_max, 0) AS brecha_temp_c,
       -- exceso de lluvia (mm/día) sobre el máximo: 0 si cumple
       GREATEST(r.precipitacion_mm_dia - e.lluvia_max, 0)   AS brecha_lluvia_mm,
       d.latitud, d.longitud, d.elevacion_m, d.distancia_celda_km, d.url_fuente
FROM resultados_destinos r
JOIN escenarios e        ON e.escenario_id = r.escenario_id
LEFT JOIN dim_destino d  ON d.destino_id   = r.destino_id;

-- -----------------------------------------------------------------------------
-- VISTA CLIMA MENSUAL con promedios ya calculados (para la serie temporal)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_clima_mensual AS
SELECT c.escenario_id, c.destino_id, COALESCE(d.region, 'Sin región') AS region, c.mes,
       c.temp_suma / NULLIF(c.n_dias_temp, 0)          AS temp_media_c,
       c.precip_total_mm / NULLIF(c.n_dias_lluvia, 0)  AS precip_media_mm_dia,
       c.precip_total_mm, c.dias_lluviosos, c.n_dias_temp, c.n_dias_lluvia,
       c.temp_suma
FROM clima_mensual c
LEFT JOIN dim_destino d ON d.destino_id = c.destino_id;
