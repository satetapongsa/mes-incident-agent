@echo off
rem Double-click to start the whole MES Incident Agent demo and open the dashboard.
setlocal EnableDelayedExpansion
cd /d "%~dp0"
title MES Incident Agent - start

echo ==================================================
echo   MES Incident Agent - starting the demo
echo ==================================================
echo.

if not exist ".env" (
  echo [setup] No .env file - copying .env.example, the agent runs in offline mock mode
  copy /y ".env.example" ".env" >nul
)

rem ---- 1. Docker engine ---------------------------------------------------
echo [1/4] Checking Docker...
docker info >nul 2>&1
if not errorlevel 1 goto docker_ok

set "DD=%ProgramFiles%\Docker\Docker\Docker Desktop.exe"
if not exist "%DD%" (
  echo [error] Docker Desktop not found: %DD%
  goto fail
)
echo       Starting Docker Desktop, please wait...
start "" "%DD%"
set /a tries=0
:wait_docker
ping -n 6 127.0.0.1 >nul
docker info >nul 2>&1
if not errorlevel 1 goto docker_started
set /a tries+=1
if !tries! geq 36 (
  echo [error] Docker did not start within 3 minutes. Open Docker Desktop by hand and try again.
  goto fail
)
goto wait_docker

:docker_started
rem Docker restarts the old containers by itself right after it starts: give it a moment
echo       Docker started, waiting 15 s for it to settle...
ping -n 16 127.0.0.1 >nul

:docker_ok
echo       Docker is running.

rem ---- 2. Containers ------------------------------------------------------
echo [2/4] Starting the 6 containers...
docker compose up -d
if not errorlevel 1 goto wait_start
echo       First try failed, trying again in 15 s...
ping -n 16 127.0.0.1 >nul
docker compose up -d
if errorlevel 1 goto port_hint

rem ---- 3. Health ----------------------------------------------------------
:wait_start
echo [3/4] Waiting until all 6 services are healthy - first Oracle boot takes 2-5 min...
set /a tries=0
:wait_healthy
set n=0
for /f %%n in ('docker compose ps --format "{{.Health}}" ^| findstr /b /c:"healthy" ^| find /c /v ""') do set n=%%n
echo       !n!/6 healthy
if !n! geq 6 goto healthy
set /a tries+=1
if !tries! geq 120 (
  echo [error] Not all services became healthy within 10 minutes. Check: docker compose ps
  goto fail
)
ping -n 6 127.0.0.1 >nul
goto wait_healthy

rem ---- 4. Open ------------------------------------------------------------
:healthy
echo [4/4] Opening the dashboard...
start "" "http://localhost:3000"
echo.
echo   Dashboard  : http://localhost:3000
echo   Remedy API : http://localhost:5080/swagger
echo   Agent API  : http://localhost:8000/docs
echo.
echo   Before a demo: Shop floor - Prepare demo - Reset demo data
echo   To stop     : double-click stop-mes.bat - the data is kept
echo.
pause
exit /b 0

:port_hint
echo.
echo [error] The containers could not start. Often another program uses one of the ports
echo         3000, 5080, 8000, 8100 or 1521. Programs listening on port 3000:
netstat -ano | findstr /r /c:":3000 .*LISTENING"
goto fail

:fail
echo.
echo Start failed - see the messages above.
pause
exit /b 1
