@echo off
chcp 65001 >nul
echo.
echo ========================================
echo   TESTANDO RENDER - POST E GET
echo ========================================
echo.

cd /d "f:\Ferramenta disparo\ALFA V2\disparo-v3"
node test-upload-get-render.js

echo.
echo ========================================
pause
