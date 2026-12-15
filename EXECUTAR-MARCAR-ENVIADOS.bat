@echo off
cd /d "%~dp0"
echo ============================================
echo   MARCAR NUMEROS COMO ENVIADOS
echo ============================================
echo.
echo Diretorio: %CD%
echo.
echo Aguardando deploy no Render (2 minutos)...
echo.
timeout /t 120 /nobreak
echo.
echo Executando script...
echo.
node marcar-enviados.js
echo.
echo.
echo Pressione qualquer tecla para fechar...
pause > nul
