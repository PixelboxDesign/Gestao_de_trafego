/**
 * Script para testar rotas POST e GET de CONFIG, NÚMEROS e MÍDIA
 */

const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');

// URL do servidor (ajuste se necessário)
const BASE_URL = process.env.TEST_URL || 'https://disparo-whatsapp-luna.onrender.com';

console.log('🧪 Testando rotas da API');
console.log('📍 URL:', BASE_URL);
console.log('');

async function testarConfig() {
  console.log('═══════════════════════════════════════════');
  console.log('1️⃣  TESTANDO CONFIG');
  console.log('═══════════════════════════════════════════');
  
  // GET antes de salvar
  console.log('\n📥 GET /api/disparo/config (antes)');
  try {
    const response = await axios.get(`${BASE_URL}/api/disparo/config`);
    console.log('✅ Resposta:', response.data);
  } catch (err) {
    console.log('❌ Erro:', err.response?.data || err.message);
  }
  
  // POST para salvar
  console.log('\n📤 POST /api/disparo/config');
  const novaConfig = {
    mensagem: 'Teste de persistência via script',
    enviar_imagens: true,
    quantidade_total: 100,
    intervalo_tipo: 'aleatorio',
    intervalo_min: 10,
    intervalo_max: 20,
    duracao_horas: 8,
    horario_inicio: '09:00',
    horario_fim: '18:00',
    pausar_fim_semana: true
  };
  
  try {
    const response = await axios.post(`${BASE_URL}/api/disparo/config`, novaConfig);
    console.log('✅ Resposta:', response.data);
  } catch (err) {
    console.log('❌ Erro:', err.response?.data || err.message);
  }
  
  // GET depois de salvar
  console.log('\n📥 GET /api/disparo/config (depois)');
  try {
    const response = await axios.get(`${BASE_URL}/api/disparo/config`);
    console.log('✅ Config carregado:', response.data.config);
    
    // Validar se salvou
    if (response.data.config.mensagem === novaConfig.mensagem) {
      console.log('✅ PERSISTÊNCIA OK: Config foi salvo corretamente!');
    } else {
      console.log('❌ PROBLEMA: Config não foi salvo corretamente');
    }
  } catch (err) {
    console.log('❌ Erro:', err.response?.data || err.message);
  }
}

async function testarNumeros() {
  console.log('\n═══════════════════════════════════════════');
  console.log('2️⃣  TESTANDO NÚMEROS');
  console.log('═══════════════════════════════════════════');
  
  // GET antes de salvar
  console.log('\n📥 GET /api/numeros (antes)');
  try {
    const response = await axios.get(`${BASE_URL}/api/numeros`);
    console.log('✅ Números atuais:', response.data.numeros?.length || 0);
  } catch (err) {
    console.log('❌ Erro:', err.response?.data || err.message);
  }
  
  // POST para salvar (simulando upload de CSV)
  console.log('\n📤 POST /api/numeros/upload');
  
  // Criar um JSON temporário com números de teste
  const numerosJson = JSON.stringify([
    '5511999999001',
    '5511999999002',
    '5511999999003',
    '5511999999004',
    '5511999999005'
  ]);
  
  fs.writeFileSync('./temp-numeros-teste.json', numerosJson);
  
  const form = new FormData();
  form.append('csv', fs.createReadStream('./temp-numeros-teste.json'), {
    filename: 'numeros-teste.json',
    contentType: 'application/json'
  });
  
  try {
    const response = await axios.post(`${BASE_URL}/api/numeros/upload`, form, {
      headers: form.getHeaders()
    });
    console.log('✅ Resposta:', response.data);
  } catch (err) {
    console.log('❌ Erro:', err.response?.data || err.message);
  }
  
  // Limpar arquivo temporário
  fs.unlinkSync('./temp-numeros-teste.json');
  
  // GET depois de salvar
  console.log('\n📥 GET /api/numeros (depois)');
  try {
    const response = await axios.get(`${BASE_URL}/api/numeros`);
    console.log('✅ Números carregados:', response.data.numeros?.length || 0);
    
    // Validar se salvou
    if (response.data.numeros && response.data.numeros.includes('5511999999001')) {
      console.log('✅ PERSISTÊNCIA OK: Números foram salvos corretamente!');
    } else {
      console.log('❌ PROBLEMA: Números não foram salvos corretamente');
    }
  } catch (err) {
    console.log('❌ Erro:', err.response?.data || err.message);
  }
}

async function testarMedia() {
  console.log('\n═══════════════════════════════════════════');
  console.log('3️⃣  TESTANDO MÍDIA');
  console.log('═══════════════════════════════════════════');
  
  // GET antes
  console.log('\n📥 GET /api/media (antes)');
  try {
    const response = await axios.get(`${BASE_URL}/api/media`);
    console.log('✅ Mídia atual:');
    console.log('   Imagens:', response.data.imagens?.length || 0);
    console.log('   Vídeos:', response.data.videos?.length || 0);
  } catch (err) {
    console.log('❌ Erro:', err.response?.data || err.message);
  }
  
  console.log('\nℹ️  POST /api/media/upload requer arquivo real');
  console.log('   Pule este teste ou faça upload manualmente pelo frontend');
  
  // GET depois
  console.log('\n📥 GET /api/media (depois)');
  try {
    const response = await axios.get(`${BASE_URL}/api/media`);
    console.log('✅ Mídia carregada:');
    console.log('   Imagens:', response.data.imagens?.length || 0);
    console.log('   Vídeos:', response.data.videos?.length || 0);
  } catch (err) {
    console.log('❌ Erro:', err.response?.data || err.message);
  }
}

async function rodarTestes() {
  try {
    await testarConfig();
    await testarNumeros();
    await testarMedia();
    
    console.log('\n═══════════════════════════════════════════');
    console.log('✅ TESTES CONCLUÍDOS!');
    console.log('═══════════════════════════════════════════\n');
  } catch (err) {
    console.error('\n❌ Erro fatal:', err.message);
    process.exit(1);
  }
}

rodarTestes();
