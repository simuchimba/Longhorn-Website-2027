@echo off
setlocal
cd /d "%~dp0"
if not exist "backend\.env" (
  echo Run setup.bat first.
  goto :end
)
echo Saving the content you published in the dashboard...
pushd backend
".venv\Scripts\python.exe" manage.py export_snapshot
if errorlevel 1 (
  popd
  echo.
  echo The content could not be saved, so nothing was sent to Vercel. Is PostgreSQL running?
  goto :end
)
popd
echo.
echo Sending the website to Vercel. The first time, it asks you to sign in and name the project.
call npx --yes vercel@latest deploy --prod
if errorlevel 1 (
  echo.
  echo Vercel did not finish. The message above says why. Your live website has not changed.
  goto :end
)
echo.
echo Done. The website is updated.
:end
echo.
pause
