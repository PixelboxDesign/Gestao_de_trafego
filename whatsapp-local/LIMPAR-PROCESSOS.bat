@echo off
title Limpar Processos
color 0C

echo.
echo ========================================
echo   MATAR TODOS OS PROCESSOS
echo ========================================
echo.

echo [1/2] Matando processos Node.js...
taskkill /F /IM node.exe 2>nul
if errorlevel 1 (
    echo [OK] Nenhum processo Node rodando
) else (
    echo [OK] Processos Node encerrados
)

echo.
echo [2/2] Liberando porta 8080...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :8080') do (
    echo Matando PID %%a...
    taskkill /F /PID %%a 2>nul
)

echo.
echo ========================================
echo   PROCESSOS LIMPOS!
echo ========================================
echo.
echo Aguarde 2 segundos...
timeout /t 2 /nobreak >nul

echo.
echo Agora execute: INICIAR.bat
echo.
echo Pressione qualquer tecla para fechar...
pause >nul
