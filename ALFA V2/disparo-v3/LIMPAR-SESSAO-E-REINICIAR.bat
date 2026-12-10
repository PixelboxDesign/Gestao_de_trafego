@echo off
echo ========================================
echo LIMPANDO SESSAO DO WHATSAPP
echo ========================================
echo.

cd /d "%~dp0"

echo [1/3] Verificando pastas de sessao...
if exist ".wwebjs_auth" (
    echo Encontrada pasta .wwebjs_auth - REMOVENDO...
    rmdir /s /q ".wwebjs_auth"
    echo ✓ Pasta .wwebjs_auth removida
) else (
    echo Pasta .wwebjs_auth nao existe
)

if exist ".wwebjs_cache" (
    echo Encontrada pasta .wwebjs_cache - REMOVENDO...
    rmdir /s /q ".wwebjs_cache"
    echo ✓ Pasta .wwebjs_cache removida
) else (
    echo Pasta .wwebjs_cache nao existe
)

if exist ".wwebjs_test" (
    echo Encontrada pasta .wwebjs_test - REMOVENDO...
    rmdir /s /q ".wwebjs_test"
    echo ✓ Pasta .wwebjs_test removida
) else (
    echo Pasta .wwebjs_test nao existe
)

echo.
echo [2/3] Sessoes antigas removidas com sucesso!
echo.
echo [3/3] Iniciando servidor...
echo ========================================
echo.
echo O QR CODE deve aparecer agora!
echo Fique atento ao navegador em http://localhost:3000
echo.
echo ========================================
echo.

node server.js

pause
