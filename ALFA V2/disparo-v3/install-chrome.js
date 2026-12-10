#!/usr/bin/env node

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('=== INSTALAÇÃO DO CHROME ===\n');

const cacheDir = path.join(__dirname, '.cache', 'puppeteer');
const chromeDir = path.join(cacheDir, 'chrome');

console.log('1. Limpando cache antigo...');
try {
  if (fs.existsSync(chromeDir)) {
    execSync(`rm -rf "${chromeDir}"`, { stdio: 'inherit' });
    console.log('   ✅ Cache limpo\n');
  } else {
    console.log('   ℹ️  Sem cache anterior\n');
  }
} catch (e) {
  console.log('   ⚠️  Erro ao limpar:', e.message, '\n');
}

console.log('2. Instalando Chrome via Puppeteer...');
try {
  execSync('npx puppeteer browsers install chrome', { 
    stdio: 'inherit',
    env: { ...process.env, PUPPETEER_CACHE_DIR: cacheDir }
  });
  console.log('\n   ✅ Chrome instalado com sucesso\n');
} catch (e) {
  console.error('   ❌ Erro ao instalar Chrome:', e.message);
  process.exit(1);
}

console.log('3. Verificando instalação...');
if (fs.existsSync(cacheDir)) {
  console.log('   ✅ Diretório cache existe:', cacheDir);
  
  try {
    const listFiles = (dir, prefix = '') => {
      const items = fs.readdirSync(dir);
      items.forEach(item => {
        const fullPath = path.join(dir, item);
        const stats = fs.statSync(fullPath);
        if (stats.isDirectory()) {
          console.log(`   ${prefix}📁 ${item}/`);
          if (prefix.length < 12) { // Limita profundidade
            listFiles(fullPath, prefix + '  ');
          }
        } else {
          console.log(`   ${prefix}📄 ${item} (${(stats.size / 1024 / 1024).toFixed(2)} MB)`);
        }
      });
    };
    
    listFiles(cacheDir);
  } catch (e) {
    console.log('   ⚠️  Erro ao listar:', e.message);
  }
} else {
  console.error('   ❌ Diretório cache NÃO existe!');
  process.exit(1);
}

console.log('\n=== INSTALAÇÃO CONCLUÍDA ===');
