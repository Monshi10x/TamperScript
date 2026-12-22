@echo off
setlocal
cd /d "%~dp0"
if exist "%~dp0dist\Signarama Office Print.exe" (
  start "" "%~dp0dist\Signarama Office Print.exe"
  exit /b
)
where pyw.exe >nul 2>&1
if not errorlevel 1 (
  start "" pyw.exe -3 "%~dp0office_print_service.py"
  exit /b
)
where pythonw.exe >nul 2>&1
if not errorlevel 1 (
  start "" pythonw.exe "%~dp0office_print_service.py"
  exit /b
)
echo Install Python 3.10 or newer from https://www.python.org/downloads/windows/
echo Select the Windows launcher or Add Python to PATH during installation.
echo Then run this file again.
pause
