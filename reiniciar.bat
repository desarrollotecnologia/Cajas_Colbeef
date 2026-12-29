@echo off
setlocal EnableExtensions
cd /d "%~dp0"
echo Reiniciando Box Beef...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0vigilar.ps1" -Reiniciar
if errorlevel 1 (
  echo No se pudo reiniciar.
  pause
  exit /b 1
)
echo.
echo Programa reiniciado: http://192.168.20.205:3002/
echo.
pause
endlocal
