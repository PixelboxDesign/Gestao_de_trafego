const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const path = require('path');

// URL do Render (pegue a URL correta do seu deploy)
const BASE_URL = 'https://disparo-whatsapp-lana.onrender.com';

async function testarUploadEGet() {
  console.log('\n📤 ETAPA 1: Enviando números via POST...\n');
  
  try {
    // 1. Criar arquivo de teste com números
    const numerosPath = path.join(__dirname, 'test-numeros-temp.json');
    const numerosData = [
      '5511999999999',
      '5511888888888',
      '5511777777777'
    ];
    fs.writeFileSync(numerosPath, JSON.stringify(numerosData, null, 2));
    
    // 2. Enviar números via POST
    const formDataNumeros = new FormData();
    formDataNumeros.append('arquivo', fs.createReadStream(numerosPath));
    
    const responsePostNumeros = await axios.post(`${BASE_URL}/api/numeros/upload`, formDataNumeros, {
      headers: formDataNumeros.getHeaders()
    });
    
    console.log('✅ POST /api/numeros/upload - Sucesso!');
    console.log('   Status:', responsePostNumeros.status);
    console.log('   Resposta:', JSON.stringify(responsePostNumeros.data, null, 2));
    
    // Limpar arquivo temporário
    fs.unlinkSync(numerosPath);
    
  } catch (err) {
    console.error('❌ Erro ao enviar números:');
    console.error('   Message:', err.message);
    if (err.response) {
      console.error('   Status:', err.response.status);
      console.error('   Data:', err.response.data);
    }
  }
  
  console.log('\n📤 ETAPA 2: Enviando mídia via POST...\n');
  
  try {
    // 3. Criar arquivo de teste de imagem (copiar logotipo.png)
    const imagemOrigem = path.join(__dirname, '..', 'arquivos', 'logotipo.png');
    const imagemDestino = path.join(__dirname, 'test-imagem-temp.png');
    
    if (fs.existsSync(imagemOrigem)) {
      fs.copyFileSync(imagemOrigem, imagemDestino);
      
      // 4. Enviar imagem via POST
      const formDataMedia = new FormData();
      formDataMedia.append('media', fs.createReadStream(imagemDestino));
      
      const responsePostMedia = await axios.post(`${BASE_URL}/api/media/upload`, formDataMedia, {
        headers: formDataMedia.getHeaders()
      });
      
      console.log('✅ POST /api/media/upload - Sucesso!');
      console.log('   Status:', responsePostMedia.status);
      console.log('   Resposta:', JSON.stringify(responsePostMedia.data, null, 2));
      
      // Limpar arquivo temporário
      fs.unlinkSync(imagemDestino);
    } else {
      console.log('⚠️  Arquivo logotipo.png não encontrado, pulando upload de mídia');
    }
    
  } catch (err) {
    console.error('❌ Erro ao enviar mídia:');
    console.error('   Message:', err.message);
    if (err.response) {
      console.error('   Status:', err.response.status);
      console.error('   Data:', err.response.data);
    }
  }
  
  console.log('\n⏳ Aguardando 3 segundos para garantir sincronização...\n');
  await new Promise(resolve => setTimeout(resolve, 3000));
  
  console.log('\n📥 ETAPA 3: Lendo números via GET...\n');
  
  try {
    // 5. Ler números via GET
    const responseGetNumeros = await axios.get(`${BASE_URL}/api/numeros`);
    
    console.log('✅ GET /api/numeros - Sucesso!');
    console.log('   Status:', responseGetNumeros.status);
    console.log('   Total de números:', responseGetNumeros.data.length);
    console.log('   Números:', JSON.stringify(responseGetNumeros.data, null, 2));
    
  } catch (err) {
    console.error('❌ Erro ao ler números:');
    console.error('   Message:', err.message);
    if (err.response) {
      console.error('   Status:', err.response.status);
      console.error('   Data:', err.response.data);
    }
  }
  
  console.log('\n📥 ETAPA 4: Lendo mídia via GET...\n');
  
  try {
    // 6. Ler mídia via GET
    const responseGetMedia = await axios.get(`${BASE_URL}/api/media`);
    
    console.log('✅ GET /api/media - Sucesso!');
    console.log('   Status:', responseGetMedia.status);
    console.log('   Imagens:', responseGetMedia.data.imagens?.length || 0);
    console.log('   Vídeos:', responseGetMedia.data.videos?.length || 0);
    console.log('   Dados:', JSON.stringify(responseGetMedia.data, null, 2));
    
  } catch (err) {
    console.error('❌ Erro ao ler mídia:');
    console.error('   Message:', err.message);
    if (err.response) {
      console.error('   Status:', err.response.status);
      console.error('   Data:', err.response.data);
    }
  }
  
  console.log('\n✅ TESTE COMPLETO!\n');
}

testarUploadEGet().catch(console.error);
