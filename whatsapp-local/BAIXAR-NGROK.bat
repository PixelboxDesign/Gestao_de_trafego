@echo off
echo ========================================
echo   BAIXAR NGROK MANUALMENTE
echo ========================================
echo.
echo Vou abrir o site de download do ngrok...
echo.
echo 1. Clique em "Download for Windows"
echo 2. Extraia o arquivo ZIP
echo 3. Copie ngrok.exe para esta pasta:
echo    %~dp0
echo.
pause
start https://ngrok.com/download
