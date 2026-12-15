require('dotenv').config();
const cloudinary = require('cloudinary').v2;

// Configurar Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

async function testarIDs() {
  console.log('\n📋 Configuração Cloudinary:');
  console.log('   Cloud Name:', process.env.CLOUDINARY_CLOUD_NAME || '❌ NÃO DEFINIDO');
  console.log('   API Key:', process.env.CLOUDINARY_API_KEY ? '✅ Configurado' : '❌ NÃO DEFINIDO');
  console.log('   API Secret:', process.env.CLOUDINARY_API_SECRET ? '✅ Configurado' : '❌ NÃO DEFINIDO');
  
  console.log('\n🔍 Testando diferentes public_ids...\n');
  
  const idsParaTestar = [
    'whatsapp-disparo-numeros',
    'whatsapp-disparo/whatsapp-disparo-numeros',
    'whatsapp-disparo-media',
    'whatsapp-disparo/whatsapp-disparo-media',
    'whatsapp-disparo-config',
    'whatsapp-disparo/whatsapp-disparo-config'
  ];
  
  for (const id of idsParaTestar) {
    try {
      const result = await cloudinary.api.resource(id, {
        resource_type: 'raw'
      });
      console.log(`✅ ENCONTRADO: "${id}"`);
      console.log(`   URL: ${result.secure_url}`);
      console.log(`   Tamanho: ${result.bytes} bytes`);
      console.log('');
    } catch (err) {
      if (err.error && err.error.http_code === 404) {
        console.log(`❌ NÃO ENCONTRADO: "${id}"`);
      } else {
        console.log(`⚠️  ERRO ao buscar "${id}":`);
        console.log('   Tipo:', err.constructor.name);
        console.log('   Message:', err.message);
        console.log('   Error Object:', JSON.stringify(err.error || err, null, 2));
      }
    }
  }
}

testarIDs().catch(console.error);
