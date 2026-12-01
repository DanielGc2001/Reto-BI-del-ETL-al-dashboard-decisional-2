"""
validar.py · Contrasta lo que muestra el dashboard (API) con consultas SQL independientes
(database/validaciones.sql) y escribe la evidencia en docs/validaciones.md.

Uso (con el backend en ejecución y el entorno virtual del backend activo):
    python scripts/validar.py                       # API en http://localhost:8000
    python scripts/validar.py --api http://localhost:8000
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ / "backend"))
from app.db import cerrar, todos  # noqa: E402  (misma conexión .env que el backend, solo lectura)

TOL = 1e-6
SQL = {}
contenido = (RAIZ / "database" / "validaciones.sql").read_text(encoding="utf-8")
partes = re.split(r"^-- nombre:\s*(\w+)\s*$", contenido, flags=re.MULTILINE)
for i in range(1, len(partes), 2):
    SQL[partes[i]] = partes[i + 1].strip().rstrip(";")

resultados: list[dict] = []


def api(ruta: str, params: dict | None = None, cuerpo: dict | None = None):
    url = f"{ARGS.api}/api{ruta}"
    if params:
        url += "?" + urllib.parse.urlencode(params, doseq=True)
    datos = json.dumps(cuerpo).encode() if cuerpo is not None else None
    req = urllib.request.Request(url, data=datos, headers={"Content-Type": "application/json"} if datos else {})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"{}")


def sql(nombre: str, **p):
    return todos(SQL[nombre], p)


def igual(a, b) -> bool:
    if a is None or b is None:
        return a is None and b is None
    if isinstance(a, (int, float)) or isinstance(b, (int, float)):
        return abs(float(a) - float(b)) <= TOL
    return a == b


def registrar(id_, condicion, esperado, observado, ok, evidencia):
    resultados.append({"id": id_, "condicion": condicion, "esperado": esperado, "observado": observado,
                       "ok": bool(ok), "evidencia": evidencia})
    print(f"[{'OK ' if ok else 'FALLA'}] {id_} {condicion}")


def fmt(v):
    if isinstance(v, float):
        return f"{v:.4f}"
    return str(v)


def validar_kpis(escenario, region=None, clase=None, prefijo="V"):
    params = {"escenario": escenario}
    if region:
        params["region"] = region
    if clase:
        params["clase"] = clase
    _, d = api("/dashboard", params)
    k = d["kpis"]
    s = sql("kpi_independiente", escenario=escenario, region=region, clase=clase)[0]
    filtro = f"escenario={escenario}" + (f", región={region}" if region else "") + (f", clase={clase}" if clase else "")
    pares = [
        ("KPI 1 · Destinos evaluados", s["evaluados"], k["evaluados"]),
        ("KPI 2 · Recomendados", s["recomendados"], k["recomendados"]),
        ("KPI 3 · Tasa de recomendación (%)", None if s["tasa_recomendacion"] is None else float(s["tasa_recomendacion"]),
         k["tasa_recomendacion"]),
        ("KPI 4 · Indicador medio", None if s["indicador_medio"] is None else float(s["indicador_medio"]), k["indicador_medio"]),
        ("KPI 6 · Destinos que superan la lluvia máxima", s["fallan_lluvia"], k["fallan_lluvia"]),
        ("KPI 6 · Destinos fuera del rango térmico", s["fallan_temp"], k["fallan_temp"]),
    ]
    for i, (nombre, esp, obs) in enumerate(pares, 1):
        ok = igual(esp, obs) if not isinstance(esp, float) else (obs is not None and abs(esp - obs) < 1e-4)
        registrar(f"{prefijo}.{i}", f"{nombre} ({filtro})", fmt(esp), fmt(obs), ok, "`kpi_independiente` vs `GET /api/dashboard`")
    return k


def main():
    print(f"Validando la API {ARGS.api} contra PostgreSQL ...\n")
    status, meta = api("/meta")
    if status != 200:
        sys.exit(f"La API no responde correctamente ({status}): {meta}")
    escenarios = [e["escenario_id"] for e in meta["escenarios"]]
    regiones = meta["regiones"]

    # --- 1. KPI sin filtros y con filtros (slice / dice) ---
    validar_kpis("base", prefijo="V1")
    reg = regiones[0] if regiones else None
    validar_kpis("escenario_1" if "escenario_1" in escenarios else "base", region=reg, prefijo="V2")
    con_acept = [r["region"] for r in todos(
        "SELECT region FROM v_resultados WHERE escenario_id='base' AND clasificacion='Aceptable' GROUP BY 1 ORDER BY COUNT(*) DESC")]
    validar_kpis("base", region=con_acept[0] if con_acept else None, clase="Aceptable", prefijo="V3")
    for esc in escenarios:
        if esc == "base":
            continue
        _, d = api("/dashboard", {"escenario": esc})
        s = sql("variacion_vs_base", escenario=esc)[0]
        registrar(f"V4.{esc}", f"KPI 5 · Variación de recomendados vs. base ({esc})", s["var_recomendados"],
                  d["kpis"]["var_recomendados"], s["var_recomendados"] == d["kpis"]["var_recomendados"],
                  "`variacion_vs_base` vs `GET /api/dashboard`")

    # --- 2. Escenarios coinciden con el ETL ---
    integ = sql("integridad_escenarios")
    filas = {r["escenario_id"]: (r["filas"], r["destinos"]) for r in integ}
    registrar("V5.1", "Los tres escenarios tienen el mismo número de filas y destinos distintos",
              "filas = destinos, iguales en todos", json.dumps(filas),
              len({v for v in filas.values()}) == 1 and all(a == b for a, b in filas.values()), "`integridad_escenarios`")
    if "escenario_1" in escenarios:
        dif1 = [r["destino_id"] for r in sql("diferencias_base_variante", variante="escenario_1")]
        _, c1 = api("/comparacion", {"variante": "escenario_1"})
        obs1 = sorted(x["destino_id"] for x in c1["destinos"] if x["cambio"] != "Sin cambio")
        registrar("V5.2", "E2 (cambio que altera): destinos afectados en el dashboard = diferencias en SQL (≥ 1)",
                  ", ".join(dif1) or "—", ", ".join(obs1) or "—", bool(dif1) and dif1 == obs1,
                  "`diferencias_base_variante('escenario_1')` vs `GET /api/comparacion`")
        entra = [x["nombre"] for x in c1["destinos"] if x["cambio"] in ("Entra", "Sale")]
        registrar("V5.3", "E2: al menos un destino entra o sale de «Recomendado» (la decisión cambia)",
                  "≥ 1", ", ".join(entra) or "ninguno", len(entra) >= 1, "`GET /api/comparacion` columna «cambio»")
    if "escenario_2" in escenarios:
        dif2 = sql("diferencias_base_variante", variante="escenario_2")
        _, c2 = api("/comparacion", {"variante": "escenario_2"})
        registrar("V5.4", "E3 (duplicado que conserva): 0 diferencias en SQL y en el dashboard",
                  "0 / 0", f"{len(dif2)} / {c2['afectados']}", len(dif2) == 0 and c2["afectados"] == 0,
                  "`diferencias_base_variante('escenario_2')` (= consulta `diferencias_escenario_2` del ETL)")

    # --- 3. Simulador ---
    huella_antes = sql("huella_datos")[0]["huella"]
    for esc in escenarios:
        e = next(x for x in meta["escenarios"] if x["escenario_id"] == esc)
        _, s = api("/simulacion", cuerpo={"escenario": esc, "temp_min": e["temp_min"], "temp_max": e["temp_max"],
                                          "lluvia_max": e["lluvia_max"], "peso_temp": e["peso_temp"]})
        distintos = [x["destino_id"] for x in s["destinos"] if x["clasificacion_orig"] != x["clasificacion_sim"]
                     or x["prioridad_orig"] != x["prioridad_sim"]
                     or not igual(x["indicador_orig"], x["indicador_sim"])]
        registrar(f"V6.{esc}", f"Simulador con los umbrales ORIGINALES reproduce lo almacenado por el ETL ({esc})",
                  "0 diferencias", f"{len(distintos)} diferencias", not distintos, "`POST /api/simulacion`")
    casos = [("base", 16.0, 27.0, 3.0, 0.5), ("base", 20.0, 24.0, 6.0, 0.7)]
    if "escenario_1" in escenarios:
        casos.append(("escenario_1", 15.0, 25.0, 2.5, 0.3))
    for n, (esc, tmin, tmax, lmax, pt) in enumerate(casos, 1):
        _, s = api("/simulacion", cuerpo={"escenario": esc, "temp_min": tmin, "temp_max": tmax, "lluvia_max": lmax, "peso_temp": pt})
        ref = {r["destino_id"]: r for r in sql("simulacion_independiente", escenario=esc, tmin=tmin, tmax=tmax, lmax=lmax, pt=pt)}
        mal = [x["destino_id"] for x in s["destinos"]
               if x["clasificacion_sim"] != ref[x["destino_id"]]["clase_sim"]
               or x["prioridad_sim"] != ref[x["destino_id"]]["prioridad_sim"]
               or not igual(x["indicador_sim"], ref[x["destino_id"]]["indicador_sim"])]
        rec_sql = sum(1 for r in ref.values() if r["clase_sim"] == "Recomendado")
        registrar(f"V7.{n}", f"Simulador vs SQL equivalente ({esc}: {tmin}–{tmax} °C, ≤ {lmax} mm/día, peso T {pt})",
                  f"{rec_sql} recomendados; 0 discrepancias",
                  f"{s['resumen']['sim']['Recomendado']} recomendados; {len(mal)} discrepancias",
                  not mal and rec_sql == s["resumen"]["sim"]["Recomendado"], "`simulacion_independiente` vs `POST /api/simulacion`")
    huella_despues = sql("huella_datos")[0]["huella"]
    registrar("V7.4", "Las simulaciones no modifican PostgreSQL (huella md5 antes = después)",
              huella_antes[:12] + "…", huella_despues[:12] + "…", huella_antes == huella_despues, "`huella_datos`")
    st, err = api("/simulacion", cuerpo={"escenario": "base", "temp_min": 26, "temp_max": 18, "lluvia_max": 4})
    registrar("V7.5", "Umbrales incoherentes (mín > máx) se rechazan con un mensaje", "HTTP 422", f"HTTP {st}: {err.get('detail')}",
              st == 422, "`POST /api/simulacion`")

    # --- 4. Filtros y visualizaciones ---
    por_region = {r["region"]: r["n"] for r in sql("filas_por_region", escenario="base")}
    for r, n in por_region.items():
        _, d = api("/dashboard", {"escenario": "base", "region": r})
        comp = sum(c["n"] for c in d["composicion"] if c["region"] == r)
        ok = len(d["destinos"]) == n and d["kpis"]["total"] == n and comp == n
        registrar(f"V8.{r}", f"Filtro región={r}: tabla, KPI y gráfico de composición muestran las mismas filas",
                  n, f"tabla {len(d['destinos'])} · KPI {d['kpis']['total']} · composición {comp}", ok, "`filas_por_region`")
    _, d = api("/dashboard", {"escenario": "base", "clase": "Recomendado"})
    registrar("V8.clase", "Filtro clase=Recomendado: todas las filas son «Recomendado»", "100 %",
              f"{sum(x['clasificacion'] == 'Recomendado' for x in d['destinos'])}/{len(d['destinos'])}",
              all(x["clasificacion"] == "Recomendado" for x in d["destinos"]), "`GET /api/dashboard?clase=Recomendado`")
    diferencias = sql("rollup_mensual_vs_anual")[0]["diferencias"]
    registrar("V8.rollup", "Roll-up mes → año de clima_mensual = promedio anual del ETL", 0, diferencias, diferencias == 0,
              "`rollup_mensual_vs_anual`")

    # --- 5. Selección sin resultados ---
    st, d = api("/dashboard", {"escenario": "base", "q": "zzz-no-existe"})
    registrar("V9.1", "Selección sin resultados: la API responde 200 con 0 filas y KPI vacíos (la interfaz muestra «∅ Ningún destino…»)",
              "HTTP 200 · 0 filas · indicador medio nulo", f"HTTP {st} · {len(d['destinos'])} filas · indicador medio {d['kpis']['indicador_medio']}",
              st == 200 and not d["destinos"] and d["kpis"]["indicador_medio"] is None, "`GET /api/dashboard?q=zzz-no-existe`")
    st, _ = api("/destinos/no-existe")
    registrar("V9.2", "Destino inexistente devuelve 404 controlado", "HTTP 404", f"HTTP {st}", st == 404, "`GET /api/destinos/no-existe`")

    escribir_md()
    cerrar()
    fallas = [r for r in resultados if not r["ok"]]
    print(f"\n{len(resultados) - len(fallas)}/{len(resultados)} verificaciones correctas. Evidencia: docs/validaciones.md")
    sys.exit(1 if fallas else 0)


def escribir_md():
    ok = sum(r["ok"] for r in resultados)
    lineas = [
        "# Validación de resultados",
        "",
        f"Generado automáticamente por `scripts/validar.py` el {datetime.now():%Y-%m-%d %H:%M}. "
        f"Resultado: **{ok} de {len(resultados)} verificaciones correctas**.",
        "",
        "Cada fila compara lo que entrega la API del dashboard (lo que ve el usuario) con una consulta SQL "
        "**independiente** de `database/validaciones.sql`, escrita directamente sobre las tablas y sin usar "
        "las vistas ni el código del backend. Tolerancia numérica: 1e-6 (1e-4 para porcentajes redondeados).",
        "",
        "| ID | Condición evaluada | Resultado esperado (SQL) | Resultado observado (dashboard/API) | Estado | Evidencia |",
        "|---|---|---|---|---|---|",
    ]
    for r in resultados:
        lineas.append(f"| {r['id']} | {r['condicion']} | {r['esperado']} | {r['observado']} | "
                      f"{'✅ Correcto' if r['ok'] else '❌ Falla'} | {r['evidencia']} |")
    lineas += [
        "",
        "## Verificación visual (capturas)",
        "",
        "| Comprobación | Evidencia |",
        "|---|---|",
        "| Vista general con KPI, gráficos y escenario activo | `screenshots/01_vista_general.png` |",
        "| Filtros E2 + región: KPI, ranking y dispersión se actualizan | `screenshots/02_filtros_e2_costa.png` |",
        "| Comparación E2 (entra/sale/cambia) y E3 (0 diferencias) | `screenshots/03_escenarios_e2.png`, `screenshots/03_escenarios_e3.png` |",
        "| Simulador con umbrales modificados | `screenshots/04_simulador.png` |",
        "| Drill-down a un destino | `screenshots/05_detalle_destino.png` |",
        "| Selección sin resultados | `screenshots/07_sin_resultados.png` |",
        "",
        "## Cómo repetir la validación",
        "",
        "```bash",
        "# con el backend en ejecución (uvicorn) y el entorno virtual del backend activo",
        "python scripts/validar.py",
        "```",
        "Las consultas pueden ejecutarse también a mano en psql/pgAdmin: `database/validaciones.sql`.",
    ]
    (RAIZ / "docs" / "validaciones.md").write_text("\n".join(lineas) + "\n", encoding="utf-8")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--api", default="http://localhost:8000")
    ARGS = ap.parse_args()
    main()
