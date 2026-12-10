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
  console.log('\n   ✅ Chrome baixado com sucesso\n');
} catch (e) {
  console.error('   ❌ Erro ao baixar Chrome:', e.message);
  process.exit(1);
}

console.log('3. Verificando e extraindo ZIPs...');
const chromeHeadlessDir = path.join(cacheDir, 'chrome-headless-shell');
if (fs.existsSync(chromeHeadlessDir)) {
  try {
    const items = fs.readdirSync(chromeHeadlessDir);
    const zips = items.filter(f => f.endsWith('.zip'));
    
    console.log(`   Encontrados ${zips.length} ZIPs`);
    
    zips.forEach(zipFile => {
      const zipPath = path.join(chromeHeadlessDir, zipFile);
      const version = zipFile.split('-')[0]; // Ex: 131.0.6778.204
      const extractDir = path.join(chromeHeadlessDir, `linux-${version}`);
      
      console.log(`   Extraindo ${zipFile}...`);
      
      // Cria diretório se não existe
      if (!fs.existsSync(extractDir)) {
        fs.mkdirSync(extractDir, { recursive: true });
      }
      
      // Extrai o ZIP
      try {
        execSync(`unzip -o "${zipPath}" -d "${extractDir}"`, { stdio: 'pipe' });
        console.log(`   ✅ Extraído para ${extractDir}`);
      } catch (e) {
        console.log(`   ⚠️  Erro ao extrair (pode já estar extraído): ${e.message}`);
      }
    });
    
  } catch (e) {
    console.log('   ⚠️  Erro ao processar ZIPs:', e.message);
  }
}

console.log('\n4. Verificando executáveis...');
if (fs.existsSync(cacheDir)) {
  console.log('   ✅ Diretório cache existe:', cacheDir);
  
  try {
    const findExecutables = (dir, depth = 0) => {
      if (depth > 5) return;
      
      const items = fs.readdirSync(dir);
      items.forEach(item => {
        const fullPath = path.join(dir, item);
        const stats = fs.statSync(fullPath);
        
        if (stats.isDirectory()) {
          findExecutables(fullPath, depth + 1);
        } else if (item === 'chrome-headless-shell' || item === 'chrome') {
          const isExec = (stats.mode & 0o111) !== 0;
          console.log(`   ${isExec ? '✅' : '❌'} ${fullPath} (${isExec ? 'executável' : 'não executável'})`);
        }
      });
    };
    
    findExecutables(cacheDir);
  } catch (e) {
    console.log('   ⚠️  Erro ao procurar executáveis:', e.message);
  }
} else {
  console.error('   ❌ Diretório cache NÃO existe!');
  process.exit(1);
}

console.log('\n=== INSTALAÇÃO CONCLUÍDA ===');
