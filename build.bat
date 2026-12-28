@echo off
rem Builds Texture Ripper for Windows: the portable zip and the installer end up in dist\
cd /d "%~dp0"

where npm >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install it with:
  echo   winget install OpenJS.NodeJS.LTS
  echo then open a new window and run this again.
  goto fail
)

if not exist node_modules (
  echo Installing dependencies...
  call npm ci
  if errorlevel 1 goto fail
)

call npm run build:win
if errorlevel 1 goto fail

echo.
echo Done. Portable version: dist\Texture-Ripper-*.zip  (or run dist\win-unpacked\Texture Ripper.exe)
explorer dist
pause
exit /b 0

:fail
echo.
echo Build failed.
pause
exit /b 1
