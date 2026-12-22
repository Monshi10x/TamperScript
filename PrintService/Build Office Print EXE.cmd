@echo off
setlocal
cd /d "%~dp0"
echo This optional build creates a standalone Windows EXE using PyInstaller.
echo Requires local Python 3.10+ and downloads PyInstaller from PyPI.
choice /M "Build the EXE now"
if errorlevel 2 exit /b
where py.exe >nul 2>&1
if not errorlevel 1 (
  py -3 -m venv "%~dp0.build-venv"
) else (
  python -m venv "%~dp0.build-venv"
)
if errorlevel 1 goto fail
"%~dp0.build-venv\Scripts\python.exe" -m pip install "pyinstaller>=6,<7"
if errorlevel 1 goto fail
"%~dp0.build-venv\Scripts\python.exe" -m PyInstaller --noconfirm --clean --onefile --windowed --name "Signarama Office Print" "%~dp0office_print_service.py"
if errorlevel 1 goto fail
echo Build complete: dist\Signarama Office Print.exe
echo The EXE still needs SumatraPDF.exe on the host PC.
pause
exit /b 0
:fail
echo Build failed. Check Python and internet access. You can still use Start Office Print.cmd.
pause
exit /b 1
