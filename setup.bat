@echo off
setlocal
cd /d "%~dp0backend"
echo Setting up the Longhorn website dashboard.
echo.
set "PY="
py -3 -c "import sys; sys.exit(sys.version_info < (3, 10))" >nul 2>&1 && set "PY=py -3"
if not defined PY python -c "import sys; sys.exit(sys.version_info < (3, 10))" >nul 2>&1 && set "PY=python"
if not defined PY (
  echo Python 3.10 or newer is needed. Install it from https://www.python.org/downloads/
  echo Tick "Add python.exe to PATH" in the installer, then run this file again.
  goto :end
)
if not exist ".venv\Scripts\python.exe" %PY% -m venv .venv
if errorlevel 1 goto :failed
".venv\Scripts\python.exe" -m pip install --disable-pip-version-check -q -r requirements.txt
if errorlevel 1 goto :failed
".venv\Scripts\python.exe" setup_local.py
if errorlevel 1 goto :failed
goto :end
:failed
echo.
echo Setup stopped. The message above says why. Fix it, then run this file again.
:end
echo.
pause
