@echo off
rem Double-click to stop the MES Incident Agent demo. The data stays; start-mes.bat brings it back.
cd /d "%~dp0"
title MES Incident Agent - stop

echo Stopping MES Incident Agent - the data is kept...
docker compose stop
echo.
echo Stopped. Double-click start-mes.bat to start again.
pause
