@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
echo ==========================================================
echo   Clima ^& Destinos Ecuador - dashboard BI
echo ==========================================================

REM ---- 1. Python ----
set PY=
where py >nul 2>nul && set PY=py -3
if not defined PY (where python >nul 2>nul && set PY=python)
if not defined PY (echo ERROR: instale Python 3.10+ y marque "Add Python to PATH". & goto :fin)

REM ---- 2. .env ----
if not exist ".env" copy ".env.example" ".env" >nul
findstr /R /C:"^PGPASSWORD=." ".env" >nul
if errorlevel 1 (
  echo Escriba su contrasena de PostgreSQL despues de PGPASSWORD= , GUARDE y CIERRE el Bloc de notas.
  notepad ".env"
)

REM ---- 3. Backend ----
if not exist "backend\.venv\Scripts\python.exe" (
  echo [1/3] Creando entorno virtual del backend...
  %PY% -m venv backend\.venv || goto :error
)
echo [1/3] Instalando dependencias del backend...
backend\.venv\Scripts\python -m pip install -q --upgrade pip
backend\.venv\Scripts\python -m pip install -q -r backend\requirements.txt || goto :error

REM ---- 4. Frontend (requiere Node.js 18+) ----
if not exist "frontend\dist\index.html" (
  where npm >nul 2>nul || (echo ERROR: instale Node.js 18+ desde https://nodejs.org & goto :fin)
  echo [2/3] Compilando el frontend (solo la primera vez)...
  pushd frontend
  call npm install --no-audit --no-fund || (popd & goto :error)
  call npm run build || (popd & goto :error)
  popd
)

REM ---- 5. Ejecutar ----
echo [3/3] Iniciando en http://localhost:8000  (Ctrl+C para detener)
start "" http://localhost:8000
cd backend
.venv\Scripts\python -m uvicorn app.main:app --port 8000
goto :fin

:error
echo ERROR: revise el mensaje anterior.
:fin
pause
