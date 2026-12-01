"""
generar_hallazgos.py · Escribe docs/hallazgos.md con los hallazgos calculados por la API
sobre SUS datos reales (escenario base, sin filtros) y la acción recomendada.

Uso (con el backend en ejecución):   python scripts/generar_hallazgos.py [--api http://localhost:8000]
Después revise y complete con sus palabras las secciones marcadas con ✍️.
"""
import argparse
import json
import urllib.request
from datetime import datetime
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]


def get(api, ruta):
    with urllib.request.urlopen(f"{api}/api{ruta}", timeout=30) as r:
        return json.loads(r.read())


def main(api):
    meta = get(api, "/meta")
    base = next(e for e in meta["escenarios"] if e["escenario_id"] == "base")
    dash = get(api, "/dashboard?escenario=base")
    hall = get(api, "/hallazgos?escenario=base")
    k = dash["kpis"]
    top = [d for d in dash["destinos"] if d["clasificacion"] == "Recomendado"][:3]
    periodo = f"{meta.get('periodo_inicio')} a {meta.get('periodo_fin')}"

    L = ["# Hallazgos analíticos y acción recomendada", "",
         f"Generado el {datetime.now():%Y-%m-%d %H:%M} con `scripts/generar_hallazgos.py` a partir de los datos de PostgreSQL.",
         f"**Escenario:** E1 · Base · **Filtros:** ninguno (todo el escenario) · **Periodo climático:** {periodo} · "
         f"**Umbrales:** {base['temp_min']:g}–{base['temp_max']:g} °C y ≤ {base['lluvia_max']:g} mm/día.", "",
         f"Resumen: {k['recomendados']} de {k['evaluados']} destinos evaluados son «Recomendado» "
         f"(tasa {k['tasa_recomendacion']:.1f} %, indicador medio {k['indicador_medio']:.1f}/100).", ""]
    for i, h in enumerate(hall, 1):
        L += [f"## Hallazgo {i}. {h['titulo']}", "",
              f"- **Situación observada:** {h['texto']}",
              f"- **Indicador o visualización que lo sustenta:** {h['evidencia']}.",
              "- **Valores numéricos:**", "", "```json", json.dumps(h["valores"], ensure_ascii=False, indent=2), "```", "",
              "- **Escenario y filtros:** E1 · Base, sin filtros (salvo que el hallazgo indique otra variante).",
              "- **Limitaciones:** promedio de un año de reanálisis ERA5 (malla ~25 km, puede no representar el punto exacto "
              "en zonas de montaña); umbrales definidos por el analista; análisis descriptivo, sin relación causal.",
              "- ✍️ **Interpretación propia:** _(complete con 1–2 frases)_", ""]
    nombres = ", ".join(d["nombre"] for d in top) or "—"
    L += ["## Acción recomendada", "",
          f"- **Qué:** concentrar la promoción de la próxima temporada en los destinos «Recomendado» de mayor prioridad "
          f"({nombres}) y, para los destinos recomendados con meses lluviosos, comunicar la ventana de visita en vez de "
          "promoverlos todo el año. Revisar con el simulador los destinos «Aceptable» cercanos al umbral antes de descartarlos.",
          "- **Quién:** equipo de planificación y promoción turística (agencia u operador, o Dirección de Promoción).",
          f"- **Evidencia:** KPI Recomendados = {k['recomendados']}, tasa {k['tasa_recomendacion']:.1f} %, principal restricción "
          f"(lluvia: {k['fallan_lluvia']} destinos, temperatura: {k['fallan_temp']}); ranking por indicador; estacionalidad mensual; "
          "comparación de escenarios (la decisión cambia con E2 y se conserva con E3).",
          "- **Precaución:** la relación entre clima y atractivo turístico es descriptiva; no se afirma que el clima cause la demanda.", "",
          "## Limitaciones generales", "",
          "- Un único año climático; un año atípico (p. ej. El Niño/La Niña) puede alterar la clasificación.",
          "- Coordenadas obtenidas por geocodificación de nombres: posibles ambigüedades.",
          "- Solo dos variables (temperatura y lluvia); no se consideran costo, accesibilidad, seguridad ni demanda.",
          "- Los umbrales y pesos son supuestos explícitos y configurables (ver simulador).", ""]
    (RAIZ / "docs" / "hallazgos.md").write_text("\n".join(L), encoding="utf-8")
    print("OK: docs/hallazgos.md")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--api", default="http://localhost:8000")
    main(ap.parse_args().api)
