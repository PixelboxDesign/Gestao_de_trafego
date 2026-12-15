@echo off
echo.
echo ============================================
echo TESTANDO ROTAS DO SERVIDOR RENDER
echo ============================================
echo.

echo 1. Testando GET /api/disparo/config
powershell -Command "$r = Invoke-RestMethod -Uri 'https://disparo-whatsapp-luna.onrender.com/api/disparo/config' -TimeoutSec 30; Write-Host 'OK - Horario:' $r.config.horario_inicio '-' $r.config.horario_fim"
echo.

echo 2. Testando GET /api/numeros
powershell -Command "$r = Invoke-RestMethod -Uri 'https://disparo-whatsapp-luna.onrender.com/api/numeros' -TimeoutSec 30; Write-Host 'OK - Total:' $r.numeros.Count 'numeros'"
echo.

echo 3. Testando GET /api/media
powershell -Command "$r = Invoke-RestMethod -Uri 'https://disparo-whatsapp-luna.onrender.com/api/media' -TimeoutSec 30; Write-Host 'OK - Imagens:' $r.imagens.Count 'Videos:' $r.videos.Count"
echo.

echo ============================================
echo TESTE CONCLUIDO
echo ============================================
pause
