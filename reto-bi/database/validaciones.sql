-- =============================================================================
-- validaciones.sql · Consultas SQL INDEPENDIENTES para validar el dashboard
--
-- Se escriben directamente sobre las tablas (NO usan las vistas ni el código de la
-- API) para que la comparación sea una verificación real. Cada consulta empieza con
-- "-- nombre: xxx". scripts/validar.py las ejecuta y compara con la API; también
-- pueden correrse a mano en psql / DBeaver / pgAdmin reemplazando los parámetros
-- %(nombre)s por valores (p. ej. %(escenario)s -> 'base').
-- =============================================================================

-- nombre: kpi_independiente
-- KPI 1-6 para un escenario y (opcionalmente) una región y una clase.
SELECT COUNT(*)                                                    AS total,
       COALESCE(SUM(CASE WHEN r.prioridad IS NOT NULL THEN 1 ELSE 0 END), 0)    AS evaluados,
       COALESCE(SUM(CASE WHEN r.clasificacion = 'Recomendado' THEN 1 ELSE 0 END), 0) AS recomendados,
       ROUND(100.0 * COALESCE(SUM(CASE WHEN r.clasificacion = 'Recomendado' THEN 1 ELSE 0 END), 0)
             / NULLIF(COALESCE(SUM(CASE WHEN r.prioridad IS NOT NULL THEN 1 ELSE 0 END), 0), 0), 6) AS tasa_recomendacion,
       ROUND(AVG(r.indicador)::numeric, 6)                         AS indicador_medio,
       COALESCE(SUM(CASE WHEN r.prioridad IS NOT NULL AND r.precipitacion_mm_dia > e.lluvia_max THEN 1 ELSE 0 END), 0) AS fallan_lluvia,
       COALESCE(SUM(CASE WHEN r.prioridad IS NOT NULL AND (r.temperatura_c < e.temp_min OR r.temperatura_c > e.temp_max)
                THEN 1 ELSE 0 END), 0)                                 AS fallan_temp
FROM resultados_destinos r
JOIN escenarios e ON e.escenario_id = r.escenario_id
LEFT JOIN dim_destino d ON d.destino_id = r.destino_id
WHERE r.escenario_id = %(escenario)s
  AND (%(region)s::text IS NULL OR COALESCE(d.region, 'Sin región') = %(region)s)
  AND (%(clase)s::text  IS NULL OR r.clasificacion = %(clase)s);

-- nombre: variacion_vs_base
-- KPI 5: recomendados del escenario menos recomendados de la base (sin filtros).
SELECT (SELECT COUNT(*) FROM resultados_destinos WHERE escenario_id = %(escenario)s AND clasificacion = 'Recomendado')
     - (SELECT COUNT(*) FROM resultados_destinos WHERE escenario_id = 'base'        AND clasificacion = 'Recomendado')
       AS var_recomendados;

-- nombre: filas_por_region
SELECT COALESCE(d.region, 'Sin región') AS region, COUNT(*) AS n
FROM resultados_destinos r LEFT JOIN dim_destino d ON d.destino_id = r.destino_id
WHERE r.escenario_id = %(escenario)s
GROUP BY 1 ORDER BY 1;

-- nombre: integridad_escenarios
-- Mismo número de filas y destinos en los tres escenarios (el duplicado no se coló).
SELECT escenario_id, COUNT(*) AS filas, COUNT(DISTINCT destino_id) AS destinos
FROM resultados_destinos GROUP BY escenario_id ORDER BY escenario_id;

-- nombre: diferencias_base_variante
-- Destinos con cualquier diferencia entre base y una variante (ETL: cambios_escenario_1 / diferencias_escenario_2).
SELECT b.destino_id
FROM resultados_destinos b
JOIN resultados_destinos v ON v.destino_id = b.destino_id AND v.escenario_id = %(variante)s
WHERE b.escenario_id = 'base'
  AND (b.clasificacion IS DISTINCT FROM v.clasificacion OR b.prioridad IS DISTINCT FROM v.prioridad
       OR b.indicador IS DISTINCT FROM v.indicador OR b.temperatura_c IS DISTINCT FROM v.temperatura_c
       OR b.precipitacion_mm_dia IS DISTINCT FROM v.precipitacion_mm_dia)
ORDER BY 1;

-- nombre: simulacion_independiente
-- Regla de decisión reescrita con otra estructura (subconsultas + RANK) para contrastar el simulador.
SELECT x.destino_id, x.indicador_sim, x.clase_sim,
       CASE WHEN x.clase_sim = 'Sin datos' THEN NULL
            ELSE RANK() OVER (PARTITION BY (x.clase_sim = 'Sin datos') ORDER BY x.indicador_sim DESC, x.destino_id) END AS prioridad_sim
FROM (
  SELECT r.destino_id,
         CASE WHEN r.clasificacion = 'Sin datos' THEN NULL ELSE
           100 * ( %(pt)s * GREATEST(0, LEAST(1, 1 - ABS(r.temperatura_c - (%(tmin)s + %(tmax)s) / 2.0) / (%(tmax)s - %(tmin)s)))
                 + (1 - %(pt)s) * GREATEST(0, LEAST(1, 1 - r.precipitacion_mm_dia / (2 * %(lmax)s))) ) END AS indicador_sim,
         CASE WHEN r.clasificacion = 'Sin datos' THEN 'Sin datos'
              ELSE (ARRAY['No recomendado', 'Aceptable', 'Recomendado'])[1
                     + (CASE WHEN r.temperatura_c >= %(tmin)s AND r.temperatura_c <= %(tmax)s THEN 1 ELSE 0 END)
                     + (CASE WHEN r.precipitacion_mm_dia <= %(lmax)s THEN 1 ELSE 0 END)] END AS clase_sim
  FROM resultados_destinos r
  WHERE r.escenario_id = %(escenario)s
) x
ORDER BY x.destino_id;

-- nombre: rollup_mensual_vs_anual
-- El roll-up mes -> año de clima_mensual debe reproducir los promedios anuales del ETL.
SELECT COUNT(*) AS diferencias
FROM (SELECT escenario_id, destino_id,
             SUM(temp_suma) / SUM(n_dias_temp) AS t, SUM(precip_total_mm) / SUM(n_dias_lluvia) AS p
      FROM clima_mensual GROUP BY 1, 2) m
JOIN resultados_destinos r USING (escenario_id, destino_id)
WHERE ABS(m.t - r.temperatura_c) > 1e-6 OR ABS(m.p - r.precipitacion_mm_dia) > 1e-6;

-- nombre: huella_datos
-- Huella (md5) del contenido de las tablas del ETL: debe ser igual antes y después de simular.
SELECT md5(string_agg(t::text, '|' ORDER BY t::text)) AS huella
FROM (SELECT * FROM resultados_destinos) t;
