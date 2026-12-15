@echo off
chcp 65001 >nul
echo.
echo ========================================
echo   DEBUG CLOUDINARY CONFIG
echo ========================================
echo.

cd /d "f:\Ferramenta disparo\ALFA V2\disparo-v3"
node test-cloudinary-debug.js

echo.
echo ========================================
pause
