@echo off
setlocal EnableDelayedExpansion
chcp 65001 >nul
cd /d "%~dp0"

set "REMOTO=https://github.com/desarrollotecnologia/Cajas_Colbeef.git"

git rev-parse --is-inside-work-tree >nul 2>&1
if errorlevel 1 (
  echo Esta carpeta no es un repositorio de git.
  pause
  exit /b 1
)

git remote get-url origin >nul 2>&1
if errorlevel 1 (
  git remote add origin "%REMOTO%"
) else (
  git remote set-url origin "%REMOTO%"
)

for /f "delims=" %%R in ('git branch --show-current') do set "RAMA=%%R"
if "%RAMA%"=="" (
  echo No hay una rama activa.
  pause
  exit /b 1
)

echo.
echo Los archivos .env y las claves no se suben.
echo Los manuales de usuario si se suben, para poder traerlos en local.
echo   manuales\Manual-general-Cajas.docx
echo   manuales\Manual-Logistica-Cajas.docx
echo   manuales\Manual-Contabilidad-Cajas.docx
echo   manuales\Manual-Administrador-Cajas.docx
echo   docs\manual_usuario_general.docx
echo   docs\manual_rol_logistica.docx
echo   docs\manual_rol_contabilidad.docx
echo   docs\manual_rol_administrador.docx
echo.

git fetch origin "%RAMA%"
if errorlevel 1 (
  echo No se pudo consultar GitHub. Revisa tu acceso.
  pause
  exit /b 1
)

set "MENSAJE="
git add -A
if exist "manuales\" git add -- "manuales"
if exist "docs\manual_usuario_general.docx" git add -- "docs\manual_usuario_general.docx" "docs\manual_rol_logistica.docx" "docs\manual_rol_contabilidad.docx" "docs\manual_rol_administrador.docx"

git diff --cached --quiet
if errorlevel 1 (
  set /p "MENSAJE=Escribe el mensaje del commit: "
  if "!MENSAJE!"=="" (
    echo El mensaje no puede quedar vacio.
    git reset >nul
    pause
    exit /b 1
  )
)

echo.
echo Repositorio: %REMOTO%
echo Rama: %RAMA%
if not "!MENSAJE!"=="" echo Commit: !MENSAJE!
echo.
set /p "CONFIRMA=Escribe si para subir los cambios: "
if /i not "%CONFIRMA%"=="si" (
  echo Cancelado. No se subio nada.
  git reset >nul
  pause
  exit /b 0
)

if not "!MENSAJE!"=="" (
  git commit -m "!MENSAJE!"
  if errorlevel 1 (
    echo No se pudo crear el commit.
    pause
    exit /b 1
  )
)

git fetch origin "%RAMA%"
if errorlevel 1 (
  echo No se pudo consultar GitHub. Revisa tu acceso.
  pause
  exit /b 1
)

git merge-base --is-ancestor "origin/%RAMA%" HEAD
if errorlevel 1 (
  echo Hay cambios nuevos en GitHub. Se integran antes de subir.
  git merge --no-edit "origin/%RAMA%"
  if errorlevel 1 (
    echo No se pudieron integrar los cambios de GitHub. Resuelve los conflictos y vuelve a ejecutar subir.bat.
    pause
    exit /b 1
  )
)

git push -u origin "%RAMA%"
if errorlevel 1 (
  echo No se pudo subir. Revisa tu acceso a GitHub.
  pause
  exit /b 1
)

git ls-tree -r --name-only "origin/%RAMA%" | findstr /i "manual" >nul
if errorlevel 1 (
  echo Se subio la rama, pero GitHub no muestra los manuales.
  pause
  exit /b 1
)

echo Cambios subidos a %REMOTO% en la rama %RAMA%.
echo Los manuales ya se pueden traer en local con traer.bat.
pause
