@echo off
setlocal EnableExtensions
cd /d "%~dp0"
echo Iniciando Box Beef y el vigilante...
start "Vigilante Box Beef" /MIN cmd /c "%~dp0vigilar.bat"
echo Vigilante iniciado. Si el programa o Laragon se caen, los vuelve a levantar.
echo.
echo Pagina: http://192.168.20.205:3002/
echo.
pause
endlocal
