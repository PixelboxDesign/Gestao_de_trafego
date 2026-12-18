@echo off
cd /d "%~dp0"

REM Mata processos
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":8080" ^| findstr "LISTENING"') do taskkill /F /PID %%a >nul 2>&1
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":4040" ^| findstr "LISTENING"') do taskkill /F /PID %%a >nul 2>&1

REM Inicia servidor
start /B node server.js

REM Aguarda 3 segundos
timeout /t 3 /nobreak >nul

REM Inicia ngrok
start /MIN "" ngrok.exe http 8080

REM Aguarda 5 segundos
timeout /t 5 /nobreak >nul

REM Abre navegador DIRETO
start http://localhost:8080

exit
