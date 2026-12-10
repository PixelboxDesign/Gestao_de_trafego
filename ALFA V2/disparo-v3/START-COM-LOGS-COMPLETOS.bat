@echo off
echo ========================================
echo INICIANDO SERVIDOR COM LOGS COMPLETOS
echo ========================================
echo.
echo Pressione Ctrl+C para parar o servidor
echo.
echo ========================================
echo.

cd /d "%~dp0"
set NODE_ENV=development
set DEBUG=*

node server.js

pause
