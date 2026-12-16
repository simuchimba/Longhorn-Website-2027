@echo off
cd /d "%~dp0"
if not exist "backend\.env" (
  echo Run setup.bat first.
  pause
  exit /b 1
)
start "Longhorn dashboard" /D "%~dp0backend" cmd /k ".venv\Scripts\python.exe manage.py runserver 8000"
start "Longhorn website" /D "%~dp0" cmd /k "npm run dev -- --port 5173 --strictPort"
echo Starting. Your browser will open in a few seconds.
timeout /t 8 /nobreak >nul
start "" http://localhost:5173
start "" http://localhost:8000/admin/
