@echo off
REM Kilo AI-DLC Bundle Setup (CMD wrapper)
REM Calls the PowerShell setup script.
REM Usage: setup.cmd [target-dir]

setlocal

set BUNDLE_DIR=%~dp0
set TARGET_DIR=%1
if "%TARGET_DIR%"=="" set TARGET_DIR=%CD%

echo [setup] Target: %TARGET_DIR%
echo [setup] Bundle:  %BUNDLE_DIR%

powershell -NoProfile -ExecutionPolicy Bypass -File "%BUNDLE_DIR%setup.ps1" -TargetDir "%TARGET_DIR%"

if %ERRORLEVEL% neq 0 (
    echo [setup] Failed with exit code %ERRORLEVEL%
    exit /b %ERRORLEVEL%
)

echo [setup] Done.
endlocal