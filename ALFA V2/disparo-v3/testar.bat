@echo off
chcp 65001 >nul
echo.
echo ============================================
echo 🧪 TESTANDO ROTAS DO SERVIDOR RENDER
echo ============================================
echo.

echo 1️⃣ Testando GET /api/disparo/config
echo.
powershell -Command "try { $r = Invoke-RestMethod -Uri 'https://disparo-whatsapp-luna.onrender.com/api/disparo/config' -Method GET -TimeoutSec 30; Write-Host '✅ CONFIG OK' -ForegroundColor Green; Write-Host '   Horário:' $r.config.horario_inicio '-' $r.config.horario_fim; Write-Host '   Intervalo:' $r.config.intervalo_min '-' $r.config.intervalo_max 's' } catch { Write-Host '❌ ERRO:' $_.Exception.Message -ForegroundColor Red }"
echo.

echo 2️⃣ Testando GET /api/numeros
echo.
powershell -Command "try { $r = Invoke-RestMethod -Uri 'https://disparo-whatsapp-luna.onrender.com/api/numeros' -Method GET -TimeoutSec 30; Write-Host '✅ NÚMEROS OK' -ForegroundColor Green; Write-Host '   Total:' $r.numeros.Count 'números' } catch { Write-Host '❌ ERRO:' $_.Exception.Message -ForegroundColor Red }"
echo.

echo 3️⃣ Testando GET /api/media
echo.
powershell -Command "try { $r = Invoke-RestMethod -Uri 'https://disparo-whatsapp-luna.onrender.com/api/media' -Method GET -TimeoutSec 30; Write-Host '✅ MÍDIA OK' -ForegroundColor Green; Write-Host '   Imagens:' $r.imagens.Count; Write-Host '   Vídeos:' $r.videos.Count } catch { Write-Host '❌ ERRO:' $_.Exception.Message -ForegroundColor Red }"
echo.

echo ============================================
echo ✅ TESTE CONCLUÍDO
echo ============================================
echo.
pause
