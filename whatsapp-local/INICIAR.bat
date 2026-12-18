@echo off
cd /d "f:\Ferramenta disparo\whatsapp-local"

REM Mata TODOS os processos Node e Python
taskkill /F /IM node.exe >nul 2>&1
taskkill /F /IM pythonw.exe >nul 2>&1

REM Aguarda 1 segundo
timeout /t 1 /nobreak >nul

REM Inicia pythonw em background
start /B "" "C:\Program Files\Python311\pythonw.exe" "bandeja.py"

REM Aguarda 2 segundos
timeout /t 2 /nobreak >nul

REM Abre navegador
start "" "http://localhost:8080"
