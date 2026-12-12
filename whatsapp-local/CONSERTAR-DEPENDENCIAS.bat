@echo off
echo ========================================
echo   CONSERTANDO DEPENDENCIAS QUEBRADAS
echo ========================================
echo.

echo [1/4] Parando processos Node.js...
taskkill /F /IM node.exe 2>nul
timeout /t 2 >nul

echo.
echo [2/4] Removendo node_modules corrompido...
if exist node_modules (
    rmdir /S /Q node_modules
    echo     - node_modules removido
) else (
    echo     - node_modules nao existe
)

echo.
echo [3/4] Removendo package-lock.json...
if exist package-lock.json (
    del /F package-lock.json
    echo     - package-lock.json removido
) else (
    echo     - package-lock.json nao existe
)

echo.
echo [4/4] Instalando dependencias limpas...
call npm install --no-audit

echo.
echo ========================================
echo   CONCLUIDO!
echo ========================================
echo.
echo Agora execute INICIAR.vbs para rodar o app
pause
