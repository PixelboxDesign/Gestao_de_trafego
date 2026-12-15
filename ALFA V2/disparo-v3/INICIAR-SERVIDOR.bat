@echo off
chcp 65001 >nul
echo.
echo ========================================
echo   INICIANDO SERVIDOR LOCAL
echo ========================================
echo.

cd /d "f:\Ferramenta disparo\ALFA V2\disparo-v3"
echo Servidor rodando em http://localhost:10000
echo Pressione Ctrl+C para parar
echo.
node server-render.js
