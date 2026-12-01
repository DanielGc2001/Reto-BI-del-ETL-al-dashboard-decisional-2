-- =============================================================================
-- tablas.sql  -  Esquema PostgreSQL del proyecto ETL de turismo (Ecuador)
-- Se puede ejecutar varias veces sin error (IF NOT EXISTS).
-- =============================================================================

-- Tabla auxiliar: un registro por escenario, con los umbrales que lo producen.
-- Sirve para explicar POR QUÉ cambian los resultados entre escenarios.
CREATE TABLE IF NOT EXISTS escenarios (
    escenario_id   VARCHAR(30)      PRIMARY KEY,           -- 'base', 'escenario_1', 'escenario_2'
    descripcion    TEXT             NOT NULL,
    temp_min       DOUBLE PRECISION NOT NULL,              -- °C
    temp_max       DOUBLE PRECISION NOT NULL,              -- °C
    lluvia_max     DOUBLE PRECISION NOT NULL,              -- mm/día
    peso_temp      DOUBLE PRECISION NOT NULL,
    peso_lluvia    DOUBLE PRECISION NOT NULL,
    fecha_carga    TIMESTAMPTZ      NOT NULL DEFAULT now(),
    CONSTRAINT ck_rango_temp  CHECK (temp_min < temp_max),
    CONSTRAINT ck_lluvia_pos  CHECK (lluvia_max > 0),
    CONSTRAINT ck_pesos       CHECK (peso_temp >= 0 AND peso_lluvia >= 0
                                     AND abs(peso_temp + peso_lluvia - 1) < 1e-9)
);

-- Tabla principal pedida por la actividad: un registro por destino y escenario.
-- (DOUBLE PRECISION y no NUMERIC para que los valores vuelvan EXACTAMENTE
--  iguales a los de Python y las aserciones no fallen por redondeo.)
CREATE TABLE IF NOT EXISTS resultados_destinos (
    escenario_id          VARCHAR(30)      NOT NULL
                              REFERENCES escenarios (escenario_id) ON DELETE CASCADE,
    destino_id            VARCHAR(100)     NOT NULL,       -- identificador normalizado (slug)
    nombre                VARCHAR(200)     NOT NULL,
    temperatura_c         DOUBLE PRECISION,                -- temperatura media (°C)
    precipitacion_mm_dia  DOUBLE PRECISION,                -- precipitación media (mm/día)
    indicador             DOUBLE PRECISION,                -- indicador calculado, 0 a 100
    clasificacion         VARCHAR(20)      NOT NULL,
    prioridad             INTEGER,                         -- 1 = mejor; NULL si 'Sin datos'
    PRIMARY KEY (escenario_id, destino_id),                -- un destino por escenario
    CONSTRAINT ck_clasificacion CHECK (clasificacion IN
        ('Recomendado', 'Aceptable', 'No recomendado', 'Sin datos')),
    CONSTRAINT ck_indicador     CHECK (indicador IS NULL OR indicador BETWEEN 0 AND 100),
    CONSTRAINT ck_prioridad     CHECK (prioridad IS NULL OR prioridad >= 1)
);

-- Dentro de un escenario no puede haber dos destinos con la misma prioridad.
CREATE UNIQUE INDEX IF NOT EXISTS ux_prioridad_por_escenario
    ON resultados_destinos (escenario_id, prioridad)
    WHERE prioridad IS NOT NULL;

CREATE INDEX IF NOT EXISTS ix_resultados_destino
    ON resultados_destinos (destino_id);
