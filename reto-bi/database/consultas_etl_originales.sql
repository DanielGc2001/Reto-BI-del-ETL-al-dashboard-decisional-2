-- =============================================================================
-- consultas.sql  -  Consultas para comparar los tres escenarios
-- Cada consulta empieza con una línea "-- nombre: xxx" y termina en ";".
-- El notebook las ejecuta por nombre; también se pueden correr en psql/DBeaver.
-- Escenarios esperados: 'base', 'escenario_1', 'escenario_2'.
-- =============================================================================

-- nombre: escenarios_cargados
SELECT escenario_id, descripcion, temp_min, temp_max, lluvia_max, peso_temp, peso_lluvia
FROM escenarios
ORDER BY escenario_id;

-- nombre: conteo_por_clasificacion
-- Cuántos destinos hay en cada clase, por escenario.
SELECT escenario_id,
       COUNT(*)                                                   AS destinos,
       COUNT(*) FILTER (WHERE clasificacion = 'Recomendado')      AS recomendados,
       COUNT(*) FILTER (WHERE clasificacion = 'Aceptable')        AS aceptables,
       COUNT(*) FILTER (WHERE clasificacion = 'No recomendado')   AS no_recomendados,
       COUNT(*) FILTER (WHERE clasificacion = 'Sin datos')        AS sin_datos
FROM resultados_destinos
GROUP BY escenario_id
ORDER BY escenario_id;

-- nombre: ranking_por_escenario
-- Ranking completo (prioridad 1 = mejor) en cada escenario.
SELECT escenario_id, prioridad, destino_id, nombre,
       temperatura_c, precipitacion_mm_dia, indicador, clasificacion
FROM resultados_destinos
WHERE prioridad IS NOT NULL
ORDER BY escenario_id, prioridad;

-- nombre: comparacion_tres_escenarios
-- Una fila por destino con su clasificación, prioridad e indicador en los tres escenarios.
SELECT destino_id,
       MAX(nombre) AS nombre,
       MAX(clasificacion) FILTER (WHERE escenario_id = 'base')        AS clase_base,
       MAX(clasificacion) FILTER (WHERE escenario_id = 'escenario_1') AS clase_esc1,
       MAX(clasificacion) FILTER (WHERE escenario_id = 'escenario_2') AS clase_esc2,
       MAX(prioridad)     FILTER (WHERE escenario_id = 'base')        AS prioridad_base,
       MAX(prioridad)     FILTER (WHERE escenario_id = 'escenario_1') AS prioridad_esc1,
       MAX(prioridad)     FILTER (WHERE escenario_id = 'escenario_2') AS prioridad_esc2,
       MAX(indicador)     FILTER (WHERE escenario_id = 'base')        AS indicador_base,
       MAX(indicador)     FILTER (WHERE escenario_id = 'escenario_1') AS indicador_esc1,
       MAX(indicador)     FILTER (WHERE escenario_id = 'escenario_2') AS indicador_esc2
FROM resultados_destinos
GROUP BY destino_id
ORDER BY MIN(prioridad) FILTER (WHERE escenario_id = 'base'), destino_id;

-- nombre: cambios_escenario_1
-- Destinos cuya clasificación o prioridad cambió entre 'base' y 'escenario_1'.
SELECT b.destino_id, b.nombre,
       b.temperatura_c  AS temp_base,  e.temperatura_c  AS temp_esc1,
       b.precipitacion_mm_dia AS lluvia_base, e.precipitacion_mm_dia AS lluvia_esc1,
       b.indicador AS indicador_base, e.indicador AS indicador_esc1,
       b.clasificacion AS clase_base, e.clasificacion AS clase_esc1,
       b.prioridad AS prioridad_base, e.prioridad AS prioridad_esc1
FROM resultados_destinos b
JOIN resultados_destinos e
  ON e.destino_id = b.destino_id AND e.escenario_id = 'escenario_1'
WHERE b.escenario_id = 'base'
  AND (b.clasificacion IS DISTINCT FROM e.clasificacion
       OR b.prioridad  IS DISTINCT FROM e.prioridad
       OR b.indicador  IS DISTINCT FROM e.indicador)
ORDER BY e.prioridad NULLS LAST, b.destino_id;

-- nombre: diferencias_escenario_2
-- Debe devolver CERO filas: el Escenario 2 (ficha duplicada) no altera la decisión.
SELECT b.destino_id,
       b.indicador AS indicador_base, e.indicador AS indicador_esc2,
       b.clasificacion AS clase_base, e.clasificacion AS clase_esc2,
       b.prioridad AS prioridad_base, e.prioridad AS prioridad_esc2
FROM resultados_destinos b
JOIN resultados_destinos e
  ON e.destino_id = b.destino_id AND e.escenario_id = 'escenario_2'
WHERE b.escenario_id = 'base'
  AND (b.clasificacion IS DISTINCT FROM e.clasificacion
       OR b.prioridad  IS DISTINCT FROM e.prioridad
       OR b.indicador  IS DISTINCT FROM e.indicador
       OR b.temperatura_c IS DISTINCT FROM e.temperatura_c
       OR b.precipitacion_mm_dia IS DISTINCT FROM e.precipitacion_mm_dia);

-- nombre: destinos_por_escenario
-- Verificación de integridad: el número de destinos debe ser el mismo en todos
-- los escenarios (si el duplicado se hubiera colado, 'escenario_2' tendría una fila de más).
SELECT escenario_id, COUNT(*) AS filas, COUNT(DISTINCT destino_id) AS destinos_distintos
FROM resultados_destinos
GROUP BY escenario_id
ORDER BY escenario_id;
