@echo off
rem PL Book, computer version: starts the local helper (keeps Desktop\PL\Live in step with the app, both ways)
rem and opens the app in its own window. Safe to click again: it reuses the helper if it is already running.
cd /d "%~dp0"
powershell -NoProfile -Command "try { (Invoke-WebRequest -UseBasicParsing http://localhost:8642/api/ping -TimeoutSec 2) | Out-Null; exit 0 } catch { exit 1 }"
if errorlevel 1 (
  start "PL Book helper" /min powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Minimized -File "%~dp0tools\serve.ps1"
  timeout /t 3 /nobreak >nul
)
start "" msedge --app=http://localhost:8642/ 2>nul || start "" http://localhost:8642/
