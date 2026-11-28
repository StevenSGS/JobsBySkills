@echo off
REM JobsBySkills launcher for Windows.
REM
REM Double-click this file. It looks for Docker or Podman, starts the stack and
REM leaves a window open with the server log, which is what the original
REM start.bat did and what a double-click user expects.
REM
REM   start.bat              interactive menu
REM   start.bat --data       start with the fictional seed
REM   start.bat --empty      start with the schema only
REM   start.bat --stop       stop everything

setlocal EnableDelayedExpansion
cd /d "%~dp0"

set "ENGINE="

REM Docker Desktop and Podman Desktop both put their CLI on PATH. Check that the
REM engine answers, not only that the binary exists: an installed-but-stopped
REM Docker should not win over a working Podman.
where docker >nul 2>&1
if %ERRORLEVEL% EQU 0 (
  docker info >nul 2>&1
  if !ERRORLEVEL! EQU 0 set "ENGINE=docker"
)

if not defined ENGINE (
  where podman >nul 2>&1
  if !ERRORLEVEL! EQU 0 (
    podman info >nul 2>&1
    if !ERRORLEVEL! EQU 0 set "ENGINE=podman"
  )
)

if not defined ENGINE (
  echo.
  echo No container engine is running.
  echo Install Docker Desktop or Podman Desktop, start it, and run this again.
  echo.
  pause
  exit /b 1
)

REM Compose: Docker Desktop ships the plugin. Podman Desktop ships podman-compose.
if "%ENGINE%"=="docker" (
  set "COMPOSE=docker compose"
) else (
  where podman-compose >nul 2>&1
  if !ERRORLEVEL! EQU 0 (
    set "COMPOSE=podman-compose"
  ) else (
    set "COMPOSE=podman compose"
  )
)

set "MODE="
set "ACTION="
set "FOREGROUND="

:parse
if "%~1"=="" goto after_parse
if /i "%~1"=="--data"   ( set "MODE=seed"   & shift & goto parse )
if /i "%~1"=="--seed"   ( set "MODE=seed"   & shift & goto parse )
if /i "%~1"=="--empty"  ( set "MODE=schema" & shift & goto parse )
if /i "%~1"=="--stop"   ( set "ACTION=stop" & shift & goto parse )
if /i "%~1"=="--down"   ( set "ACTION=stop" & shift & goto parse )
if /i "%~1"=="-f"       ( set "FOREGROUND=1" & shift & goto parse )
if /i "%~1"=="--foreground" ( set "FOREGROUND=1" & shift & goto parse )
if /i "%~1"=="--help"   goto usage
if /i "%~1"=="-h"       goto usage
echo unknown option: %~1
goto usage

:after_parse

if "%ACTION%"=="stop" (
  %COMPOSE% down
  goto end
)

echo.
echo Engine:  %ENGINE%
echo Compose: %COMPOSE%
echo.

if not defined MODE (
  %COMPOSE% ps 2>nul | findstr /i "Up" >nul
  if !ERRORLEVEL! EQU 0 (
    echo The stack is already running at http://localhost:3000
    echo.
    echo   [1] Keep running and show the logs
    echo   [2] Restart the server
    echo   [3] Stop everything
    echo   [4] Start over with a clean database
    echo.
    set /p "CHOICE=Choose (1-4): "
    if "!CHOICE!"=="1" set "FOREGROUND=1"
    if "!CHOICE!"=="2" ( %COMPOSE% restart >nul & set "FOREGROUND=1" )
    if "!CHOICE!"=="3" ( %COMPOSE% down & goto end )
    if "!CHOICE!"=="4" ( set "MODE=seed" & %COMPOSE% down -v >nul 2>&1 )
  ) else (
    echo Choose the data the database should start with:
    echo.
    echo   [1] With fictional demo data (recommended)
    echo   [2] Empty, schema only
    echo.
    set /p "CHOICE=Choose (1-2) [1]: "
    if "!CHOICE!"=="2" ( set "MODE=schema" ) else ( set "MODE=seed" )
  )
)

if not defined MODE set "MODE=seed"

echo.
echo Starting with mode: %MODE%
set "START_MODE=%MODE%"
%COMPOSE% up -d --build
if %ERRORLEVEL% NEQ 0 (
  echo.
  echo The stack failed to start. Scroll up for the reason.
  pause
  exit /b 1
)

echo.
echo Waiting for the api...
set /a TRIES=0
:wait
curl -fsS http://localhost:3000/health >nul 2>&1
if %ERRORLEVEL% EQU 0 goto ready
set /a TRIES+=1
if %TRIES% GEQ 90 (
  echo.
  echo The api did not answer in time. Run: %COMPOSE% logs api
  pause
  exit /b 1
)
timeout /t 2 /nobreak >nul
goto wait

:ready
echo.
echo   ready:    http://localhost:3000
echo   database: postgresql://localhost:5432
if "%MODE%"=="schema" (
  echo   mode:     empty database (schema only)
) else (
  echo   mode:     fictional demo data loaded
)
echo.

if defined FOREGROUND (
  echo Following the api log. Close this window to leave it running.
  echo.
  %COMPOSE% logs -f api
) else (
  echo The stack is running in the background.
  echo Run start.bat again to see the menu, or use: %COMPOSE% logs -f api
  echo.
  pause
)
goto end

:usage
echo.
echo usage: start.bat [--data^|--empty] [--foreground] [--stop]
echo.
pause
exit /b 2

:end
endlocal
