/**
 * Script para testar se arquivos existem no Cloudinary
 */

require('dotenv').config();
const cloudinary = require('cloudinary').v2;
const axios = require('axios');

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

const CONFIG_ID = 'whatsapp-disparo-config';
const NUMEROS_ID = 'whatsapp-disparo-numeros';
const MEDIA_ID = 'whatsapp-disparo-media';

async function testarCloudinary() {
  console.log('🔍 Testando Cloudinary...\n');
  console.log('Cloud Name:', process.env.CLOUDINARY_CLOUD_NAME);
  console.log('');

  // Testar CONFIG
  console.log('1️⃣ Testando CONFIG...');
  try {
    const result = await cloudinary.api.resource(CONFIG_ID, {
      resource_type: 'raw'
    });
    const response = await axios.get(result.secure_url);
    console.log('✅ CONFIG existe no Cloudinary');
    console.log('   URL:', result.secure_url);
    console.log('   Horário:', response.data.horario_inicio, '-', response.data.horario_fim);
  } catch (err) {
    if (err.error && err.error.http_code === 404) {
      console.log('❌ CONFIG não existe no Cloudinary');
    } else {
      console.log('❌ Erro ao ler CONFIG:', err.message);
    }
  }
  console.log('');

  // Testar NÚMEROS
  console.log('2️⃣ Testando NÚMEROS...');
  try {
    const result = await cloudinary.api.resource(NUMEROS_ID, {
      resource_type: 'raw'
    });
    const response = await axios.get(result.secure_url);
    console.log('✅ NÚMEROS existem no Cloudinary');
    console.log('   URL:', result.secure_url);
    console.log('   Quantidade:', response.data.length, 'números');
  } catch (err) {
    if (err.error && err.error.http_code === 404) {
      console.log('❌ NÚMEROS não existem no Cloudinary');
    } else {
      console.log('❌ Erro ao ler NÚMEROS:', err.message);
    }
  }
  console.log('');

  // Testar MÍDIA
  console.log('3️⃣ Testando MÍDIA...');
  try {
    const result = await cloudinary.api.resource(MEDIA_ID, {
      resource_type: 'raw'
    });
    const response = await axios.get(result.secure_url);
    console.log('✅ MÍDIA existe no Cloudinary');
    console.log('   URL:', result.secure_url);
    console.log('   Imagens:', response.data.imagens?.length || 0);
    console.log('   Vídeos:', response.data.videos?.length || 0);
  } catch (err) {
    if (err.error && err.error.http_code === 404) {
      console.log('❌ MÍDIA não existe no Cloudinary');
    } else {
      console.log('❌ Erro ao ler MÍDIA:', err.message);
    }
  }
  console.log('');

  console.log('✅ Teste concluído!');
}

testarCloudinary().catch(err => {
  console.error('❌ Erro fatal:', err);
  process.exit(1);
});
