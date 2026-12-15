require('dotenv').config();
const cloudinary = require('cloudinary').v2;

console.log('\n📋 Debug Completo das Variáveis:\n');
console.log('process.env.CLOUDINARY_CLOUD_NAME:', process.env.CLOUDINARY_CLOUD_NAME);
console.log('  Tipo:', typeof process.env.CLOUDINARY_CLOUD_NAME);
console.log('  Valor:', JSON.stringify(process.env.CLOUDINARY_CLOUD_NAME));

console.log('\nprocess.env.CLOUDINARY_API_KEY:', process.env.CLOUDINARY_API_KEY);
console.log('  Tipo:', typeof process.env.CLOUDINARY_API_KEY);
console.log('  Valor:', JSON.stringify(process.env.CLOUDINARY_API_KEY));

console.log('\nprocess.env.CLOUDINARY_API_SECRET:', process.env.CLOUDINARY_API_SECRET);
console.log('  Tipo:', typeof process.env.CLOUDINARY_API_SECRET);
console.log('  Valor:', JSON.stringify(process.env.CLOUDINARY_API_SECRET));

console.log('\n📋 Configuração do Cloudinary após .config():\n');

// Configurar Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

console.log('cloudinary.config().cloud_name:', cloudinary.config().cloud_name);
console.log('  Tipo:', typeof cloudinary.config().cloud_name);

console.log('\ncloudinary.config().api_key:', cloudinary.config().api_key);
console.log('  Tipo:', typeof cloudinary.config().api_key);

console.log('\ncloudinary.config().api_secret:', cloudinary.config().api_secret);
console.log('  Tipo:', typeof cloudinary.config().api_secret);

console.log('\n📋 Testando com String explícita:\n');

cloudinary.config({
  cloud_name: String(process.env.CLOUDINARY_CLOUD_NAME),
  api_key: String(process.env.CLOUDINARY_API_KEY),
  api_secret: String(process.env.CLOUDINARY_API_SECRET)
});

console.log('Após forçar String:');
console.log('  cloud_name:', cloudinary.config().cloud_name, '(tipo:', typeof cloudinary.config().cloud_name + ')');
console.log('  api_key:', cloudinary.config().api_key, '(tipo:', typeof cloudinary.config().api_key + ')');
console.log('  api_secret:', cloudinary.config().api_secret?.substring(0, 10) + '...', '(tipo:', typeof cloudinary.config().api_secret + ')');

console.log('\n📋 Testando requisição simples:\n');

async function testarRequisicao() {
  try {
    const result = await cloudinary.api.ping();
    console.log('✅ PING FUNCIONOU!');
    console.log('   Resposta:', JSON.stringify(result, null, 2));
  } catch (err) {
    console.error('❌ PING FALHOU:');
    console.error('   Message:', err.message);
    console.error('   Error:', JSON.stringify(err.error, null, 2));
  }
}

testarRequisicao();
