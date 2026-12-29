@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title Vigilante Box Beef
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0vigilar.ps1"
endlocal
