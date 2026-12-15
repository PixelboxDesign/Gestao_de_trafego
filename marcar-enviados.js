/**
 * Script para marcar números como ENVIADOS no Cloudinary
 * Usa a rota administrativa da API - SEM DEPENDÊNCIAS EXTERNAS
 */

// URL da sua API no Render
const API_URL = 'https://disparo-whatsapp-luna.onrender.com';

// Números que você já enviou (extraídos do print do WhatsApp)
// FORMATO CORRETO: SEM código do país (apenas DDD + número)
const numerosEnviados = [
  '11913170143',
  '11911894023',
  '11911384251',
  '11911054021',
  '11910906427',
  '11910093995',
  '11948981802'
];

async function marcarComoEnviados() {
  try {
    console.log('📋 Números para marcar como enviados:');
    numerosEnviados.forEach((num, i) => {
      console.log(`   ${i + 1}. ${num} (DDD + número, SEM código do país)`);
    });
    console.log('');
    
    console.log('🔄 Enviando requisição para API...');
    console.log(`📡 ${API_URL}/api/admin/marcar-enviados`);
    console.log('');
    
    const response = await fetch(`${API_URL}/api/admin/marcar-enviados`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ numeros: numerosEnviados })
    });
    
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${data.erro || 'Erro desconhecido'}`);
    }
    
    console.log('');
    console.log('✅ SUCESSO!');
    console.log('📊 Resultado:', data);
    console.log('');
    console.log(`✨ ${data.marcados} números marcados como ENVIADOS no Cloudinary`);
    console.log('');
    console.log('🎉 Os números agora aparecem como "enviado" na interface!');
    console.log('');
    
  } catch (error) {
    console.error('');
    console.error('❌ ERRO ao marcar números:');
    console.error('   ', error.message);
    console.error('');
    console.error('💡 Verifique se o Render está online:');
    console.error('   ', API_URL);
    console.error('');
  }
}

// Executa
console.log('═══════════════════════════════════════════════════');
console.log('  MARCAR NÚMEROS COMO ENVIADOS');
console.log('═══════════════════════════════════════════════════');
console.log('');
marcarComoEnviados();
