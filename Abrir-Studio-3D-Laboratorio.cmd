@echo off
setlocal
cd /d "%~dp0"
set "PORT=8080"
set "URL=http://127.0.0.1:%PORT%/laboratorio-basico/"

netstat -ano | findstr /R /C:":%PORT% .*LISTENING" >nul 2>&1
if errorlevel 1 (
  start "Servidor Eco Corazon (Puerto %PORT%)" /min python -m http.server %PORT% --bind 127.0.0.1
  timeout /t 1 /nobreak >nul
)

start "" "%URL%"
endlocal
