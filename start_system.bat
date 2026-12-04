@echo off
title Launch CCTV Perimeter Fencing System
echo ========================================================
echo Launching Sentinel-AI Perimeter Intrusion Detection System
echo ========================================================

:: Free ports 5000 and 5173 if stale processes are still running
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":5000 " ^| findstr "LISTENING"') do (
    taskkill /F /PID %%a /T >nul 2>&1
)
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":5173 " ^| findstr "LISTENING"') do (
    taskkill /F /PID %%a /T >nul 2>&1
)

start "CCTV Fencing Backend" cmd /k "python run_backend.py"
timeout /t 3 /nobreak >nul
start "CCTV Fencing Frontend" cmd /k "cd frontend && npm run dev"
echo.
echo Both services launched!
echo Open http://localhost:5173 in your browser.
echo ========================================================
pause
