@echo off
title Diagnóstico WhatsApp Local
color 0A
echo ========================================
echo   DIAGNOSTICO WHATSAPP LOCAL
echo ========================================
echo.

echo [1/5] Verificando ngrok.exe...
if exist "ngrok.exe" (
    echo ✓ ngrok.exe encontrado
) else (
    echo ✗ ngrok.exe NAO encontrado!
    goto :fim
)

echo.
echo [2/5] Verificando node_modules...
if exist "node_modules\" (
    echo ✓ Dependencias instaladas
) else (
    echo ✗ Dependencias NAO instaladas!
    echo Executando npm install...
    call npm install
)

echo.
echo [3/5] Verificando porta 8080...
netstat -ano | findstr ":8080" | findstr "LISTENING" >nul
if %errorlevel%==0 (
    echo ✓ Porta 8080 em uso (servidor rodando)
) else (
    echo ✗ Porta 8080 livre (servidor NAO rodando)
)

echo.
echo [4/5] Testando ngrok...
ngrok.exe version
if %errorlevel%==0 (
    echo ✓ Ngrok funcionando
) else (
    echo ✗ Erro ao executar ngrok
)

echo.
echo [5/5] Verificando authtoken...
ngrok.exe config check >nul 2>&1
if %errorlevel%==0 (
    echo ✓ Configuracao ngrok OK
) else (
    echo ? Configuracao ngrok (nao verificavel)
)

:fim
echo.
echo ========================================
echo   DIAGNOSTICO CONCLUIDO
echo ========================================
echo.
pause
