Write-Host "🧪 TESTANDO ROTAS DO SERVIDOR RENDER" -ForegroundColor Cyan
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host ""

$baseUrl = "https://disparo-whatsapp-luna.onrender.com"

# 1. Config
Write-Host "1️⃣ Testando GET /api/disparo/config" -ForegroundColor Yellow
try {
    $config = Invoke-RestMethod -Uri "$baseUrl/api/disparo/config" -Method GET -TimeoutSec 30
    Write-Host "✅ CONFIG OK" -ForegroundColor Green
    Write-Host "   Horário: $($config.config.horario_inicio) - $($config.config.horario_fim)"
    Write-Host "   Intervalo: $($config.config.intervalo_min) - $($config.config.intervalo_max)s"
} catch {
    Write-Host "❌ ERRO: $_" -ForegroundColor Red
}
Write-Host ""

# 2. Números
Write-Host "2️⃣ Testando GET /api/numeros" -ForegroundColor Yellow
try {
    $numeros = Invoke-RestMethod -Uri "$baseUrl/api/numeros" -Method GET -TimeoutSec 30
    Write-Host "✅ NÚMEROS OK" -ForegroundColor Green
    Write-Host "   Total: $($numeros.numeros.Count) números"
} catch {
    Write-Host "❌ ERRO: $_" -ForegroundColor Red
}
Write-Host ""

# 3. Mídia
Write-Host "3️⃣ Testando GET /api/media" -ForegroundColor Yellow
try {
    $media = Invoke-RestMethod -Uri "$baseUrl/api/media" -Method GET -TimeoutSec 30
    Write-Host "✅ MÍDIA OK" -ForegroundColor Green
    Write-Host "   Imagens: $($media.imagens.Count)"
    Write-Host "   Vídeos: $($media.videos.Count)"
} catch {
    Write-Host "❌ ERRO: $_" -ForegroundColor Red
}
Write-Host ""

Write-Host "=====================================" -ForegroundColor Cyan
Write-Host "✅ TESTE CONCLUÍDO" -ForegroundColor Cyan
Write-Host ""
Read-Host "Pressione ENTER para sair"
