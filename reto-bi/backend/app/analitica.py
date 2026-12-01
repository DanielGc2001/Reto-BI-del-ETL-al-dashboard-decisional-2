"""
Capa de procesamiento analítico: consultas, agregaciones, KPI, comparación de
escenarios, simulador y hallazgos. TODO se calcula en PostgreSQL con consultas
parametrizadas (nunca se concatena texto del usuario en el SQL).

Tablas / vistas utilizadas:
  escenarios, resultados_destinos      (Reto ETL)
  dim_destino, clima_mensual            (modelo analítico, database/02_modelo_analitico.sql)
  v_resultados, v_clima_mensual         (vistas del modelo analítico)
"""
from __future__ import annotations

from dataclasses import dataclass, field

from .db import todos, uno

ESCENARIO_BASE = "base"

# Etiquetas de negocio de los escenarios del Reto ETL.
# (En el ETL: escenario_1 = cambio que ALTERA; escenario_2 = ficha duplicada que CONSERVA.)
ETIQUETAS = {
    "base": {"corta": "E1 · Base", "tipo": "base",
             "texto": "Fuentes originales y regla de decisión inicial."},
    "escenario_1": {"corta": "E2 · Cambio que altera", "tipo": "altera",
                    "texto": "Se modificó el clima de un destino en una copia del JSON: la decisión cambia."},
    "escenario_2": {"corta": "E3 · Duplicado que conserva", "tipo": "conserva",
                    "texto": "Se duplicó una ficha del portal en una copia del HTML: tras la limpieza, la decisión no cambia."},
}
CLASES = ["Recomendado", "Aceptable", "No recomendado", "Sin datos"]


@dataclass
class Filtros:
    escenario: str = ESCENARIO_BASE
    regiones: list[str] = field(default_factory=list)
    clases: list[str] = field(default_factory=list)
    q: str = ""

    def where(self, alias: str = "", con_clase: bool = True, con_escenario: bool = True) -> tuple[str, dict]:
        """WHERE parametrizado común a todas las consultas (slice = escenario; dice = región, clase, texto)."""
        a = f"{alias}." if alias else ""
        partes, params = ["TRUE"], {}
        if con_escenario:
            partes.append(f"{a}escenario_id = %(escenario)s")
            params["escenario"] = self.escenario
        if self.regiones:
            partes.append(f"{a}region = ANY(%(regiones)s)")
            params["regiones"] = self.regiones
        if self.clases and con_clase:
            partes.append(f"{a}clasificacion = ANY(%(clases)s)")
            params["clases"] = self.clases
        if self.q.strip():
            partes.append(f"({a}nombre ILIKE %(q)s OR {a}destino_id ILIKE %(q)s)")
            params["q"] = f"%{self.q.strip()}%"
        return " AND ".join(partes), params


def etiqueta(escenario_id: str, descripcion: str = "") -> dict:
    e = ETIQUETAS.get(escenario_id)
    if e:
        return e
    return {"corta": escenario_id, "tipo": "otro", "texto": descripcion}


# ---------------------------------------------------------------------------
# META: escenarios, regiones, periodo, última actualización
# ---------------------------------------------------------------------------
def meta() -> dict:
    escenarios = todos("""
        SELECT e.escenario_id, e.descripcion, e.temp_min, e.temp_max, e.lluvia_max,
               e.peso_temp, e.peso_lluvia, e.fecha_carga,
               COUNT(r.destino_id) AS filas, COUNT(DISTINCT r.destino_id) AS destinos
        FROM escenarios e LEFT JOIN resultados_destinos r USING (escenario_id)
        GROUP BY e.escenario_id ORDER BY e.escenario_id""")
    for e in escenarios:
        e.update(etiqueta(e["escenario_id"], e["descripcion"]))
    regiones = [r["region"] for r in todos(
        "SELECT DISTINCT region FROM v_resultados ORDER BY region")]
    info = uno("""
        SELECT (SELECT MAX(fecha_carga) FROM escenarios) AS ultima_actualizacion,
               (SELECT MIN(fecha_inicio) FROM dim_destino) AS periodo_inicio,
               (SELECT MAX(fecha_fin) FROM dim_destino) AS periodo_fin,
               (SELECT COUNT(*) FROM dim_destino) AS n_dim_destino,
               (SELECT COUNT(*) FROM clima_mensual) AS n_clima_mensual,
               (SELECT MIN(temperatura_c) FROM resultados_destinos) AS temp_min_obs,
               (SELECT MAX(temperatura_c) FROM resultados_destinos) AS temp_max_obs,
               (SELECT MAX(precipitacion_mm_dia) FROM resultados_destinos) AS lluvia_max_obs""")
    return {"escenarios": escenarios, "regiones": regiones, "clases": CLASES,
            "modelo_analitico": bool(info["n_dim_destino"]), **info}


# ---------------------------------------------------------------------------
# DASHBOARD: KPI + filas de detalle + composición
# ---------------------------------------------------------------------------
SQL_KPI = """
    SELECT COUNT(*)                                                         AS total,
           COUNT(*) FILTER (WHERE prioridad IS NOT NULL)                    AS evaluados,
           COUNT(*) FILTER (WHERE clasificacion = 'Recomendado')            AS recomendados,
           COUNT(*) FILTER (WHERE clasificacion = 'Aceptable')              AS aceptables,
           COUNT(*) FILTER (WHERE clasificacion = 'No recomendado')         AS no_recomendados,
           COUNT(*) FILTER (WHERE clasificacion = 'Sin datos')              AS sin_datos,
           AVG(indicador)                                                   AS indicador_medio,
           COUNT(*) FILTER (WHERE prioridad IS NOT NULL AND NOT temp_ok)    AS fallan_temp,
           COUNT(*) FILTER (WHERE prioridad IS NOT NULL AND NOT lluvia_ok)  AS fallan_lluvia
    FROM v_resultados WHERE {where}"""


def _kpis(f: Filtros) -> dict:
    w, p = f.where()
    k = uno(SQL_KPI.format(where=w), p)
    k["tasa_recomendacion"] = (100.0 * k["recomendados"] / k["evaluados"]) if k["evaluados"] else None
    # Variación vs. base con los MISMOS filtros (los escenarios no se suman: se comparan)
    fb = Filtros(ESCENARIO_BASE, f.regiones, f.clases, f.q)
    wb, pb = fb.where()
    b = uno(SQL_KPI.format(where=wb), pb)
    k["base_recomendados"] = b["recomendados"]
    k["base_indicador_medio"] = b["indicador_medio"]
    k["var_recomendados"] = k["recomendados"] - b["recomendados"]
    k["var_indicador_medio"] = (None if k["indicador_medio"] is None or b["indicador_medio"] is None
                                else k["indicador_medio"] - b["indicador_medio"])
    return k


def dashboard(f: Filtros) -> dict:
    w, p = f.where("v")
    filas = todos(f"""
        SELECT v.destino_id, v.nombre, v.region, v.temperatura_c, v.precipitacion_mm_dia,
               v.indicador, v.clasificacion, v.prioridad, v.temp_ok, v.lluvia_ok,
               v.brecha_temp_c, v.brecha_lluvia_mm,
               b.indicador AS indicador_base, b.prioridad AS prioridad_base,
               b.clasificacion AS clasificacion_base
        FROM v_resultados v
        LEFT JOIN resultados_destinos b ON b.destino_id = v.destino_id AND b.escenario_id = 'base'
        WHERE {w}
        ORDER BY v.prioridad NULLS LAST, v.destino_id""", p)
    # La composición ignora el filtro de región para mostrar todas las regiones
    # (la seleccionada se resalta): es el punto de partida del drill-down región → destino.
    wc, pc = Filtros(f.escenario, [], f.clases, f.q).where()
    composicion = todos(f"""
        SELECT region, clasificacion, COUNT(*) AS n
        FROM v_resultados WHERE {wc}
        GROUP BY region, clasificacion ORDER BY region""", pc)
    umbrales = uno("""SELECT temp_min, temp_max, lluvia_max, peso_temp, peso_lluvia
                      FROM escenarios WHERE escenario_id = %(e)s""", {"e": f.escenario})
    return {"kpis": _kpis(f), "destinos": filas, "composicion": composicion, "umbrales": umbrales}


# ---------------------------------------------------------------------------
# TENDENCIA MENSUAL (drill-down / roll-up temporal: año → trimestre → mes)
# ---------------------------------------------------------------------------
GRANOS = {"anio": "year", "trimestre": "quarter", "mes": "month"}


def tendencia(f: Filtros, grano: str = "mes", destino: str | None = None) -> dict:
    trunc = GRANOS.get(grano, "month")
    w, p = f.where("v")
    p["trunc"] = trunc
    extra = ""
    if destino:
        extra = " AND v.destino_id = %(destino)s"
        p["destino"] = destino
    filas = todos(f"""
        SELECT date_trunc(%(trunc)s, c.mes)::date                    AS periodo,
               SUM(c.temp_suma) / NULLIF(SUM(c.n_dias_temp), 0)       AS temp_media_c,
               SUM(c.precip_total_mm) / NULLIF(SUM(c.n_dias_lluvia), 0) AS precip_media_mm_dia,
               SUM(c.dias_lluviosos)::float / NULLIF(COUNT(DISTINCT c.destino_id), 0) AS dias_lluviosos_prom,
               COUNT(DISTINCT c.destino_id)                           AS destinos,
               COUNT(DISTINCT c.mes)                                  AS meses
        FROM clima_mensual c
        JOIN v_resultados v ON v.escenario_id = c.escenario_id AND v.destino_id = c.destino_id
        WHERE {w}{extra}
        GROUP BY 1 ORDER BY 1""", p)
    return {"grano": grano, "serie": filas}


# ---------------------------------------------------------------------------
# DETALLE DE UN DESTINO
# ---------------------------------------------------------------------------
def detalle_destino(destino_id: str, escenario: str) -> dict | None:
    dim = uno("SELECT * FROM dim_destino WHERE destino_id = %(d)s", {"d": destino_id})
    res = todos("""
        SELECT escenario_id, nombre, region, temperatura_c, precipitacion_mm_dia, indicador,
               clasificacion, prioridad, temp_ok, lluvia_ok, brecha_temp_c, brecha_lluvia_mm,
               temp_min, temp_max, lluvia_max, peso_temp, peso_lluvia
        FROM v_resultados WHERE destino_id = %(d)s ORDER BY escenario_id""", {"d": destino_id})
    if not res:
        return None
    for r in res:
        r.update(etiqueta(r["escenario_id"]))
    mensual = todos("""
        SELECT mes AS periodo, temp_media_c, precip_media_mm_dia, dias_lluviosos
        FROM v_clima_mensual WHERE destino_id = %(d)s AND escenario_id = %(e)s ORDER BY mes""",
                    {"d": destino_id, "e": escenario})
    return {"destino_id": destino_id, "dimension": dim, "escenarios": res, "mensual": mensual}


# ---------------------------------------------------------------------------
# COMPARACIÓN DE ESCENARIOS
# ---------------------------------------------------------------------------
def comparacion(variante: str, f: Filtros) -> dict:
    # Filtros de región / búsqueda (no de clase: la clase es justamente lo que cambia)
    w_sin_esc, params = f.where(con_clase=False, con_escenario=False)

    resumen = todos(f"""
        SELECT escenario_id,
               COUNT(*) AS filas, COUNT(DISTINCT destino_id) AS destinos,
               COUNT(*) FILTER (WHERE clasificacion = 'Recomendado')    AS recomendados,
               COUNT(*) FILTER (WHERE clasificacion = 'Aceptable')      AS aceptables,
               COUNT(*) FILTER (WHERE clasificacion = 'No recomendado') AS no_recomendados,
               COUNT(*) FILTER (WHERE clasificacion = 'Sin datos')      AS sin_datos,
               AVG(indicador) AS indicador_medio
        FROM v_resultados WHERE {w_sin_esc}
        GROUP BY escenario_id ORDER BY escenario_id""", params)
    for r in resumen:
        r.update(etiqueta(r["escenario_id"]))

    w_b, params_b = f.where("b", con_clase=False, con_escenario=False)
    params_c = {**params_b, "variante": variante}
    filas = todos(f"""
        SELECT b.destino_id, b.nombre, b.region,
               b.temperatura_c AS temp_base,          v.temperatura_c AS temp_var,
               b.precipitacion_mm_dia AS lluvia_base, v.precipitacion_mm_dia AS lluvia_var,
               b.indicador AS indicador_base,         v.indicador AS indicador_var,
               b.clasificacion AS clase_base,         v.clasificacion AS clase_var,
               b.prioridad AS prioridad_base,         v.prioridad AS prioridad_var,
               v.indicador - b.indicador              AS delta_indicador,
               v.temperatura_c - b.temperatura_c      AS delta_temp,
               v.precipitacion_mm_dia - b.precipitacion_mm_dia AS delta_lluvia,
               CASE
                 WHEN v.destino_id IS NULL THEN 'Solo en base'
                 WHEN b.clasificacion <> 'Recomendado' AND v.clasificacion = 'Recomendado' THEN 'Entra'
                 WHEN b.clasificacion = 'Recomendado' AND v.clasificacion <> 'Recomendado' THEN 'Sale'
                 WHEN b.clasificacion IS DISTINCT FROM v.clasificacion THEN 'Cambia clase'
                 WHEN b.prioridad IS DISTINCT FROM v.prioridad THEN 'Cambia posición'
                 WHEN b.indicador IS DISTINCT FROM v.indicador
                   OR b.temperatura_c IS DISTINCT FROM v.temperatura_c
                   OR b.precipitacion_mm_dia IS DISTINCT FROM v.precipitacion_mm_dia THEN 'Cambia valor'
                 ELSE 'Sin cambio'
               END AS cambio
        FROM v_resultados b
        LEFT JOIN v_resultados v ON v.destino_id = b.destino_id AND v.escenario_id = %(variante)s
        WHERE b.escenario_id = 'base' AND {w_b}
        ORDER BY (CASE WHEN b.prioridad IS DISTINCT FROM v.prioridad
                         OR b.indicador IS DISTINCT FROM v.indicador THEN 0 ELSE 1 END),
                 v.prioridad NULLS LAST, b.destino_id""", params_c)
    # destinos que aparezcan SOLO en la variante (no debería ocurrir)
    solo_var = todos("""
        SELECT v.destino_id FROM resultados_destinos v
        WHERE v.escenario_id = %(variante)s AND NOT EXISTS (
            SELECT 1 FROM resultados_destinos b WHERE b.escenario_id = 'base' AND b.destino_id = v.destino_id)""",
                     {"variante": variante})
    afectados = [x for x in filas if x["cambio"] != "Sin cambio"]
    conteo = {}
    for x in afectados:
        conteo[x["cambio"]] = conteo.get(x["cambio"], 0) + 1
    return {"variante": variante, "etiqueta": etiqueta(variante), "resumen": resumen,
            "destinos": filas, "afectados": len(afectados), "conteo_cambios": conteo,
            "solo_en_variante": [x["destino_id"] for x in solo_var]}


# ---------------------------------------------------------------------------
# SIMULADOR (no escribe en la base: los umbrales son parámetros de la consulta)
# ---------------------------------------------------------------------------
SQL_SIMULACION = """
WITH src AS (
    SELECT r.escenario_id, r.destino_id, r.nombre, COALESCE(d.region, 'Sin región') AS region,
           r.temperatura_c, r.precipitacion_mm_dia, r.indicador, r.clasificacion, r.prioridad,
           (r.clasificacion = 'Sin datos') AS sin_datos
    FROM resultados_destinos r
    LEFT JOIN dim_destino d ON d.destino_id = r.destino_id
    WHERE r.escenario_id = %(escenario)s
),
calc AS (
    SELECT s.*,
           CASE WHEN s.sin_datos THEN NULL ELSE
             LEAST(1.0, GREATEST(0.0, 1 - abs(s.temperatura_c - (%(tmin)s + %(tmax)s) / 2.0)
                                        / (%(tmax)s - %(tmin)s))) END              AS puntaje_temp_sim,
           CASE WHEN s.sin_datos THEN NULL ELSE
             LEAST(1.0, GREATEST(0.0, 1 - s.precipitacion_mm_dia / (2 * %(lmax)s))) END AS puntaje_lluvia_sim,
           (NOT s.sin_datos AND s.temperatura_c BETWEEN %(tmin)s AND %(tmax)s)  AS temp_ok_sim,
           (NOT s.sin_datos AND s.precipitacion_mm_dia <= %(lmax)s)              AS lluvia_ok_sim
    FROM src s
),
regla AS (
    SELECT c.*,
           100 * (%(pt)s * c.puntaje_temp_sim + %(pl)s * c.puntaje_lluvia_sim) AS indicador_sim,
           CASE WHEN c.sin_datos THEN 'Sin datos'
                WHEN c.temp_ok_sim AND c.lluvia_ok_sim THEN 'Recomendado'
                WHEN c.temp_ok_sim OR  c.lluvia_ok_sim THEN 'Aceptable'
                ELSE 'No recomendado' END AS clasificacion_sim
    FROM calc c
),
ranking AS (   -- prioridad sobre TODO el escenario (igual que el ETL), antes de filtrar
    SELECT r.*,
           CASE WHEN r.sin_datos THEN NULL ELSE
             ROW_NUMBER() OVER (PARTITION BY r.sin_datos ORDER BY r.indicador_sim DESC, r.destino_id) END
             AS prioridad_sim
    FROM regla r
)
SELECT destino_id, nombre, region, temperatura_c, precipitacion_mm_dia,
       indicador AS indicador_orig, clasificacion AS clasificacion_orig, prioridad AS prioridad_orig,
       indicador_sim, clasificacion_sim, prioridad_sim, temp_ok_sim, lluvia_ok_sim,
       CASE WHEN clasificacion <> 'Recomendado' AND clasificacion_sim = 'Recomendado' THEN 'Entra'
            WHEN clasificacion = 'Recomendado' AND clasificacion_sim <> 'Recomendado' THEN 'Sale'
            WHEN clasificacion <> clasificacion_sim THEN 'Cambia clase'
            WHEN prioridad IS DISTINCT FROM prioridad_sim THEN 'Cambia posición'
            ELSE 'Sin cambio' END AS cambio
FROM ranking
WHERE {where}
ORDER BY prioridad_sim NULLS LAST, destino_id
"""


def simular(f: Filtros, tmin: float, tmax: float, lmax: float, peso_temp: float) -> dict:
    if not tmin < tmax:
        raise ValueError("La temperatura mínima debe ser menor que la máxima.")
    if lmax <= 0:
        raise ValueError("La lluvia máxima debe ser positiva.")
    if not 0 <= peso_temp <= 1:
        raise ValueError("El peso de la temperatura debe estar entre 0 y 1.")
    orig = uno("SELECT temp_min, temp_max, lluvia_max, peso_temp, peso_lluvia FROM escenarios "
               "WHERE escenario_id = %(e)s", {"e": f.escenario})
    if not orig:
        raise LookupError(f"No existe el escenario '{f.escenario}'.")
    w, p = f.where(con_clase=False, con_escenario=False)
    params = {**p, "escenario": f.escenario, "tmin": float(tmin), "tmax": float(tmax), "lmax": float(lmax),
              "pt": float(peso_temp), "pl": 1.0 - float(peso_temp)}
    filas = todos(SQL_SIMULACION.format(where=w), params)

    def contar(col, clase):
        return sum(1 for x in filas if x[col] == clase)

    def media(col):
        v = [x[col] for x in filas if x[col] is not None]
        return sum(v) / len(v) if v else None

    resumen = {
        "orig": {c: contar("clasificacion_orig", c) for c in CLASES} | {"indicador_medio": media("indicador_orig")},
        "sim": {c: contar("clasificacion_sim", c) for c in CLASES} | {"indicador_medio": media("indicador_sim")},
        "entran": [x["nombre"] for x in filas if x["cambio"] == "Entra"],
        "salen": [x["nombre"] for x in filas if x["cambio"] == "Sale"],
        "cambian_clase": sum(1 for x in filas if x["cambio"] != "Sin cambio" and x["clasificacion_orig"] != x["clasificacion_sim"]),
        "cambian_posicion": sum(1 for x in filas if x["prioridad_orig"] != x["prioridad_sim"]),
    }
    return {"parametros": {"temp_min": tmin, "temp_max": tmax, "lluvia_max": lmax,
                           "peso_temp": peso_temp, "peso_lluvia": 1 - peso_temp},
            "originales": orig, "resumen": resumen, "destinos": filas}


# ---------------------------------------------------------------------------
# HALLAZGOS automáticos (señales descriptivas, sin atribuir causalidad)
# ---------------------------------------------------------------------------
def hallazgos(escenario: str = ESCENARIO_BASE) -> list[dict]:
    out: list[dict] = []
    u = uno("SELECT * FROM escenarios WHERE escenario_id = %(e)s", {"e": escenario})
    if not u:
        return out
    k = uno(SQL_KPI.format(where="escenario_id = %(e)s"), {"e": escenario})
    if k["evaluados"]:
        dominante = "lluvia" if k["fallan_lluvia"] > k["fallan_temp"] else "temperatura"
        out.append({
            "id": "restriccion", "nivel": "atencion",
            "titulo": f"La {dominante} es la condición que más destinos incumplen",
            "texto": (f"De {k['evaluados']} destinos evaluados, {k['fallan_lluvia']} superan la lluvia máxima "
                      f"({u['lluvia_max']:g} mm/día) y {k['fallan_temp']} quedan fuera del rango "
                      f"{u['temp_min']:g}–{u['temp_max']:g} °C. Solo {k['recomendados']} cumplen ambas."),
            "evidencia": "KPI «Principal restricción» y gráfico de dispersión temperatura × lluvia",
            "valores": {"evaluados": k["evaluados"], "fallan_lluvia": k["fallan_lluvia"],
                        "fallan_temp": k["fallan_temp"], "recomendados": k["recomendados"]},
        })
    reg = todos("""
        SELECT region, COUNT(*) FILTER (WHERE prioridad IS NOT NULL) AS evaluados,
               COUNT(*) FILTER (WHERE clasificacion = 'Recomendado') AS rec, AVG(indicador) AS ind
        FROM v_resultados WHERE escenario_id = %(e)s GROUP BY region
        HAVING COUNT(*) FILTER (WHERE prioridad IS NOT NULL) > 0
        ORDER BY COUNT(*) FILTER (WHERE clasificacion = 'Recomendado')::float
                 / COUNT(*) FILTER (WHERE prioridad IS NOT NULL) DESC, AVG(indicador) DESC""", {"e": escenario})
    if len(reg) >= 2:
        a, z = reg[0], reg[-1]
        out.append({
            "id": "regiones", "nivel": "info",
            "titulo": f"{a['region']} concentra la mayor proporción de destinos recomendados",
            "texto": (f"{a['region']}: {a['rec']} de {a['evaluados']} recomendados "
                      f"({100 * a['rec'] / a['evaluados']:.0f} %, indicador medio {a['ind']:.1f}). "
                      f"{z['region']}: {z['rec']} de {z['evaluados']} "
                      f"({100 * z['rec'] / z['evaluados']:.0f} %, indicador medio {z['ind']:.1f})."),
            "evidencia": "Gráfico «Composición por región» (roll-up destino → región)",
            "valores": {r["region"]: {"recomendados": r["rec"], "evaluados": r["evaluados"],
                                      "indicador_medio": round(r["ind"], 2)} for r in reg},
        })
    cerca = todos("""
        SELECT nombre, brecha_temp_c, brecha_lluvia_mm, indicador FROM v_resultados
        WHERE escenario_id = %(e)s AND clasificacion = 'Aceptable'
          AND ((NOT temp_ok AND brecha_temp_c <= 1.0) OR (NOT lluvia_ok AND brecha_lluvia_mm <= 0.5))
        ORDER BY indicador DESC""", {"e": escenario})
    if cerca:
        out.append({
            "id": "frontera", "nivel": "oportunidad",
            "titulo": f"{len(cerca)} destino(s) «Aceptable» están a menos de 1 °C o 0,5 mm/día del umbral",
            "texto": ("Una variación pequeña en los datos o en los umbrales los convertiría en «Recomendado»: "
                      + ", ".join(f"{c['nombre']} (brecha {c['brecha_temp_c']:.2f} °C / {c['brecha_lluvia_mm']:.2f} mm)"
                                  for c in cerca[:5]) + ". Su clasificación es sensible al umbral."),
            "evidencia": "Simulador de decisiones y columna «Brecha» de la tabla de detalle",
            "valores": {c["nombre"]: {"brecha_temp_c": round(c["brecha_temp_c"], 3),
                                      "brecha_lluvia_mm": round(c["brecha_lluvia_mm"], 3)} for c in cerca},
        })
    est = todos("""
        SELECT v.nombre, COUNT(*) FILTER (WHERE m.precip_media_mm_dia > v.lluvia_max) AS meses_lluviosos,
               MAX(m.precip_media_mm_dia) AS pico, (ARRAY_AGG(m.mes ORDER BY m.precip_media_mm_dia DESC))[1] AS mes_pico
        FROM v_resultados v JOIN v_clima_mensual m USING (escenario_id, destino_id)
        WHERE v.escenario_id = %(e)s AND v.clasificacion = 'Recomendado'
        GROUP BY v.nombre HAVING COUNT(*) FILTER (WHERE m.precip_media_mm_dia > v.lluvia_max) > 0
        ORDER BY 2 DESC, 3 DESC""", {"e": escenario})
    if est:
        out.append({
            "id": "estacionalidad", "nivel": "atencion",
            "titulo": f"{len(est)} destino(s) recomendados tienen meses que superan la lluvia máxima",
            "texto": ("El promedio anual oculta la estacionalidad: "
                      + "; ".join(f"{e['nombre']} supera {u['lluvia_max']:g} mm/día en {e['meses_lluviosos']} mes(es), "
                                  f"pico {e['pico']:.1f} mm/día en {e['mes_pico']:%m/%Y}" for e in est[:4]) + "."),
            "evidencia": "Gráfico «Estacionalidad mensual» (drill-down año → mes) en el detalle del destino",
            "valores": {e["nombre"]: {"meses_sobre_umbral": e["meses_lluviosos"], "pico_mm_dia": round(e["pico"], 2)}
                        for e in est},
        })
    for var in ("escenario_1", "escenario_2"):
        c = uno("""
            SELECT COUNT(*) FILTER (WHERE b.clasificacion IS DISTINCT FROM v.clasificacion
                                     OR b.prioridad IS DISTINCT FROM v.prioridad
                                     OR b.indicador IS DISTINCT FROM v.indicador) AS difs,
                   COUNT(*) AS n
            FROM resultados_destinos b JOIN resultados_destinos v
              ON v.destino_id = b.destino_id AND v.escenario_id = %(v)s
            WHERE b.escenario_id = 'base'""", {"v": var})
        if c and c["n"]:
            et = etiqueta(var)
            out.append({
                "id": var, "nivel": "info",
                "titulo": f"{et['corta']}: {c['difs']} destino(s) con diferencias frente a la base",
                "texto": et["texto"] + (" Las diferencias se detallan en la sección de comparación." if c["difs"]
                                        else " Indicador, clasificación y prioridad son idénticos en los "
                                             f"{c['n']} destinos."),
                "evidencia": "Sección «Comparación de escenarios»",
                "valores": {"destinos_con_diferencias": c["difs"], "destinos": c["n"]},
            })
    return out
