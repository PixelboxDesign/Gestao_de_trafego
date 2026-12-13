@echo off
title Limpar Sessao WhatsApp
color 0C

echo.
echo ========================================
echo   LIMPAR SESSAO DO WHATSAPP
echo ========================================
echo.
echo ATENCAO: Isso vai APAGAR a sessao salva
echo Voce tera que escanear o QR Code novamente
echo.
echo Pressione qualquer tecla para continuar...
pause >nul

echo.
echo [1/3] Matando processos Node...
taskkill /F /IM node.exe 2>nul
if errorlevel 1 (
    echo [OK] Nenhum processo para matar
) else (
    echo [OK] Processos encerrados
)

echo.
echo [2/3] Apagando pasta de autenticacao...
if exist ".wwebjs_auth" (
    rmdir /S /Q ".wwebjs_auth"
    echo [OK] .wwebjs_auth apagada
) else (
    echo [OK] .wwebjs_auth nao existe
)

echo.
echo [3/3] Apagando cache...
if exist ".wwebjs_cache" (
    rmdir /S /Q ".wwebjs_cache"
    echo [OK] .wwebjs_cache apagada
) else (
    echo [OK] .wwebjs_cache nao existe
)

echo.
echo ========================================
echo   LIMPEZA CONCLUIDA!
echo ========================================
echo.
echo Aguarde 3 segundos...
timeout /t 3 /nobreak >nul

echo.
echo Agora execute: INICIAR.bat
echo.
echo Pressione qualquer tecla para fechar...
pause >nul
