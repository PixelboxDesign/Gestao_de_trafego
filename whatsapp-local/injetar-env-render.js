/**
 * Script para injetar variáveis de ambiente no Render automaticamente
 */

const axios = require('axios');
const fs = require('fs');
const path = require('path');

// Configurações (você vai preencher depois)
const RENDER_API_KEY = 'SEU_RENDER_API_KEY_AQUI'; // Obtenha em: https://dashboard.render.com/u/settings#api-keys
const SERVICE_ID = 'SEU_SERVICE_ID_AQUI'; // Ex: srv-abc123def456

// Lê URL do ngrok atual
function obterUrlNgrok() {
    try {
        const http = require('http');
        return new Promise((resolve, reject) => {
            http.get('http://127.0.0.1:4040/api/tunnels', (res) => {
                let data = '';
                res.on('data', chunk => data += chunk);
                res.on('end', () => {
                    const tunnels = JSON.parse(data);
                    const publicUrl = tunnels.tunnels.find(t => t.proto === 'https')?.public_url;
                    resolve(publicUrl);
                });
            }).on('error', reject);
        });
    } catch (err) {
        console.error('Erro ao obter URL do ngrok:', err.message);
        return null;
    }
}

// Lê variáveis do .env do disparo-v3
function lerEnvDisparo() {
    const envPath = path.join(__dirname, '..', 'ALFA V2', 'disparo-v3', '.env');
    const content = fs.readFileSync(envPath, 'utf8');
    
    const env = {};
    content.split('\n').forEach(line => {
        line = line.trim();
        if (line && !line.startsWith('#')) {
            const [key, ...valueParts] = line.split('=');
            if (key && valueParts.length > 0) {
                env[key.trim()] = valueParts.join('=').trim();
            }
        }
    });
    
    return env;
}

// Injeta variáveis no Render via API
async function injetarNoRender(ngrokUrl) {
    console.log('\n╔═══════════════════════════════════════════════════════════╗');
    console.log('║   🚀 INJETANDO VARIÁVEIS NO RENDER                       ║');
    console.log('╚═══════════════════════════════════════════════════════════╝\n');
    
    // Lê variáveis do .env
    const env = lerEnvDisparo();
    
    // Sobrescreve URL com ngrok atual
    env.WHATSAPP_API_URL = ngrokUrl;
    env.PORT = '10000';
    env.NODE_ENV = 'production';
    
    console.log('📋 Variáveis a serem injetadas:');
    Object.entries(env).forEach(([key, value]) => {
        const displayValue = key.includes('SECRET') || key.includes('KEY') 
            ? value.substring(0, 10) + '...' 
            : value;
        console.log(`   ${key}: ${displayValue}`);
    });
    
    console.log('\n🔄 Enviando para Render...');
    
    try {
        // Monta array de variáveis no formato do Render
        const envVars = Object.entries(env).map(([key, value]) => ({
            key,
            value
        }));
        
        // Chama API do Render
        const response = await axios.patch(
            `https://api.render.com/v1/services/${SERVICE_ID}/env-vars`,
            envVars,
            {
                headers: {
                    'Authorization': `Bearer ${RENDER_API_KEY}`,
                    'Content-Type': 'application/json'
                }
            }
        );
        
        console.log('\n✅ SUCESSO! Variáveis injetadas no Render!');
        console.log('📊 Total de variáveis:', Object.keys(env).length);
        console.log('\n💡 Próximo passo: Faça deploy manual no Render');
        console.log('   https://dashboard.render.com/');
        
        return true;
        
    } catch (err) {
        console.error('\n❌ ERRO ao injetar variáveis:');
        
        if (err.response) {
            console.error('   Status:', err.response.status);
            console.error('   Mensagem:', err.response.data?.message || err.response.statusText);
            
            if (err.response.status === 401) {
                console.error('\n🔑 API Key inválida ou expirada.');
                console.error('   Obtenha nova em: https://dashboard.render.com/u/settings#api-keys');
            } else if (err.response.status === 404) {
                console.error('\n🔍 Service ID não encontrado.');
                console.error('   Verifique se o SERVICE_ID está correto.');
            }
        } else {
            console.error('   ', err.message);
        }
        
        return false;
    }
}

// Função principal
async function main() {
    console.log('═══════════════════════════════════════════════════════════');
    console.log('  INJETOR DE VARIÁVEIS DE AMBIENTE - RENDER');
    console.log('═══════════════════════════════════════════════════════════\n');
    
    // Verifica configuração
    if (RENDER_API_KEY === 'SEU_RENDER_API_KEY_AQUI' || SERVICE_ID === 'SEU_SERVICE_ID_AQUI') {
        console.error('❌ ERRO: Configure RENDER_API_KEY e SERVICE_ID no arquivo injetar-env-render.js\n');
        console.log('📝 Como obter:');
        console.log('   1. API Key: https://dashboard.render.com/u/settings#api-keys');
        console.log('   2. Service ID: Vá no seu serviço, copie o ID da URL (srv-xxxx)\n');
        process.exit(1);
    }
    
    // Obtém URL do ngrok
    console.log('🔍 Obtendo URL do ngrok...');
    const ngrokUrl = await obterUrlNgrok();
    
    if (!ngrokUrl) {
        console.error('❌ ERRO: ngrok não está rodando ou não foi possível obter a URL');
        console.error('   Certifique-se de que o ngrok está rodando: ngrok http 8080\n');
        process.exit(1);
    }
    
    console.log('✅ URL do ngrok:', ngrokUrl);
    
    // Injeta no Render
    const sucesso = await injetarNoRender(ngrokUrl);
    
    if (sucesso) {
        console.log('\n╔═══════════════════════════════════════════════════════════╗');
        console.log('║   ✅ VARIÁVEIS CONFIGURADAS COM SUCESSO!                 ║');
        console.log('╚═══════════════════════════════════════════════════════════╝\n');
    } else {
        process.exit(1);
    }
}

// Executa
if (require.main === module) {
    main().catch(err => {
        console.error('Erro fatal:', err);
        process.exit(1);
    });
}

module.exports = { injetarNoRender, obterUrlNgrok };
