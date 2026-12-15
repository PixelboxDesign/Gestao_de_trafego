/**
 * Script para VERIFICAR o que está salvo no Cloudinary
 */

// URL da sua API no Render
const API_URL = 'https://disparo-whatsapp-luna.onrender.com';

async function verificarDisparados() {
  try {
    console.log('═══════════════════════════════════════════════════');
    console.log('  VERIFICAR DISPARADOS NO CLOUDINARY');
    console.log('═══════════════════════════════════════════════════');
    console.log('');
    console.log('🔍 Buscando dados...');
    console.log('');
    
    const response = await fetch(`${API_URL}/api/numeros`);
    const data = await response.json();
    
    console.log('📊 NÚMEROS TOTAL:', data.numeros.length);
    console.log('');
    
    console.log('📋 DISPARADOS (status salvo):');
    console.log('');
    
    const numerosParaVerificar = [
      '5511913170143',
      '5511911894023',
      '5511911384251',
      '5511911054021',
      '5511910906427',
      '5511910093995',
      '5511948981802'
    ];
    
    numerosParaVerificar.forEach(numero => {
      const status = data.disparados[numero];
      if (status) {
        console.log(`   ✅ ${numero}: ${status.status} (${status.timestamp})`);
        if (status.manualmente_marcado) {
          console.log(`      👆 Marcado manualmente!`);
        }
      } else {
        console.log(`   ❌ ${numero}: SEM STATUS (pendente)`);
      }
    });
    
    console.log('');
    console.log('📊 RESUMO GERAL:');
    const enviados = Object.values(data.disparados).filter(d => d.status === 'enviado').length;
    const erros = Object.values(data.disparados).filter(d => d.status === 'erro').length;
    const pendentes = data.numeros.length - enviados - erros;
    
    console.log(`   Total: ${data.numeros.length}`);
    console.log(`   Enviados: ${enviados}`);
    console.log(`   Erros: ${erros}`);
    console.log(`   Pendentes: ${pendentes}`);
    console.log('');
    
  } catch (error) {
    console.error('❌ ERRO:', error.message);
  }
}

// Executa
verificarDisparados();
