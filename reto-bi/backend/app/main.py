"""
API del dashboard «Clima & Destinos Ecuador».

Arranque (desde backend/):   uvicorn app.main:app --reload --port 8000
Documentación interactiva:   http://localhost:8000/docs
Si existe frontend/dist (build de producción), también se sirve en http://localhost:8000/
"""
from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from psycopg import OperationalError
from pydantic import BaseModel, Field

from . import analitica as an
from . import db


@asynccontextmanager
async def ciclo_vida(_app: FastAPI):
    yield
    db.cerrar()


app = FastAPI(title="Clima & Destinos Ecuador · API BI", version="1.0.0", lifespan=ciclo_vida)
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
                   allow_methods=["GET", "POST"], allow_headers=["*"])


@app.exception_handler(OperationalError)
async def error_bd(_req, exc: OperationalError):
    return JSONResponse(status_code=503, content={
        "detail": "No se pudo conectar a PostgreSQL. Revise el servicio y el archivo .env.",
        "tecnico": str(exc).splitlines()[0] if str(exc) else ""})


@app.exception_handler(RuntimeError)
async def error_config(_req, exc: RuntimeError):
    return JSONResponse(status_code=503, content={"detail": str(exc)})


def filtros(escenario: str, region: list[str] | None, clase: list[str] | None, q: str | None) -> an.Filtros:
    return an.Filtros(escenario=escenario, regiones=[r for r in (region or []) if r],
                      clases=[c for c in (clase or []) if c in an.CLASES], q=q or "")


Region = Annotated[list[str] | None, Query(description="Región (repetible)")]
Clase = Annotated[list[str] | None, Query(description="Clasificación (repetible)")]


@app.get("/api/salud")
def salud():
    r = db.uno("SELECT now() AS ahora, (SELECT COUNT(*) FROM resultados_destinos) AS filas")
    return {"estado": "ok", **r}


@app.get("/api/meta")
def meta():
    return an.meta()


@app.get("/api/dashboard")
def dashboard(escenario: str = "base", region: Region = None, clase: Clase = None, q: str | None = None):
    return an.dashboard(filtros(escenario, region, clase, q))


@app.get("/api/tendencia")
def tendencia(escenario: str = "base", region: Region = None, clase: Clase = None, q: str | None = None,
              grano: str = Query("mes", pattern="^(anio|trimestre|mes)$"), destino: str | None = None):
    return an.tendencia(filtros(escenario, region, clase, q), grano, destino)


@app.get("/api/comparacion")
def comparacion(variante: str = "escenario_1", region: Region = None, q: str | None = None):
    return an.comparacion(variante, filtros("base", region, None, q))


@app.get("/api/destinos/{destino_id}")
def destino(destino_id: str, escenario: str = "base"):
    d = an.detalle_destino(destino_id, escenario)
    if d is None:
        raise HTTPException(404, f"No existe el destino '{destino_id}'.")
    return d


class Simulacion(BaseModel):
    escenario: str = "base"
    temp_min: float = Field(..., ge=-10, le=45)
    temp_max: float = Field(..., ge=-10, le=45)
    lluvia_max: float = Field(..., gt=0, le=50)
    peso_temp: float = Field(0.5, ge=0, le=1)
    region: list[str] = []
    q: str = ""


@app.post("/api/simulacion")
def simulacion(s: Simulacion):
    try:
        return an.simular(filtros(s.escenario, s.region, None, s.q), s.temp_min, s.temp_max,
                          s.lluvia_max, s.peso_temp)
    except ValueError as e:
        raise HTTPException(422, str(e)) from e
    except LookupError as e:
        raise HTTPException(404, str(e)) from e


@app.get("/api/hallazgos")
def hallazgos(escenario: str = "base"):
    return an.hallazgos(escenario)


# ---------- Frontend compilado (opcional) ----------
DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if DIST.exists():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")

    @app.get("/{ruta:path}", include_in_schema=False)
    def spa(ruta: str):
        archivo = DIST / ruta
        return FileResponse(archivo if ruta and archivo.is_file() else DIST / "index.html")
