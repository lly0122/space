@echo off
cd /d "%~dp0"
set PORT=3210
curl.exe -fsS --max-time 2 http://127.0.0.1:3210/ >nul 2>nul
if not errorlevel 1 (
  start "" http://localhost:3210/
  exit /b
)
start "" http://localhost:3210/
node server.ts
pause
