@echo off
chcp 65001 >nul
echo.
echo ========================================
echo   LISTAR ARQUIVOS NO CLOUDINARY
echo ========================================
echo.

cd /d "f:\Ferramenta disparo\ALFA V2\disparo-v3"
node test-listar-cloudinary.js

echo.
echo ========================================
pause
