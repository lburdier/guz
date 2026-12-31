@echo off
chcp 65001 >nul
title GUZ
cd /d "%~dp0"
set "NOEUD=node"
if exist "%~dp0node\node.exe" set "NOEUD=%~dp0node\node.exe"
"%NOEUD%" --version >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Node.js n'est pas installe sur ce PC.
  echo   Le plus simple : telecharge GUZ-Windows.zip, il contient tout.
  echo   https://github.com/lburdier/guz/releases/latest
  echo.
  pause
  exit /b 1
)
set "GUZ_LANCEUR=1"
if "%~1"=="--deja-ouvert" ("%NOEUD%" server.js) else ("%NOEUD%" server.js --ouvrir)
if "%errorlevel%"=="42" goto nouvelle
if "%errorlevel%"=="43" exit /b 0
echo.
echo   GUZ s'est arrete.
pause
exit /b 0

:nouvelle
rem  une nouvelle version vient d'arriver : on la pose par-dessus l'ancienne, sans toucher a donnees, puis on relance
(
  xcopy "%~dp0donnees\mise-a-jour\GUZ" "%~dp0." /E /Y /I /H /R /C /Q >nul
  "%~f0" --deja-ouvert
)
