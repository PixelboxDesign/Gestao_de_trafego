/**
 * Script de teste para verificar instalação do Chrome
 */

const { Client, LocalAuth } = require('whatsapp-web.js');
const fs = require('fs');
const path = require('path');

console.log('=== TESTE DE INSTALAÇÃO DO CHROME ===\n');

// Testar diferentes caminhos possíveis
const possiveisCaminhos = [
  process.env.PUPPETEER_EXECUTABLE_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
];

console.log('1. Testando caminhos do Chrome no sistema:');
possiveisCaminhos.forEach(caminho => {
  if (caminho && fs.existsSync(caminho)) {
    console.log(`   ✅ Encontrado: ${caminho}`);
  } else if (caminho) {
    console.log(`   ❌ Não existe: ${caminho}`);
  }
});

// Testar cache do Puppeteer
console.log('\n2. Testando cache do Puppeteer:');
const cachePaths = [
  '.cache/puppeteer',
  '/tmp/chrome',
  path.join(process.env.HOME || '/root', '.cache/puppeteer'),
];

cachePaths.forEach(cachePath => {
  if (fs.existsSync(cachePath)) {
    console.log(`   ✅ Existe: ${cachePath}`);
    try {
      const conteudo = fs.readdirSync(cachePath, { recursive: true });
      console.log(`      Arquivos: ${conteudo.length}`);
      conteudo.slice(0, 5).forEach(f => console.log(`      - ${f}`));
    } catch (e) {
      console.log(`      Erro ao ler: ${e.message}`);
    }
  } else {
    console.log(`   ❌ Não existe: ${cachePath}`);
  }
});

// Testar inicialização do Cliente
console.log('\n3. Testando inicialização do WhatsApp Web.js...');

async function testar() {
  try {
    const client = new Client({
      authStrategy: new LocalAuth({ dataPath: './.wwebjs_test' }),
      puppeteer: {
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-gpu',
        ],
      },
    });

    console.log('   ✅ Cliente criado com sucesso');
    
    client.on('qr', () => {
      console.log('   ✅ QR Code gerado - Chrome funcionando!');
      client.destroy();
      process.exit(0);
    });

    client.on('ready', () => {
      console.log('   ✅ Cliente pronto!');
      client.destroy();
      process.exit(0);
    });

    await client.initialize();
    
  } catch (error) {
    console.log('   ❌ Erro ao inicializar:');
    console.log(`      ${error.message}`);
    console.log('\n   Stack trace:');
    console.log(error.stack);
    process.exit(1);
  }
}

testar();

// Timeout de 30 segundos
setTimeout(() => {
  console.log('\n❌ Timeout - teste demorou mais de 30 segundos');
  process.exit(1);
}, 30000);
