@echo off
echo ============================================
echo TESTANDO ROTAS DO SERVIDOR RENDER
echo ============================================
echo.

echo 1. Testando GET /api/disparo/config
curl -s "https://disparo-whatsapp-luna.onrender.com/api/disparo/config"
echo.
echo.

echo 2. Testando GET /api/numeros
curl -s "https://disparo-whatsapp-luna.onrender.com/api/numeros"
echo.
echo.

echo 3. Testando GET /api/media
curl -s "https://disparo-whatsapp-luna.onrender.com/api/media"
echo.
echo.

echo ============================================
echo TESTE CONCLUIDO
echo ============================================
pause
