"""
ampliar_modelo.py  ·  Prepara los datos del Reto ETL para su explotación analítica.

NO repite la extracción web ni cambia la regla de decisión: reutiliza los HTML/JSON
que el ETL ya guardó en data/ y los módulos de src/ del proyecto ETL para cargar en
PostgreSQL dos tablas adicionales (definidas en 02_modelo_analitico.sql):

  dim_destino    región, coordenadas, elevación, URL y descripción de cada destino
  clima_mensual  sumas mensuales de temperatura y lluvia por escenario y destino
                 (base y escenario_2 usan los JSON originales; escenario_1 usa la
                 COPIA modificada data/escenarios/clima_<destino>_escenario1.json)

Uso (con el entorno virtual del proyecto ETL, que ya tiene pandas, sqlalchemy, etc.):

    Windows:  ..\\proyecto_turismo_etl\\.venv\\Scripts\\python database\\ampliar_modelo.py --etl-dir ..\\proyecto_turismo_etl
    Linux/Mac: ../proyecto_turismo_etl/.venv/bin/python database/ampliar_modelo.py --etl-dir ../proyecto_turismo_etl

La conexión se toma del .env del proyecto ETL (PGHOST, PGPORT, PGDATABASE, PGUSER,
PGPASSWORD), igual que en el reto anterior. Es repetible: reemplaza lo cargado.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
NOMBRES_REGION = {"andes": "Andes", "costa": "Costa", "amazonia": "Amazonía", "amazoni": "Amazonía", "amazonas": "Amazonía",
                  "galapagos": "Galápagos", "portada": "Sin región"}
UMBRAL_DIA_LLUVIOSO_MM = 1.0   # mismo valor que transformacion.UMBRAL_DIA_LLUVIOSO_MM


def nombre_region(slug: str) -> str:
    slug = (slug or "").strip().lower()
    return NOMBRES_REGION.get(slug, slug.replace("-", " ").title() or "Sin región")


def clima_mensual_de_json(ruta: Path):
    """Agrupa el JSON diario de Open-Meteo por mes, devolviendo sumas y conteos."""
    import pandas as pd
    datos = json.loads(Path(ruta).read_text(encoding="utf-8"))
    d = datos["daily"]
    df = pd.DataFrame({
        "fecha": pd.to_datetime(d["time"]),
        "temp": pd.to_numeric(pd.Series(d["temperature_2m_mean"]), errors="coerce"),
        "lluvia": pd.to_numeric(pd.Series(d["precipitation_sum"]), errors="coerce"),
    })
    df["mes"] = df["fecha"].dt.to_period("M").dt.to_timestamp().dt.date
    g = df.groupby("mes")
    return pd.DataFrame({
        "temp_suma": g["temp"].sum(min_count=1).fillna(0.0),
        "n_dias_temp": g["temp"].count(),
        "precip_total_mm": g["lluvia"].sum(min_count=1).fillna(0.0),
        "n_dias_lluvia": g["lluvia"].count(),
        "dias_lluviosos": g["lluvia"].apply(lambda s: int((s >= UMBRAL_DIA_LLUVIOSO_MM).sum())),
    }).reset_index()


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--etl-dir", required=True, help="carpeta del proyecto ETL (la que contiene src/ y data/)")
    args = ap.parse_args()

    etl = Path(args.etl_dir).resolve()
    if not (etl / "src").is_dir() or not (etl / "data").is_dir():
        sys.exit(f"ERROR: {etl} no contiene src/ y data/. Ejecute antes el notebook del Reto ETL.")
    sys.path.insert(0, str(etl / "src"))

    import pandas as pd
    from sqlalchemy import text
    import carga_postgresql as cp
    import extraccion as ex
    import transformacion as tr

    engine = cp.crear_engine()
    with engine.begin() as conn:
        conn.exec_driver_sql((AQUI / "02_modelo_analitico.sql").read_text(encoding="utf-8"))
        escenarios = [r[0] for r in conn.execute(text("SELECT escenario_id FROM escenarios ORDER BY 1"))]
        ids_bd = {r[0] for r in conn.execute(text("SELECT DISTINCT destino_id FROM resultados_destinos"))}
    if not escenarios:
        sys.exit("ERROR: la tabla 'escenarios' está vacía. Ejecute primero el notebook del Reto ETL.")
    print("Escenarios en PostgreSQL:", escenarios)

    # 1) Reutiliza lo ya descargado (usar_cache=True: no vuelve a descargar lo existente)
    print("Leyendo HTML/JSON guardados por el ETL ...")
    ext = ex.ejecutar_extraccion(etl / "data", usar_cache=True)
    datos = tr.preparar_datos(ext["destinos_df"], ext["geo_df"], ext["clima_archivos"])
    integ = datos["integrado_df"]

    # 2) dim_destino
    dim = pd.DataFrame({
        "destino_id": integ["destino_id"],
        "nombre": integ["destino_nombre"],
        "region": integ["region"].map(nombre_region),
        "descripcion": integ.get("descripcion"),
        "url_fuente": integ.get("url_fuente"),
        "latitud": integ.get("latitud"),
        "longitud": integ.get("longitud"),
        "elevacion_m": integ.get("elevacion_m"),
        "elevacion_celda_m": integ.get("elevacion_celda_m"),
        "distancia_celda_km": integ.get("distancia_celda_km"),
        "fecha_inicio": pd.to_datetime(integ.get("fecha_inicio")).dt.date,
        "fecha_fin": pd.to_datetime(integ.get("fecha_fin")).dt.date,
    })
    faltan = ids_bd - set(dim["destino_id"])
    if faltan:
        print("AVISO: destinos en PostgreSQL sin ficha en data/html (quedarán como 'Sin región'):", sorted(faltan))
    dim = dim.astype(object).where(pd.notna(dim), None)

    # 3) clima_mensual por escenario
    filas_mes = []
    for esc in escenarios:
        archivos = dict(ext["clima_archivos"])
        marca = esc.replace("_", "")                   # 'escenario_1' -> 'escenario1'
        for copia in (etl / "data" / "escenarios").glob(f"clima_*_{marca}.json"):
            destino = copia.stem[len("clima_"):-len(f"_{marca}")]
            archivos[destino] = copia
            print(f"  {esc}: se usa la copia modificada {copia.name} para '{destino}'")
        for destino, ruta in archivos.items():
            m = clima_mensual_de_json(ruta)
            m.insert(0, "destino_id", destino)
            m.insert(0, "escenario_id", esc)
            filas_mes.append(m)
    mensual = pd.concat(filas_mes, ignore_index=True)

    with engine.begin() as conn:
        conn.execute(text("DELETE FROM clima_mensual"))
        conn.execute(text("DELETE FROM dim_destino"))
        conn.execute(text("""
            INSERT INTO dim_destino (destino_id, nombre, region, descripcion, url_fuente, latitud, longitud,
                elevacion_m, elevacion_celda_m, distancia_celda_km, fecha_inicio, fecha_fin)
            VALUES (:destino_id, :nombre, :region, :descripcion, :url_fuente, :latitud, :longitud,
                :elevacion_m, :elevacion_celda_m, :distancia_celda_km, :fecha_inicio, :fecha_fin)"""),
            dim.to_dict("records"))
        conn.execute(text("""
            INSERT INTO clima_mensual (escenario_id, destino_id, mes, temp_suma, n_dias_temp,
                precip_total_mm, n_dias_lluvia, dias_lluviosos)
            VALUES (:escenario_id, :destino_id, :mes, :temp_suma, :n_dias_temp,
                :precip_total_mm, :n_dias_lluvia, :dias_lluviosos)"""),
            [{k: (v.item() if hasattr(v, "item") else v) for k, v in r.items()} for r in mensual.to_dict("records")])

        # Control: el roll-up mensual debe reproducir los promedios anuales del ETL
        dif = conn.execute(text("""
            SELECT COUNT(*) FROM (
              SELECT c.escenario_id, c.destino_id,
                     SUM(c.temp_suma)/SUM(c.n_dias_temp) AS t, SUM(c.precip_total_mm)/SUM(c.n_dias_lluvia) AS p
              FROM clima_mensual c GROUP BY 1,2) m
            JOIN resultados_destinos r USING (escenario_id, destino_id)
            WHERE abs(m.t - r.temperatura_c) > 1e-6 OR abs(m.p - r.precipitacion_mm_dia) > 1e-6""")).scalar()

    print(f"dim_destino: {len(dim)} destinos | clima_mensual: {len(mensual)} filas")
    print("Control roll-up mensual = promedio anual del ETL:", "OK" if dif == 0 else f"{dif} DIFERENCIAS")
    if dif:
        sys.exit(1)


if __name__ == "__main__":
    main()
