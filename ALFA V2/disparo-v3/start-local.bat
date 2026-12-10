@echo off
echo ==========================================
echo   Sistema de Disparo WhatsApp v3.0
echo   Iniciando em modo LOCAL (Windows)
echo ==========================================
echo.

REM Para o servidor se estiver rodando
taskkill /F /IM node.exe 2>nul

REM Define variáveis de ambiente para Windows
set NODE_ENV=development
set PORT=3000

echo Instalando dependencias...
call npm install

echo.
echo Iniciando servidor...
echo.
echo Aguarde o QR Code aparecer!
echo Acesse: http://localhost:3000
echo.

call npm start

pause
