require('dotenv').config();
const cloudinary = require('cloudinary').v2;
const fs = require('fs').promises;

// Configurar Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

async function testarUploadELeitura() {
  console.log('\n📋 Configuração Cloudinary:');
  console.log('   Cloud Name:', process.env.CLOUDINARY_CLOUD_NAME);
  console.log('   API Key:', process.env.CLOUDINARY_API_KEY);
  console.log('   API Secret:', process.env.CLOUDINARY_API_SECRET?.substring(0, 10) + '...');
  
  try {
    // 1. Criar arquivo temporário de teste
    console.log('\n1️⃣ Criando arquivo de teste...');
    const testData = { teste: 'dados de teste', timestamp: new Date().toISOString() };
    await fs.writeFile('./test-temp.json', JSON.stringify(testData, null, 2));
    console.log('✅ Arquivo criado');
    
    // 2. Fazer upload
    console.log('\n2️⃣ Fazendo upload para Cloudinary...');
    const uploadResult = await cloudinary.uploader.upload('./test-temp.json', {
      resource_type: 'raw',
      public_id: 'test-whatsapp-disparo',
      overwrite: true,
      invalidate: true,
    });
    console.log('✅ Upload realizado com sucesso!');
    console.log('   URL:', uploadResult.secure_url);
    console.log('   Public ID:', uploadResult.public_id);
    
    // 3. Tentar ler via API
    console.log('\n3️⃣ Tentando ler via cloudinary.api.resource()...');
    const apiResult = await cloudinary.api.resource('test-whatsapp-disparo', {
      resource_type: 'raw'
    });
    console.log('✅ Leitura via API funcionou!');
    console.log('   URL:', apiResult.secure_url);
    
    // 4. Fazer download do conteúdo
    console.log('\n4️⃣ Fazendo download do conteúdo...');
    const axios = require('axios');
    const response = await axios.get(apiResult.secure_url);
    console.log('✅ Download realizado!');
    console.log('   Dados:', JSON.stringify(response.data, null, 2));
    
    // Limpeza
    await fs.unlink('./test-temp.json');
    
    console.log('\n✅ TESTE COMPLETO - TUDO FUNCIONANDO!\n');
    
  } catch (err) {
    console.error('\n❌ ERRO:');
    console.error('   Tipo:', err.constructor.name);
    console.error('   Message:', err.message);
    if (err.error) {
      console.error('   Cloudinary Error:', JSON.stringify(err.error, null, 2));
    }
    if (err.response) {
      console.error('   HTTP Status:', err.response.status);
      console.error('   HTTP Data:', err.response.data);
    }
  }
}

testarUploadELeitura().catch(console.error);
