require('dotenv').config();
const cloudinary = require('cloudinary').v2;

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

async function listarArquivosRaw() {
  try {
    console.log('\n📋 Listando todos os arquivos RAW no Cloudinary...\n');
    
    const result = await cloudinary.api.resources({
      resource_type: 'raw',
      max_results: 100
    });
    
    console.log(`✅ Encontrados ${result.resources.length} arquivos:\n`);
    
    result.resources.forEach((resource, index) => {
      console.log(`${index + 1}. Public ID: "${resource.public_id}"`);
      console.log(`   URL: ${resource.secure_url}`);
      console.log(`   Tamanho: ${resource.bytes} bytes`);
      console.log(`   Criado em: ${resource.created_at}`);
      console.log('');
    });
    
    console.log('\n🔍 Procurando pelos arquivos esperados:\n');
    
    const esperados = [
      'whatsapp-disparo-config',
      'whatsapp-disparo-numeros',
      'whatsapp-disparo-media'
    ];
    
    esperados.forEach(id => {
      const encontrado = result.resources.find(r => r.public_id === id);
      if (encontrado) {
        console.log(`✅ "${id}" ENCONTRADO`);
      } else {
        console.log(`❌ "${id}" NÃO ENCONTRADO`);
      }
    });
    
  } catch (err) {
    console.error('❌ ERRO ao listar arquivos:');
    console.error('   Message:', err.message);
    if (err.error) {
      console.error('   Error:', JSON.stringify(err.error, null, 2));
    }
  }
}

listarArquivosRaw();
