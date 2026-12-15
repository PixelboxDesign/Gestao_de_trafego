/**
 * Script para marcar números como ENVIADOS no Cloudinary
 * Usa a rota administrativa da API
 */

const axios = require('axios');

// URL da sua API no Render
const API_URL = 'https://disparo-whatsapp-luna.onrender.com';

// Números que você já enviou (extraídos do print do WhatsApp)
const numerosEnviados = [
  '5511913170143',
  '5511911894023',
  '5511911384251',
  '5511911054021',
  '5511910906427',
  '5511910093995',
  '5511948981802'
];

async function marcarComoEnviados() {
  try {
    console.log('📋 Números para marcar como enviados:');
    numerosEnviados.forEach((num, i) => {
      console.log(`   ${i + 1}. ${num}`);
    });
    console.log('');
    
    console.log('🔄 Enviando requisição para API...');
    
    const response = await axios.post(
      `${API_URL}/api/admin/marcar-enviados`,
      { numeros: numerosEnviados },
      {
        headers: { 'Content-Type': 'application/json' },
        timeout: 30000
      }
    );
    
    console.log('');
    console.log('✅ SUCESSO!');
    console.log('📊 Resultado:', response.data);
    console.log('');
    console.log(`✨ ${response.data.marcados} números marcados como ENVIADOS no Cloudinary`);
    console.log('');
    console.log('🎉 Os números agora aparecem como "enviado" na interface!');
    
  } catch (error) {
    console.error('');
    console.error('❌ ERRO ao marcar números:');
    console.error('');
    if (error.response) {
      console.error('   Status:', error.response.status);
      console.error('   Erro:', error.response.data);
    } else if (error.request) {
      console.error('   Sem resposta do servidor');
      console.error('   Verifique se o Render está online');
    } else {
      console.error('   ', error.message);
    }
  }
}

// Executa
console.log('═══════════════════════════════════════════════════');
console.log('  MARCAR NÚMEROS COMO ENVIADOS');
console.log('═══════════════════════════════════════════════════');
console.log('');
marcarComoEnviados();
