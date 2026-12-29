@echo off
setlocal

REM Always run from the folder where this .bat file lives.
cd /d "%~dp0"

if not exist "scripts\start_windows.ps1" (
    echo Could not find scripts\start_windows.ps1.
    echo Make sure this file is inside the PoE2 Trade Sniper project folder.
    echo.
    pause
    exit /b 1
)

REM -ExecutionPolicy Bypass applies only to this launcher process. It does not
REM change the user's system policy and does not require administrator rights.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start_windows.ps1"

if errorlevel 1 (
    echo.
    echo PoE2 Trade Sniper could not start. Read the message above for details.
    pause
    exit /b 1
)

endlocal
