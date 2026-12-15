@echo off
chcp 65001 >nul
echo.
echo ========================================
echo   TESTANDO POST E GET - CLOUDINARY
echo ========================================
echo.

cd /d "f:\Ferramenta disparo\ALFA V2\disparo-v3"
node test-upload-get.js

echo.
echo ========================================
pause
