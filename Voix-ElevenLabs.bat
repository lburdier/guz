@echo off
chcp 65001 >nul
title GUZ : ElevenLabs
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (echo Installe Node.js depuis https://nodejs.org puis relance. & pause & exit /b 1)
node outils\voix-elevenlabs.js
echo.
pause
