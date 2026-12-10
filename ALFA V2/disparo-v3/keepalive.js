/**
 * Keep-Alive Script
 * Pinga o próprio servidor a cada 10 minutos para evitar sleep do Render.com (free tier)
 * 
 * Render.com free tier dorme após 15 minutos de inatividade.
 * Este script mantém o servidor acordado pingando a rota /health.
 */

const https = require('https');
const http = require('http');

// URL do servidor (definida via variável de ambiente ou padrão localhost)
const SERVER_URL = process.env.RENDER_EXTERNAL_URL || 'http://localhost:3000';
const PING_INTERVAL = 10 * 60 * 1000; // 10 minutos em milisegundos

console.log('🏓 Keep-Alive iniciado');
console.log(`📡 Pingando: ${SERVER_URL}/health`);
console.log(`⏰ Intervalo: ${PING_INTERVAL / 1000 / 60} minutos\n`);

function ping() {
  const url = new URL('/health', SERVER_URL);
  const protocol = url.protocol === 'https:' ? https : http;
  
  const start = Date.now();
  
  protocol.get(url.toString(), (res) => {
    const duration = Date.now() - start;
    
    if (res.statusCode === 200) {
      console.log(`✅ [${new Date().toISOString()}] Ping OK (${duration}ms)`);
    } else {
      console.log(`⚠️ [${new Date().toISOString()}] Ping HTTP ${res.statusCode}`);
    }
  }).on('error', (err) => {
    console.error(`❌ [${new Date().toISOString()}] Ping falhou: ${err.message}`);
  });
}

// Primeira execução imediata
setTimeout(ping, 5000); // Aguarda 5s para servidor subir

// Depois a cada 10 minutos
setInterval(ping, PING_INTERVAL);

// Mantém o processo rodando
process.on('SIGINT', () => {
  console.log('\n👋 Keep-Alive encerrado');
  process.exit(0);
});
