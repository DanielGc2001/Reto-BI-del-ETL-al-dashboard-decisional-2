"""Conexión a PostgreSQL (solo en el servidor: las credenciales nunca llegan al navegador)."""
from __future__ import annotations

import os
from contextlib import contextmanager
from pathlib import Path

from dotenv import load_dotenv
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

# .env en la raíz del repositorio o en backend/ (el primero que exista)
for candidato in (Path(__file__).resolve().parents[2] / ".env", Path(__file__).resolve().parents[1] / ".env"):
    if candidato.exists():
        load_dotenv(candidato)
        break


def _conninfo() -> str:
    url = os.getenv("DATABASE_URL")
    if url:
        return url
    password = os.getenv("PGPASSWORD")
    if not password:
        raise RuntimeError("Falta PGPASSWORD (o DATABASE_URL). Copie .env.example a .env y complete sus datos.")
    return (f"host={os.getenv('PGHOST', 'localhost')} port={os.getenv('PGPORT', '5432')} "
            f"dbname={os.getenv('PGDATABASE', 'turismo_etl')} user={os.getenv('PGUSER', 'postgres')} "
            f"password={password}")


_pool: ConnectionPool | None = None


def pool() -> ConnectionPool:
    global _pool
    if _pool is None:
        _pool = ConnectionPool(_conninfo(), min_size=1, max_size=8, open=True,
                               kwargs={"row_factory": dict_row, "autocommit": True})
    return _pool


def cerrar():
    if _pool is not None:
        _pool.close()


@contextmanager
def cursor():
    with pool().connection() as conn:
        # Sesión de SOLO LECTURA: la aplicación (incluido el simulador) no puede
        # modificar los datos almacenados del ETL.
        conn.execute("SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY")
        with conn.cursor() as cur:
            yield cur


def todos(sql: str, params: dict | None = None) -> list[dict]:
    with cursor() as cur:
        cur.execute(sql, params or {})
        return cur.fetchall()


def uno(sql: str, params: dict | None = None) -> dict | None:
    with cursor() as cur:
        cur.execute(sql, params or {})
        return cur.fetchone()
