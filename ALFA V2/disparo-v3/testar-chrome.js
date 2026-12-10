const os = require('os');
const fs = require('fs');
const path = require('path');

console.log('====================================');
console.log('TESTE DE DETECÇÃO DO CHROME');
console.log('====================================\n');

console.log('Sistema operacional:', os.platform());
console.log('Arquitetura:', os.arch());
console.log('\n====================================');
console.log('VERIFICANDO CAMINHOS DO CHROME:');
console.log('====================================\n');

const windowsPaths = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    path.join(process.env.USERPROFILE || '', 'AppData\\Local\\Google\\Chrome\\Application\\chrome.exe')
];

windowsPaths.forEach((chromePath, index) => {
    const exists = fs.existsSync(chromePath);
    console.log(`${index + 1}. ${chromePath}`);
    console.log(`   Existe: ${exists ? '✓ SIM' : '✗ NÃO'}\n`);
});

console.log('====================================');
console.log('TESTANDO PUPPETEER:');
console.log('====================================\n');

const puppeteer = require('puppeteer');

(async () => {
    try {
        console.log('Tentando iniciar browser com Puppeteer...\n');
        
        const browser = await puppeteer.launch({
            headless: true,
            args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage',
                '--disable-accelerated-2d-canvas',
                '--no-first-run',
                '--no-zygote',
                '--disable-gpu'
            ]
        });
        
        console.log('✓ Browser iniciado com sucesso!');
        console.log('Versão:', await browser.version());
        
        await browser.close();
        console.log('✓ Browser fechado com sucesso!\n');
        
        console.log('====================================');
        console.log('RESULTADO: TUDO OK! ✓');
        console.log('====================================');
        
    } catch (error) {
        console.error('✗ ERRO ao iniciar browser:');
        console.error(error.message);
        console.error('\nStack completo:');
        console.error(error.stack);
        
        console.log('\n====================================');
        console.log('RESULTADO: FALHOU! ✗');
        console.log('====================================');
    }
})();
