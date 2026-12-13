/**
 * TESTE DE CLOUDINARY - Verificar se credenciais funcionam
 */

require('dotenv').config();
const cloudinary = require('cloudinary').v2;
const axios = require('axios');

console.log('🧪 TESTE DE CLOUDINARY\n');
console.log('═══════════════════════════════════════════════════════════');

// Verifica ENVs
console.log('📋 Variáveis de Ambiente:');
console.log('   CLOUDINARY_CLOUD_NAME:', process.env.CLOUDINARY_CLOUD_NAME || '❌ NÃO DEFINIDO');
console.log('   CLOUDINARY_API_KEY:', process.env.CLOUDINARY_API_KEY || '❌ NÃO DEFINIDO');
console.log('   CLOUDINARY_API_SECRET:', process.env.CLOUDINARY_API_SECRET ? '✅ DEFINIDO' : '❌ NÃO DEFINIDO');
console.log('═══════════════════════════════════════════════════════════\n');

// Configura Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

async function testarCloudinary() {
  try {
    console.log('🔍 Teste 1: Verificar credenciais via API...');
    
    // Tenta listar recursos
    const result = await cloudinary.api.resources({
      resource_type: 'raw',
      max_results: 1
    });
    
    console.log('✅ Credenciais VÁLIDAS! Cloudinary acessível.');
    console.log('   Total de arquivos raw:', result.total_count || 0);
    console.log('═══════════════════════════════════════════════════════════\n');
    
    // Teste 2: Salvar arquivo de teste
    console.log('🔍 Teste 2: Salvar arquivo de teste...');
    
    const fs = require('fs').promises;
    const testData = {
      teste: true,
      timestamp: new Date().toISOString(),
      numeros: [11999887766, 11988776655]
    };
    
    const tempFile = './data/temp-teste.json';
    await fs.mkdir('./data', { recursive: true });
    await fs.writeFile(tempFile, JSON.stringify(testData, null, 2));
    
    const uploadResult = await cloudinary.uploader.upload(tempFile, {
      resource_type: 'raw',
      public_id: 'teste-persistencia',
      overwrite: true,
      invalidate: true,
    });
    
    console.log('✅ Arquivo salvo com sucesso!');
    console.log('   URL:', uploadResult.secure_url);
    console.log('   Public ID:', uploadResult.public_id);
    console.log('═══════════════════════════════════════════════════════════\n');
    
    // Teste 3: Ler arquivo de volta
    console.log('🔍 Teste 3: Ler arquivo de volta...');
    
    const resourceInfo = await cloudinary.api.resource('teste-persistencia', {
      resource_type: 'raw'
    });
    
    const response = await axios.get(resourceInfo.secure_url);
    console.log('✅ Arquivo lido com sucesso!');
    console.log('   Conteúdo:', JSON.stringify(response.data, null, 2));
    console.log('═══════════════════════════════════════════════════════════\n');
    
    // Teste 4: Verificar arquivos do sistema
    console.log('🔍 Teste 4: Verificar arquivos do sistema...');
    
    const arquivos = ['whatsapp-disparo-config', 'whatsapp-disparo-numeros', 'whatsapp-disparo-disparados'];
    
    for (const publicId of arquivos) {
      try {
        const resource = await cloudinary.api.resource(publicId, {
          resource_type: 'raw'
        });
        console.log(`   ✅ ${publicId} - EXISTE`);
        console.log(`      URL: ${resource.secure_url}`);
        console.log(`      Criado: ${resource.created_at}`);
        
        // Tenta ler o conteúdo
        const content = await axios.get(resource.secure_url);
        if (publicId.includes('numeros')) {
          console.log(`      Números salvos: ${content.data.length || 0}`);
        } else if (publicId.includes('disparados')) {
          console.log(`      Disparos salvos: ${Object.keys(content.data).length || 0}`);
        } else if (publicId.includes('config')) {
          console.log(`      Config: ${content.data.horario_inicio || 'N/A'} - ${content.data.horario_fim || 'N/A'}`);
        }
      } catch (err) {
        if (err.error && err.error.http_code === 404) {
          console.log(`   ❌ ${publicId} - NÃO EXISTE (precisa ser criado)`);
        } else {
          console.log(`   ⚠️  ${publicId} - ERRO: ${err.message}`);
        }
      }
    }
    
    console.log('═══════════════════════════════════════════════════════════\n');
    console.log('✅ TESTE COMPLETO!\n');
    
    // Limpa arquivo temporário
    try {
      await fs.unlink(tempFile);
    } catch {}
    
  } catch (err) {
    console.error('❌ ERRO NO TESTE:', err.message);
    if (err.error) {
      console.error('   Detalhes:', JSON.stringify(err.error, null, 2));
    }
    process.exit(1);
  }
}

testarCloudinary();
