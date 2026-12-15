@echo off
chcp 65001 >nul
echo.
echo ========================================
echo   TESTANDO PUBLIC IDS NO CLOUDINARY
echo ========================================
echo.

cd /d "f:\Ferramenta disparo\ALFA V2\disparo-v3"
node test-cloudinary-ids.js

echo.
echo ========================================
pause
