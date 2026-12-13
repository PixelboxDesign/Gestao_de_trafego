@echo off
title Diagnostico WhatsApp Local
color 0E

echo.
echo ========================================
echo   DIAGNOSTICO COMPLETO
echo ========================================
echo.

echo [1/5] Verificando processos Node...
tasklist /FI "IMAGENAME eq node.exe" 2>nul | find /I "node.exe"
if errorlevel 1 (
    echo [OK] Nenhum processo Node rodando
) else (
    echo [!] Processos Node detectados
)

echo.
echo [2/5] Verificando porta 8080...
netstat -ano | findstr :8080
if errorlevel 1 (
    echo [OK] Porta 8080 livre
) else (
    echo [!] Porta 8080 em uso
)

echo.
echo [3/5] Verificando pasta de autenticacao...
if exist ".wwebjs_auth" (
    echo [!] Sessao antiga encontrada: .wwebjs_auth\
    dir /s /b ".wwebjs_auth" | find /c /v ""
) else (
    echo [OK] Nenhuma sessao antiga
)

echo.
echo [4/5] Verificando pasta de cache...
if exist ".wwebjs_cache" (
    echo [!] Cache encontrado: .wwebjs_cache\
) else (
    echo [OK] Nenhum cache
)

echo.
echo [5/5] Verificando node_modules...
if exist "node_modules\whatsapp-web.js" (
    echo [OK] whatsapp-web.js instalado
) else (
    echo [!] whatsapp-web.js NAO encontrado
)

echo.
echo ========================================
echo   RECOMENDACOES
echo ========================================
echo.

REM Se houver sessão antiga corrompida
if exist ".wwebjs_auth" (
    echo [PROBLEMA] Sessao antiga pode estar corrompida
    echo.
    echo [SOLUCAO] Execute: LIMPAR-SESSAO.bat
    echo.
)

REM Se porta estiver em uso
netstat -ano | findstr :8080 >nul
if not errorlevel 1 (
    echo [PROBLEMA] Porta 8080 em uso
    echo.
    echo [SOLUCAO] Execute: LIMPAR-PROCESSOS.bat
    echo.
)

echo.
echo Pressione qualquer tecla para fechar...
pause >nul
