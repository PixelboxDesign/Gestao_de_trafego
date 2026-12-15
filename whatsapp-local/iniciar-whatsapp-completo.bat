@echo off
title WhatsApp Local + Ngrok
color 0A

echo ========================================
echo   WhatsApp Local + Ngrok
echo ========================================
echo.

cd /d "%~dp0"

REM Mata processos nas portas
echo [1/4] Liberando portas...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":8080" ^| findstr "LISTENING"') do taskkill /F /PID %%a >nul 2>&1
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":4040" ^| findstr "LISTENING"') do taskkill /F /PID %%a >nul 2>&1

REM Verifica se ngrok.exe existe
if not exist "ngrok.exe" (
    echo.
    echo [ERRO] ngrok.exe nao encontrado!
    echo.
    echo Baixe em: https://ngrok.com/download
    echo Extraia para: %~dp0
    echo.
    pause
    exit /b 1
)

REM Inicia servidor Node.js em background
echo [2/4] Iniciando servidor WhatsApp...
start /B node server.js >nul 2>&1
timeout /t 3 /nobreak >nul

REM Inicia ngrok
echo [3/4] Iniciando ngrok...
start /MIN "" ngrok.exe http 8080 --log=stdout

timeout /t 5 /nobreak >nul

REM Obtém URL do ngrok
echo [4/4] Obtendo URL publica...
echo.
echo ========================================
powershell -Command "try { $r = Invoke-RestMethod http://localhost:4040/api/tunnels; $url = $r.tunnels[0].public_url; Write-Host '  URL PUBLICA:' -ForegroundColor Green; Write-Host "  $url" -ForegroundColor Cyan; Write-Host ''; Write-Host '  Atualize no Render:' -ForegroundColor Yellow; Write-Host "  WHATSAPP_API_URL=$url" -ForegroundColor White } catch { Write-Host '  Aguardando ngrok conectar...' -ForegroundColor Red }"
echo ========================================
echo.
echo Pressione ENTER para abrir o navegador...
pause >nul

start http://localhost:8080

echo.
echo Servidor rodando! Feche esta janela para parar.
echo.
pause
