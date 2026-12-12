/**
 * Servidor Principal - Sistema de Disparo WhatsApp v3.0
 * Node.js + Express + WhatsApp Web.js
 */

// Carregar variáveis de ambiente
require('dotenv').config();

const express = require('express');
const path = require('path');
const fs = require('fs').promises;
const fsSync = require('fs'); // Para operações síncronas como existsSync
const multer = require('multer');
const { parse } = require('csv-parse/sync');
const cron = require('node-cron');
const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const axios = require('axios');

const app = express();
const PORT = process.env.PORT || 3000;

// URL da API WhatsApp Local (seu PC)
const WHATSAPP_API_URL = process.env.WHATSAPP_API_URL || 'http://localhost:8080';

// ─── Configuração Cloudinary ─────────────────────────────────────────────────

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME || 'seu-cloud-name',
  api_key: process.env.CLOUDINARY_API_KEY || 'sua-api-key',
  api_secret: process.env.CLOUDINARY_API_SECRET || 'sua-api-secret'
});

// ─── Configuração Puppeteer para WhatsApp Web.js ─────────────────────────────

// Força WhatsApp Web.js a usar nosso Puppeteer instalado
const puppeteer = require('puppeteer');

// ─── Middlewares ─────────────────────────────────────────────────────────────

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

// ─── Estado Global ───────────────────────────────────────────────────────────

const state = {
  whatsapp: {
    client: null,
    status: 'disconnected', // disconnected | qr | connecting | connected | error
    qr: null,
    numero: null,
  },
  campanha: {
    ativa: false,
    pausada: false,
    iniciada_em: null,
    index_atual: 0,
    timeout_id: null,
  },
  logs: [], // Array de logs (máximo 1000)
};

// ─── Funções Utilitárias ─────────────────────────────────────────────────────

function log(tipo, mensagem) {
  const entry = {
    timestamp: new Date().toISOString(),
    tipo, // info | success | error | warning
    mensagem,
  };
  state.logs.push(entry);
  if (state.logs.length > 1000) state.logs.shift(); // Mantém só últimos 1000
  console.log(`[${tipo.toUpperCase()}] ${mensagem}`);
}

async function lerJSON(arquivo) {
  try {
    const conteudo = await fs.readFile(arquivo, 'utf8');
    return JSON.parse(conteudo);
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

async function salvarJSON(arquivo, dados) {
  await fs.writeFile(arquivo, JSON.stringify(dados, null, 2), 'utf8');
}

async function garantirPasta(caminho) {
  try {
    await fs.mkdir(caminho, { recursive: true });
  } catch {}
}

// ─── Inicialização WhatsApp ──────────────────────────────────────────────────

async function iniciarWhatsApp() {
  console.log('\n╔═══════════════════════════════════════════════════════════════════╗');
  console.log('║   INICIALIZANDO WHATSAPP WEB.JS - DIAGNÓSTICO COMPLETO          ║');
  console.log('╚═══════════════════════════════════════════════════════════════════╝\n');
  
  // IMPORTANTE: Marca como "connecting" imediatamente
  state.whatsapp.status = 'disconnected';
  log('info', 'Inicializando WhatsApp Web.js...');
  
  // Detecta o caminho correto do Chrome instalado
  const path = require('path');
  const os = require('os');
  const cacheDir = path.join(__dirname, '.cache', 'puppeteer');
  
  let executablePath;
  
  // Detecta sistema operacional
  const isWindows = os.platform() === 'win32';
  const isLinux = os.platform() === 'linux';
  
  console.log('🖥️  [WHATSAPP] ═══ DETECÇÃO DO SISTEMA ═══');
  console.log('[WHATSAPP] Platform:', os.platform());
  console.log('[WHATSAPP] Arch:', os.arch());
  console.log('[WHATSAPP] Node version:', process.version);
  console.log('[WHATSAPP] IsWindows:', isWindows);
  console.log('[WHATSAPP] IsLinux:', isLinux);
  console.log('[WHATSAPP] __dirname:', __dirname);
  console.log('[WHATSAPP] cacheDir:', cacheDir);
  console.log('');
  
  if (isWindows) {
    console.log('🪟 [WHATSAPP] ═══ MODO WINDOWS ═══');
    // No Windows, tenta usar Chrome instalado do sistema
    const possiblePaths = [
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
      path.join(os.homedir(), 'AppData\\Local\\Google\\Chrome\\Application\\chrome.exe'),
    ];
    
    console.log('[WHATSAPP] Verificando', possiblePaths.length, 'caminhos possíveis:');
    
    for (let i = 0; i < possiblePaths.length; i++) {
      const chromePath = possiblePaths[i];
      const exists = fsSync.existsSync(chromePath);
      console.log(`[WHATSAPP] [${i + 1}/${possiblePaths.length}] ${chromePath}`);
      console.log(`[WHATSAPP]       Existe: ${exists ? '✅ SIM' : '❌ NÃO'}`);
      
      if (exists) {
        executablePath = chromePath;
        console.log(`[WHATSAPP]       >>> SELECIONADO! ✓`);
        break;
      }
    }
    
    // Se não encontrou Chrome do sistema, tenta Puppeteer
    if (!executablePath) {
      console.log('[WHATSAPP] ⚠️  Chrome do sistema não encontrado');
      console.log('[WHATSAPP] Tentando usar Chrome do Puppeteer...');
      
      try {
        executablePath = puppeteer.executablePath();
        console.log(`[WHATSAPP] ✅ Chrome do Puppeteer: ${executablePath}`);
        console.log(`[WHATSAPP]    Existe: ${fsSync.existsSync(executablePath) ? 'SIM' : 'NÃO'}`);
      } catch (e) {
        console.error('[WHATSAPP] ❌ ERRO ao obter executablePath do Puppeteer:', e.message);
        log('error', 'Chrome não encontrado. Instale o Google Chrome no Windows.');
        state.whatsapp.status = 'error';
        return;
      }
    }
    
  } else if (isLinux) {
    console.log('🐧 [WHATSAPP] ═══ MODO LINUX (RENDER) ═══');
    console.log('[WHATSAPP] Procurando chrome-headless-shell...');
    
    // No Linux (Render), procura chrome-headless-shell
    try {
      const chromeHeadlessDir = path.join(cacheDir, 'chrome-headless-shell');
      console.log('[WHATSAPP] chromeHeadlessDir:', chromeHeadlessDir);
      console.log('[WHATSAPP] Existe?', fsSync.existsSync(chromeHeadlessDir) ? 'SIM' : 'NÃO');
      
      if (fsSync.existsSync(chromeHeadlessDir)) {
        const versions = fsSync.readdirSync(chromeHeadlessDir).filter(d => d.startsWith('linux-'));
        console.log('[WHATSAPP] Versões encontradas:', versions);
        
        if (versions.length > 0) {
          const chromeExec = path.join(chromeHeadlessDir, versions[0], 'chrome-headless-shell-linux64', 'chrome-headless-shell');
          console.log('[WHATSAPP] Caminho completo:', chromeExec);
          console.log('[WHATSAPP] Arquivo existe?', fsSync.existsSync(chromeExec) ? 'SIM' : 'NÃO');
          
          if (fsSync.existsSync(chromeExec)) {
            executablePath = chromeExec;
            log('info', `Usando Chrome Headless Shell: ${executablePath}`);
          } else {
            console.warn('[WHATSAPP] ⚠️  Arquivo chrome-headless-shell não existe!');
          }
        } else {
          console.warn('[WHATSAPP] ⚠️  Nenhuma versão linux- encontrada!');
        }
      } else {
        console.warn('[WHATSAPP] ⚠️  Diretório chrome-headless-shell não existe!');
      }
    } catch (e) {
      console.error('[WHATSAPP] ❌ Erro ao procurar chrome-headless-shell:', e.message);
      log('warning', `Erro ao procurar chrome-headless-shell: ${e.message}`);
    }
    
    // Fallback: tenta o caminho padrão do Puppeteer
    if (!executablePath) {
      console.log('[WHATSAPP] Fallback: tentando Puppeteer padrão...');
      try {
        executablePath = puppeteer.executablePath();
        console.log(`[WHATSAPP] ✅ Puppeteer padrão: ${executablePath}`);
        log('info', `Usando Puppeteer padrão: ${executablePath}`);
      } catch (e) {
        console.error('[WHATSAPP] ❌ Erro ao obter executablePath:', e.message);
        log('error', `Erro ao obter executablePath: ${e.message}`);
      }
    }
  }
  
  if (!executablePath) {
    console.error('\n❌ [WHATSAPP] ═══════════════════════════════════════');
    console.error('❌ [WHATSAPP] NENHUM EXECUTÁVEL CHROME ENCONTRADO!');
    console.error('❌ [WHATSAPP] ═══════════════════════════════════════\n');
    state.whatsapp.status = 'error';
    return;
  }
  
  console.log('\n✅ [WHATSAPP] ═══ CHROME SELECIONADO ═══');
  console.log('[WHATSAPP] executablePath:', executablePath);
  console.log('');
  
  const puppeteerConfig = {
    headless: true,
    executablePath: executablePath,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-accelerated-2d-canvas',
      '--disable-gpu',
      '--no-first-run',
      '--no-zygote',
      '--disable-background-timer-throttling',
      '--disable-backgrounding-occluded-windows',
      '--disable-renderer-backgrounding',
      '--disable-features=site-per-process',
      '--disable-features=IsolateOrigins',
      '--disable-site-isolation-trials',
      '--disable-web-security',
      '--disable-features=VizDisplayCompositor',
    ],
  };
  
  console.log('🚀 [WHATSAPP] ═══ CONFIGURAÇÃO PUPPETEER ═══');
  console.log('[WHATSAPP] headless:', puppeteerConfig.headless);
  console.log('[WHATSAPP] timeout:', puppeteerConfig.timeout);
  console.log('[WHATSAPP] executablePath:', puppeteerConfig.executablePath);
  console.log('[WHATSAPP] args count:', puppeteerConfig.args.length);
  console.log('[WHATSAPP] args:', puppeteerConfig.args);
  console.log('');
  
  console.log('📱 [WHATSAPP] ═══ CRIANDO CLIENTE WHATSAPP ═══');
  
  // IMPORTANTE: Verifica se tem sessão salva
  const sessionPath = './.wwebjs_auth';
  const hasSession = fsSync.existsSync(sessionPath);
  
  console.log('[WHATSAPP] Sessão anterior existe?', hasSession);
  
  // Se tem sessão e status é error, remove a sessão
  if (hasSession && state.whatsapp.status === 'error') {
    console.log('[WHATSAPP] ⚠️  Sessão pode estar corrompida - removendo...');
    try {
      require('child_process').execSync(`rm -rf "${sessionPath}"`);
      console.log('[WHATSAPP] ✓ Sessão removida');
    } catch (e) {
      console.error('[WHATSAPP] Erro ao remover sessão:', e.message);
    }
  }
  
  state.whatsapp.client = new Client({
    authStrategy: new LocalAuth({ 
      dataPath: sessionPath,
      clientId: 'whatsapp-disparo'
    }),
    puppeteer: puppeteerConfig,
    webVersionCache: {
      type: 'remote',
      remotePath: 'https://raw.githubusercontent.com/wppconnect-team/wa-version/main/html/2.2410.1.html',
    },
    qrMaxRetries: 5, // Tenta gerar QR até 5 vezes
    // Configurações adicionais para estabilidade
    authTimeoutMs: 60000, // 60 segundos para autenticação
    restartOnAuthFail: true, // Reinicia se falhar autenticação
  });
  console.log('[WHATSAPP] ✓ Cliente criado');
  console.log('');

  console.log('🎧 [WHATSAPP] ═══ REGISTRANDO EVENT LISTENERS ═══');
  
  state.whatsapp.client.on('qr', async (qr) => {
    console.log('\n📱 [WHATSAPP] ►►► EVENTO: QR CODE GERADO ◄◄◄');
    console.log('[WHATSAPP] Timestamp:', new Date().toISOString());
    console.log('[WHATSAPP] QR length:', qr.length);
    console.log('[WHATSAPP] QR preview:', qr.substring(0, 50) + '...');
    log('info', 'QR Code gerado');
    state.whatsapp.status = 'qr';
    
    try {
      state.whatsapp.qr = await qrcode.toDataURL(qr);
      console.log('[WHATSAPP] ✓ QR Code convertido para data URL');
      console.log('[WHATSAPP] Data URL length:', state.whatsapp.qr.length);
    } catch (err) {
      console.error('[WHATSAPP] ❌ Erro ao converter QR:', err);
    }
  });

  state.whatsapp.client.on('loading_screen', (percent, message) => {
    console.log(`[WHATSAPP] ►►► EVENTO: LOADING ${percent}% - ${message}`);
    log('info', `Carregando: ${percent}% - ${message}`);
    state.whatsapp.status = 'connecting';
  });

  state.whatsapp.client.on('authenticated', () => {
    console.log('\n✅ [WHATSAPP] ►►► EVENTO: AUTHENTICATED ◄◄◄');
    console.log('[WHATSAPP] Timestamp:', new Date().toISOString());
    console.log('[WHATSAPP] QR foi escaneado com sucesso!');
    log('success', 'Autenticado com sucesso! Carregando WhatsApp...');
    state.whatsapp.status = 'connecting';
    state.whatsapp.qr = null;
  });

  state.whatsapp.client.on('ready', async () => {
    console.log('\n🎉 [WHATSAPP] ►►► EVENTO: READY ◄◄◄');
    log('success', 'WhatsApp conectado e pronto!');
    state.whatsapp.status = 'connected';
    state.whatsapp.qr = null;
    try {
      const info = state.whatsapp.client.info;
      state.whatsapp.numero = info?.wid?.user || null;
      console.log('[WHATSAPP] Número:', state.whatsapp.numero);
    } catch {}
  });

  state.whatsapp.client.on('disconnected', (reason) => {
    console.log('\n⚠️  [WHATSAPP] ►►► EVENTO: DISCONNECTED ◄◄◄');
    console.log('[WHATSAPP] Reason:', reason);
    log('warning', `Desconectado: ${reason}`);
    state.whatsapp.status = 'disconnected';
    state.whatsapp.qr = null;
    state.whatsapp.numero = null;
    
    // Auto-reconecta se foi por timeout de QR Code
    if (reason === 'Max qrcode retries reached') {
      console.log('[WHATSAPP] 🔄 QR expirou - gerando novo automaticamente em 3 segundos...');
      setTimeout(() => {
        console.log('[WHATSAPP] 🔄 Reiniciando para gerar novo QR...');
        iniciarWhatsApp();
      }, 3000);
    }
  });

  state.whatsapp.client.on('auth_failure', (msg) => {
    console.log('\n❌ [WHATSAPP] ►►► EVENTO: AUTH_FAILURE ◄◄◄');
    console.log('[WHATSAPP] Message:', msg);
    log('error', `Falha de autenticação: ${msg}`);
    state.whatsapp.status = 'error';
  });

  state.whatsapp.client.on('remote_session_saved', () => {
    console.log('\n💾 [WHATSAPP] ►►► EVENTO: REMOTE_SESSION_SAVED ◄◄◄');
    log('info', 'Sessão salva');
  });
  
  // Monitora mudanças de estado do WhatsApp
  state.whatsapp.client.on('change_state', (state_code) => {
    console.log('\n🔄 [WHATSAPP] ►►► EVENTO: CHANGE_STATE ◄◄◄');
    console.log('[WHATSAPP] State code:', state_code);
    // Estados: CONFLICT, CONNECTED, DEPRECATED_VERSION, OPENING, PAIRING, PROXYBLOCK, SMB_TOS_BLOCK, TIMEOUT, TOS_BLOCK, UNLAUNCHED, UNPAIRED, UNPAIRED_IDLE
    if (state_code === 'CONFLICT') {
      log('error', 'Sessão aberta em outro lugar!');
    } else if (state_code === 'TIMEOUT') {
      log('error', 'Timeout ao conectar - tente reconectar');
    } else if (state_code === 'UNPAIRED') {
      log('warning', 'WhatsApp desconectado - escaneie QR novamente');
    }
  });

  // Captura erros não tratados do Puppeteer
  state.whatsapp.client.pupBrowser?.on('disconnected', () => {
    console.log('\n🔌 [WHATSAPP] ►►► EVENTO: PUPPETEER BROWSER DISCONNECTED ◄◄◄');
    log('warning', 'Browser desconectado');
  });
  
  console.log('[WHATSAPP] ✓ Event listeners registrados');
  console.log('');

  console.log('🚀 [WHATSAPP] ═══ INICIANDO CLIENT.INITIALIZE() ═══');
  console.log('[WHATSAPP] Timestamp início:', new Date().toISOString());
  console.log('');
  
  // NÃO usa timeout - deixa o WhatsApp Web.js tentar até conseguir
  state.whatsapp.client.initialize()
    .then(() => {
      console.log('\n╔═══════════════════════════════════════════════════════════════════╗');
      console.log('║   ✅ CLIENT.INITIALIZE() RESOLVEU COM SUCESSO                    ║');
      console.log('╚═══════════════════════════════════════════════════════════════════╝');
      console.log('[WHATSAPP] ⏰ Timestamp conclusão:', new Date().toISOString());
      console.log('[WHATSAPP] 📊 Status atual:', state.whatsapp.status);
      console.log('[WHATSAPP] 📱 Número:', state.whatsapp.numero || 'Aguardando evento ready');
      console.log('[WHATSAPP] 🔑 QR disponível?', !!state.whatsapp.qr);
      
      if (state.whatsapp.status === 'connected') {
        log('success', '✅ WhatsApp conectado e operacional!');
      } else if (state.whatsapp.status === 'qr') {
        log('info', '📱 Aguardando escaneamento do QR Code');
      }
    })
    .catch(err => {
      console.error('\n❌ [WHATSAPP] ERRO NO CLIENT.INITIALIZE()');
      console.error('[WHATSAPP] Mensagem:', err.message);
      console.error('[WHATSAPP] Stack:', err.stack);
      log('error', `Erro ao conectar: ${err.message}`);
      state.whatsapp.status = 'error';
    });
  
  // ═══ TIMEOUT DE SEGURANÇA ═══
  // Se após 120 segundos ainda estiver em "disconnected", marca como error
  setTimeout(() => {
    if (state.whatsapp.status === 'disconnected') {
      console.log('\n╔═══════════════════════════════════════════════════════════════════╗');
      console.log('║   ⚠️  TIMEOUT: 120s EM DISCONNECTED                              ║');
      console.log('╚═══════════════════════════════════════════════════════════════════╝');
      console.log('[WHATSAPP] ⏱️ O WhatsApp travou na inicialização após 120 segundos');
      console.log('[WHATSAPP] Status atual:', state.whatsapp.status);
      console.log('[WHATSAPP] Cliente existe?', !!state.whatsapp.client);
      console.log('[WHATSAPP] QR disponível?', !!state.whatsapp.qr);
      console.log('[WHATSAPP] ');
      console.log('[WHATSAPP] 🔍 POSSÍVEIS CAUSAS:');
      console.log('[WHATSAPP]   1. Sessão corrompida (tente "Limpar Sessão")');
      console.log('[WHATSAPP]   2. Chrome não conseguiu inicializar (verifique logs do Puppeteer acima)');
      console.log('[WHATSAPP]   3. Memória insuficiente no Render (considere upgrade)');
      console.log('[WHATSAPP]   4. WhatsApp Web.js não emitiu evento "qr" ou "loading_screen"');
      console.log('[WHATSAPP] ');
      console.log('[WHATSAPP] 💡 AÇÕES RECOMENDADAS:');
      console.log('[WHATSAPP]   - Na interface, clique em "Limpar Sessão"');
      console.log('[WHATSAPP]   - Reinicie o serviço no Render (Manual Deploy > Clear build cache)');
      console.log('[WHATSAPP]   - Verifique se há erros do Puppeteer nos logs acima');
      log('error', '⏱️ Timeout: WhatsApp travou em "disconnected" após 120s. Clique em "Limpar Sessão" e reinicie.');
      state.whatsapp.status = 'error';
    } else {
      console.log('\n[WHATSAPP] ✅ Timeout check: Status mudou para "' + state.whatsapp.status + '" - inicialização em progresso');
    }
  }, 120000); // 120 segundos
  
  console.log('\n╔═══════════════════════════════════════════════════════════════════╗');
  console.log('║   FIM DA INICIALIZAÇÃO DO WHATSAPP WEB.JS                        ║');
  console.log('║   ⏱️ Timeout de segurança ativado (120 segundos)                 ║');
  console.log('╚═══════════════════════════════════════════════════════════════════╝\n');
}

// ─── Rotas Principais ────────────────────────────────────────────────────────

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    whatsapp: state.whatsapp.status,
    whatsappClient: state.whatsapp.client ? 'exists' : 'null',
    whatsappQR: state.whatsapp.qr ? 'exists' : 'null',
    campanha_ativa: state.campanha.ativa,
  });
});

app.get('/api/debug/whatsapp', (req, res) => {
  const os = require('os');
  const path = require('path');
  
  // Verifica Chrome
  const cacheDir = path.join(__dirname, '.cache', 'puppeteer');
  const chromeHeadlessDir = path.join(cacheDir, 'chrome-headless-shell');
  
  let chromeStatus = 'not_found';
  let chromePath = null;
  
  if (fsSync.existsSync(chromeHeadlessDir)) {
    try {
      const versions = fsSync.readdirSync(chromeHeadlessDir).filter(d => d.startsWith('linux-'));
      if (versions.length > 0) {
        chromePath = path.join(chromeHeadlessDir, versions[0], 'chrome-headless-shell-linux64', 'chrome-headless-shell');
        chromeStatus = fsSync.existsSync(chromePath) ? 'found' : 'path_not_found';
      }
    } catch (e) {
      chromeStatus = 'error: ' + e.message;
    }
  }
  
  res.json({
    whatsapp: {
      status: state.whatsapp.status,
      client: state.whatsapp.client ? 'initialized' : 'null',
      qr: state.whatsapp.qr ? 'exists' : 'null',
      numero: state.whatsapp.numero,
    },
    system: {
      platform: os.platform(),
      arch: os.arch(),
      uptime: process.uptime(),
      memory: {
        total: Math.round(os.totalmem() / 1024 / 1024) + 'MB',
        free: Math.round(os.freemem() / 1024 / 1024) + 'MB',
        used: Math.round((os.totalmem() - os.freemem()) / 1024 / 1024) + 'MB',
      },
    },
    chrome: {
      status: chromeStatus,
      path: chromePath,
      cacheDir: cacheDir,
      exists: fsSync.existsSync(cacheDir),
    },
    logs: state.logs.slice(-10)
  });
});

// ─── Rotas de Status ─────────────────────────────────────────────────────────

app.get('/api/status', async (req, res) => {
  const numeros = await lerJSON('./data/numeros.json') || [];
  const disparados = await lerJSON('./data/disparados.json') || {};
  const config = await lerJSON('./data/config.json') || {};
  
  const enviados = Object.values(disparados).filter(d => d.status === 'enviado').length;
  const erros = Object.values(disparados).filter(d => d.status === 'erro').length;
  const pendentes = numeros.length - enviados - erros;
  
  res.json({
    whatsapp: {
      status: state.whatsapp.status,
      numero: state.whatsapp.numero,
    },
    campanha: {
      ativa: state.campanha.ativa,
      pausada: state.campanha.pausada,
      iniciada_em: state.campanha.iniciada_em,
    },
    estatisticas: {
      total: numeros.length,
      enviados,
      erros,
      pendentes,
    },
    config,
  });
});

// ─── Rotas WhatsApp ──────────────────────────────────────────────────────────

app.get('/api/whatsapp/status', (req, res) => {
  console.log(`📡 [API] GET /api/whatsapp/status - Status atual: ${state.whatsapp.status}, Numero: ${state.whatsapp.numero}, Cliente: ${state.whatsapp.client ? 'existe' : 'null'}`);
  
  // CORREÇÃO: Se status é 'connecting' por mais de 20s, verifica se já conectou de verdade
  if (state.whatsapp.status === 'connecting' && state.whatsapp.client) {
    try {
      // Tenta pegar info do cliente para verificar se realmente conectou
      if (state.whatsapp.client.info && state.whatsapp.client.info.wid) {
        console.log('📱 [API] Cliente em connecting MAS tem info! Atualizando para connected...');
        state.whatsapp.status = 'connected';
        state.whatsapp.numero = state.whatsapp.client.info.wid.user;
        state.whatsapp.qr = null;
        log('success', `✅ WhatsApp conectado! Número: ${state.whatsapp.numero}`);
      }
    } catch (err) {
      console.log('⚠️ [API] Cliente ainda não tem info disponível:', err.message);
    }
  }
  
  const response = {
    status: state.whatsapp.status,
    numero: state.whatsapp.numero,
  };
  
  // Adiciona informações extras se estiver em estado problemático
  if (state.whatsapp.status === 'disconnected' || state.whatsapp.status === 'error') {
    response.clienteExiste = !!state.whatsapp.client;
    response.uptime = Math.floor(process.uptime());
    response.diagnostico = {
      mensagem: state.whatsapp.status === 'error' 
        ? 'Erro na inicialização. Clique em "Limpar Sessão" e "Reconectar".'
        : 'Aguardando inicialização do WhatsApp...',
      acoes: state.whatsapp.status === 'error'
        ? ['Limpar Sessão', 'Reconectar', 'Verificar logs do servidor']
        : ['Aguardar até 120 segundos', 'Se não mudar, clicar em "Reconectar"']
    };
  }
  
  res.json(response);
});

app.get('/api/whatsapp/qr', (req, res) => {
  // CORREÇÃO: Retorna QR se ele existir, independente do status
  // Isso resolve o bug onde status vira 'disconnected' após 5 retries mas o QR ainda é válido
  if (state.whatsapp.qr) {
    console.log(`📱 [API] GET /api/whatsapp/qr - QR disponível! Status: ${state.whatsapp.status}`);
    res.json({ 
      disponivel: true, 
      qr: state.whatsapp.qr,
      status: state.whatsapp.status 
    });
  } else {
    console.log(`📱 [API] GET /api/whatsapp/qr - QR NÃO disponível. Status: ${state.whatsapp.status}`);
    res.json({ 
      disponivel: false, 
      qr: null, 
      status: state.whatsapp.status 
    });
  }
});

app.post('/api/whatsapp/desconectar', async (req, res) => {
  try {
    if (state.whatsapp.client) {
      await state.whatsapp.client.logout();
      await state.whatsapp.client.destroy();
      state.whatsapp.client = null;
    }
    state.whatsapp.status = 'disconnected';
    state.whatsapp.qr = null;
    state.whatsapp.numero = null;
    log('info', 'WhatsApp desconectado manualmente');
    res.json({ ok: true });
  } catch (err) {
    log('error', `Erro ao desconectar: ${err.message}`);
    res.status(500).json({ ok: false, erro: err.message });
  }
});

app.post('/api/whatsapp/limpar-sessao', async (req, res) => {
  console.log('🗑️ [API-LIMPAR-SESSAO] Requisição para limpar sessão recebida');
  
  try {
    // Destrói cliente se existir
    if (state.whatsapp.client) {
      console.log('[API-LIMPAR-SESSAO] Destruindo cliente...');
      try {
        await state.whatsapp.client.destroy();
      } catch (err) {
        console.warn('[API-LIMPAR-SESSAO] Erro ao destruir cliente (ignorando):', err.message);
      }
      state.whatsapp.client = null;
    }
    
    // Remove pasta de sessão
    const sessionPath = './.wwebjs_auth';
    const fsp = require('fs').promises;
    
    if (fsSync.existsSync(sessionPath)) {
      console.log('[API-LIMPAR-SESSAO] Removendo pasta de sessão:', sessionPath);
      await fsp.rm(sessionPath, { recursive: true, force: true });
      console.log('[API-LIMPAR-SESSAO] ✓ Sessão removida com sucesso');
    }
    
    // Reseta estado
    state.whatsapp.status = 'disconnected';
    state.whatsapp.qr = null;
    state.whatsapp.numero = null;
    
    log('success', '🗑️ Sessão do WhatsApp limpa com sucesso');
    res.json({ ok: true, mensagem: 'Sessão limpa. Clique em Reconectar para gerar novo QR Code.' });
    
  } catch (err) {
    console.error('[API-LIMPAR-SESSAO] Erro:', err);
    log('error', `Erro ao limpar sessão: ${err.message}`);
    res.status(500).json({ ok: false, erro: err.message });
  }
});

// ROTA DE EMERGÊNCIA: Gera QR Code de teste para verificar se o problema é o WhatsApp ou o frontend
app.get('/api/whatsapp/qr-teste', async (req, res) => {
  console.log('🧪 [API-QR-TESTE] Gerando QR Code de teste');
  
  try {
    // Gera um QR Code de teste com texto simples
    const qrcode = require('qrcode');
    const textoTeste = 'WhatsApp Test - ' + new Date().toISOString();
    const qrDataURL = await qrcode.toDataURL(textoTeste);
    
    console.log('[API-QR-TESTE] ✓ QR Code de teste gerado');
    
    res.json({
      ok: true,
      qr: qrDataURL,
      mensagem: 'QR Code de teste gerado. Se você conseguir ver este QR, o problema está no WhatsApp Web.js, não no frontend.',
      texto: textoTeste
    });
    
  } catch (err) {
    console.error('[API-QR-TESTE] Erro:', err);
    res.status(500).json({ ok: false, erro: err.message });
  }
});

app.post('/api/whatsapp/reconectar', async (req, res) => {
  console.log('═══════════════════════════════════════════════════════════════════');
  console.log('🔄 [API-RECONECTAR] REQUISIÇÃO RECEBIDA');
  console.log('═══════════════════════════════════════════════════════════════════');
  console.log('⏰ Timestamp:', new Date().toISOString());
  console.log('📍 IP:', req.ip);
  console.log('🌐 User-Agent:', req.get('user-agent'));
  
  try {
    log('info', '🔄 Tentando reconectar WhatsApp...');
    
    // Passo 1: Desconecta se já está conectado
    console.log('\n[API-RECONECTAR] Passo 1: Verificando cliente existente');
    console.log('[API-RECONECTAR] state.whatsapp.client existe?', !!state.whatsapp.client);
    console.log('[API-RECONECTAR] state.whatsapp.status:', state.whatsapp.status);
    
    if (state.whatsapp.client) {
      console.log('[API-RECONECTAR] Cliente existe - destruindo...');
      try {
        await state.whatsapp.client.destroy();
        console.log('[API-RECONECTAR] ✓ Cliente destruído com sucesso');
      } catch (err) {
        console.warn('[API-RECONECTAR] ⚠️ Erro ao destruir (ignorando):', err.message);
      }
      state.whatsapp.client = null;
      console.log('[API-RECONECTAR] ✓ Cliente setado para null');
    } else {
      console.log('[API-RECONECTAR] Nenhum cliente existente para destruir');
    }
    
    // Passo 1.5: Se status anterior era 'error', limpar sessão corrompida
    if (state.whatsapp.status === 'error') {
      console.log('\n[API-RECONECTAR] Passo 1.5: Status anterior era ERROR - limpando sessão');
      try {
        const sessionPath = './.wwebjs_auth';
        const fsp = require('fs').promises;
        
        if (fsSync.existsSync(sessionPath)) {
          console.log('[API-RECONECTAR] Pasta de sessão encontrada, removendo...');
          await fsp.rm(sessionPath, { recursive: true, force: true });
          console.log('[API-RECONECTAR] ✓ Sessão removida com sucesso');
          log('warning', '🗑️ Sessão corrompida removida - nova sessão será criada');
        } else {
          console.log('[API-RECONECTAR] Pasta de sessão não existe (não precisa remover)');
        }
      } catch (err) {
        console.warn('[API-RECONECTAR] ⚠️ Erro ao remover sessão (ignorando):', err.message);
      }
    }
    
    // Passo 2: Reseta estado
    console.log('\n[API-RECONECTAR] Passo 2: Resetando estado');
    state.whatsapp.status = 'disconnected';
    state.whatsapp.qr = null;
    state.whatsapp.numero = null;
    console.log('[API-RECONECTAR] ✓ Estado resetado:', {
      status: state.whatsapp.status,
      qr: state.whatsapp.qr,
      numero: state.whatsapp.numero
    });
    
    // Passo 3: Tenta reconectar
    console.log('\n[API-RECONECTAR] Passo 3: Chamando iniciarWhatsApp()');
    console.log('[API-RECONECTAR] Timestamp início:', new Date().toISOString());
    
    const startTime = Date.now();
    await iniciarWhatsApp();
    const duration = Date.now() - startTime;
    
    console.log('[API-RECONECTAR] ✓ iniciarWhatsApp() completou');
    console.log('[API-RECONECTAR] Duração:', duration + 'ms');
    console.log('[API-RECONECTAR] Timestamp fim:', new Date().toISOString());
    console.log('[API-RECONECTAR] Status final:', state.whatsapp.status);
    console.log('[API-RECONECTAR] QR disponível?', !!state.whatsapp.qr);
    
    console.log('\n═══════════════════════════════════════════════════════════════════');
    console.log('✅ [API-RECONECTAR] SUCESSO - Enviando resposta');
    console.log('═══════════════════════════════════════════════════════════════════');
    
    res.json({ 
      ok: true, 
      status: state.whatsapp.status,
      qr_disponivel: !!state.whatsapp.qr,
      timestamp: new Date().toISOString()
    });
    
  } catch (err) {
    console.error('\n═══════════════════════════════════════════════════════════════════');
    console.error('❌ [API-RECONECTAR] ERRO CAPTURADO');
    console.error('═══════════════════════════════════════════════════════════════════');
    console.error('[API-RECONECTAR] Tipo:', err.name);
    console.error('[API-RECONECTAR] Mensagem:', err.message);
    console.error('[API-RECONECTAR] Stack completo:');
    console.error(err.stack);
    
    log('error', `❌ Erro ao reconectar: ${err.message}`);
    
    res.status(500).json({ 
      ok: false, 
      erro: err.message,
      stack: err.stack,
      timestamp: new Date().toISOString()
    });
  }
});

// ─── Rotas de Logs ───────────────────────────────────────────────────────────

app.get('/api/logs', (req, res) => {
  const limit = parseInt(req.query.limit) || 100;
  res.json(state.logs.slice(-limit).reverse());
});

// ─── Inicialização do Servidor ───────────────────────────────────────────────

async function iniciar() {
  // Garantir pastas necessárias
  await garantirPasta('./data');
  await garantirPasta('./media');
  await garantirPasta('./uploads');
  
  // Criar arquivos padrão se não existirem
  if (!(await lerJSON('./data/numeros.json'))) {
    await salvarJSON('./data/numeros.json', []);
  }
  if (!(await lerJSON('./data/disparados.json'))) {
    await salvarJSON('./data/disparados.json', {});
  }
  if (!(await lerJSON('./data/config.json'))) {
    await salvarJSON('./data/config.json', {
      mensagem: '',
      enviar_imagens: true,
      quantidade_total: 1000,
      intervalo_tipo: 'aleatorio',
      intervalo_min: 30,
      intervalo_max: 60,
      duracao_horas: 8,
      horario_inicio: '09:00',
      horario_fim: '18:00',
      pausar_fim_semana: true,
    });
  }
  
  // ⚡ IMPORTANTE: Iniciar servidor HTTP PRIMEIRO (não bloqueante)
  app.listen(PORT, () => {
    console.log(`\n🚀 Servidor rodando em http://localhost:${PORT}`);
    console.log(`📱 WhatsApp status: ${state.whatsapp.status}`);
    console.log(`⏳ WhatsApp será inicializado em background...\n`);
    
    // Iniciar keep-alive interno (pinga a si mesmo)
    if (process.env.RENDER_EXTERNAL_URL) {
      setInterval(() => {
        require('http').get(`${process.env.RENDER_EXTERNAL_URL}/health`);
      }, 10 * 60 * 1000);
    }
  });
  
  // ⚡ Iniciar WhatsApp em BACKGROUND (não bloqueia o servidor)
  setTimeout(() => {
    log('info', 'Iniciando WhatsApp Web.js...');
    iniciarWhatsApp();
  }, 3000);
}

// ─── Tratamento de Erros ─────────────────────────────────────────────────────

process.on('unhandledRejection', (err) => {
  log('error', `Unhandled rejection: ${err.message}`);
});

process.on('uncaughtException', (err) => {
  log('error', `Uncaught exception: ${err.message}`);
});

// ─── Start ───────────────────────────────────────────────────────────────────

iniciar().catch(err => {
  console.error('❌ Erro fatal ao iniciar:', err);
  process.exit(1);
});


// ─── Configuração de Upload (Multer + Cloudinary) ───────────────────────────

// Storage para CSV/JSON (local temporário)
const localStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadsDir = path.join(__dirname, 'uploads');
    fs.mkdir(uploadsDir, { recursive: true })
      .then(() => cb(null, uploadsDir))
      .catch(err => cb(err));
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + file.originalname);
  }
});

// Storage para Mídia (Cloudinary)
const cloudinaryStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'whatsapp-disparo',
    allowed_formats: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'mp4', 'mov', 'avi', 'webm'],
    resource_type: 'auto', // Detecta automaticamente se é imagem ou vídeo
    public_id: (req, file) => `media-${Date.now()}-${file.originalname.split('.')[0]}`
  }
});

// Upload para CSV/JSON
const uploadLocal = multer({
  storage: localStorage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB para CSV/JSON
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['text/csv', 'application/json'];
    if (allowedTypes.includes(file.mimetype) || file.mimetype === 'text/plain') {
      cb(null, true);
    } else {
      cb(new Error('Formato não permitido. Use CSV ou JSON.'));
    }
  }
});

// Upload para Mídia (Cloudinary)
const uploadMedia = multer({
  storage: cloudinaryStorage,
  limits: { fileSize: 16 * 1024 * 1024 }, // 16MB
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/', 'video/'];
    const isAllowed = allowedTypes.some(type => file.mimetype.startsWith(type));
    
    if (isAllowed) {
      cb(null, true);
    } else {
      cb(new Error('Formato não permitido. Use imagens ou vídeos.'));
    }
  }
});

// ─── Rotas de Números ────────────────────────────────────────────────────────

app.get('/api/numeros', async (req, res) => {
  try {
    const numeros = await lerJSON('./data/numeros.json') || [];
    const disparados = await lerJSON('./data/disparados.json') || {};
    res.json({ numeros, disparados });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

app.post('/api/numeros/upload', uploadLocal.single('csv'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ ok: false, erro: 'Nenhum arquivo enviado' });
    }
    
    const fileContent = await fs.readFile(req.file.path, 'utf8');
    const numerosAtuais = await lerJSON('./data/numeros.json') || [];
    const setNumeros = new Set(numerosAtuais);
    
    let adicionados = 0;
    
    // Detecta o tipo de arquivo pelo mimetype ou extensão
    const isJSON = req.file.mimetype === 'application/json' || req.file.originalname.endsWith('.json');
    
    if (isJSON) {
      // Processa JSON: espera array de strings ["75960000698", "11999555615"]
      try {
        const numerosJSON = JSON.parse(fileContent);
        
        if (!Array.isArray(numerosJSON)) {
          throw new Error('JSON deve ser um array de números');
        }
        
        for (const numero of numerosJSON) {
          const limpo = String(numero).replace(/\D/g, '');
          if (limpo.length >= 10 && limpo.length <= 15 && !setNumeros.has(limpo)) {
            setNumeros.add(limpo);
            adicionados++;
          }
        }
        
      } catch (err) {
        await fs.unlink(req.file.path).catch(() => {});
        return res.status(400).json({ ok: false, erro: `Erro ao processar JSON: ${err.message}` });
      }
      
    } else {
      // Processa CSV: cada linha é um número
      const linhas = fileContent.split('\n');
      
      for (const linha of linhas) {
        const limpo = linha.replace(/\D/g, '');
        if (limpo.length >= 10 && limpo.length <= 15 && !setNumeros.has(limpo)) {
          setNumeros.add(limpo);
          adicionados++;
        }
      }
    }
    
    const novosNumeros = [...setNumeros].sort();
    await salvarJSON('./data/numeros.json', novosNumeros);
    
    // Limpar arquivo temporário
    await fs.unlink(req.file.path).catch(() => {});
    
    log('success', `${adicionados} números adicionados via ${isJSON ? 'JSON' : 'CSV'}`);
    res.json({ ok: true, adicionados, total: novosNumeros.length });
    
  } catch (err) {
    log('error', `Erro ao processar arquivo: ${err.message}`);
    console.error('Erro detalhado no upload de números:', err);
    res.status(500).json({ ok: false, erro: err.message });
  }
});

app.delete('/api/numeros/limpar', async (req, res) => {
  try {
    await salvarJSON('./data/numeros.json', []);
    await salvarJSON('./data/disparados.json', {});
    log('warning', 'Todos os números foram excluídos');
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, erro: err.message });
  }
});

// ─── Rotas de Mídia ──────────────────────────────────────────────────────────

app.get('/api/media', async (req, res) => {
  try {
    // Ler mídia do Cloudinary (armazenada em data/media.json)
    const mediaData = await lerJSON('./data/media.json') || [];
    
    const imagens = mediaData.filter(m => m.resource_type === 'image');
    const videos = mediaData.filter(m => m.resource_type === 'video');
    
    res.json({ 
      imagens: imagens.map(m => ({ nome: m.public_id, url: m.url })),
      videos: videos.map(m => ({ nome: m.public_id, url: m.url })),
      total: mediaData.length 
    });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

app.post('/api/media/upload', uploadMedia.array('imagens', 10), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ ok: false, erro: 'Nenhuma mídia enviada' });
    }
    
    // Arquivos já foram enviados para Cloudinary pelo multer
    // Vamos salvar as URLs em um arquivo JSON
    const mediaData = req.files.map(file => ({
      url: file.path, // URL do Cloudinary
      public_id: file.filename, // ID do Cloudinary
      format: file.format,
      resource_type: file.resource_type, // 'image' ou 'video'
      size: file.bytes,
      uploaded_at: new Date().toISOString()
    }));
    
    // Salvar URLs no arquivo data/media.json
    await salvarJSON('./data/media.json', mediaData);
    
    const imagensCount = mediaData.filter(m => m.resource_type === 'image').length;
    const videosCount = mediaData.filter(m => m.resource_type === 'video').length;
    
    log('success', `${imagensCount} imagens e ${videosCount} vídeos enviados para Cloudinary`);
    res.json({ 
      ok: true, 
      imagens: imagensCount, 
      videos: videosCount, 
      total: req.files.length,
      urls: mediaData.map(m => m.url)
    });
    
  } catch (err) {
    log('error', `Erro ao processar mídia: ${err.message}`);
    console.error('Erro detalhado no upload de mídia:', err);
    res.status(500).json({ ok: false, erro: err.message });
  }
});

app.delete('/api/media/:public_id', async (req, res) => {
  try {
    const public_id = req.params.public_id;
    
    // Deletar do Cloudinary
    await cloudinary.uploader.destroy(public_id);
    
    // Atualizar data/media.json
    const mediaData = await lerJSON('./data/media.json') || [];
    const novaMedia = mediaData.filter(m => m.public_id !== public_id);
    await salvarJSON('./data/media.json', novaMedia);
    
    log('info', `Mídia ${public_id} excluída do Cloudinary`);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, erro: err.message });
  }
});

// ─── Rotas de Config/Disparo ─────────────────────────────────────────────────

app.get('/api/disparo/config', async (req, res) => {
  try {
    const config = await lerJSON('./data/config.json') || {};
    res.json({ ok: true, config });
  } catch (err) {
    res.status(500).json({ ok: false, erro: err.message });
  }
});

app.post('/api/disparo/config', async (req, res) => {
  try {
    await salvarJSON('./data/config.json', req.body);
    log('info', 'Configuração de disparo salva');
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, erro: err.message });
  }
});

app.post('/api/disparo/iniciar', async (req, res) => {
  try {
    if (state.campanha.ativa) {
      return res.json({ ok: false, erro: 'Campanha já está ativa' });
    }
    
    if (state.whatsapp.status !== 'connected') {
      return res.json({ ok: false, erro: 'WhatsApp não está conectado' });
    }
    
    const numeros = await lerJSON('./data/numeros.json') || [];
    if (numeros.length === 0) {
      return res.json({ ok: false, erro: 'Nenhum número cadastrado' });
    }
    
    const config = await lerJSON('./data/config.json') || {};
    if (!config.mensagem) {
      return res.json({ ok: false, erro: 'Configure a mensagem primeiro' });
    }
    
    state.campanha.ativa = true;
    state.campanha.pausada = false;
    state.campanha.iniciada_em = new Date().toISOString();
    state.campanha.index_atual = 0;
    
    log('success', 'Campanha de disparo iniciada!');
    res.json({ ok: true });
    
    // Iniciar loop de envio
    iniciarLoopDisparo();
    
  } catch (err) {
    res.status(500).json({ ok: false, erro: err.message });
  }
});

app.post('/api/disparo/pausar', async (req, res) => {
  state.campanha.pausada = !state.campanha.pausada;
  log('info', state.campanha.pausada ? 'Campanha pausada' : 'Campanha retomada');
  res.json({ ok: true, pausada: state.campanha.pausada });
});

app.post('/api/disparo/parar', async (req, res) => {
  state.campanha.ativa = false;
  state.campanha.pausada = false;
  if (state.campanha.timeout_id) {
    clearTimeout(state.campanha.timeout_id);
  }
  log('warning', 'Campanha parada manualmente');
  res.json({ ok: true });
});

app.post('/api/disparo/pular', async (req, res) => {
  state.campanha.index_atual++;
  log('info', 'Número atual pulado');
  res.json({ ok: true });
});

// ─── Rotas de Teste ──────────────────────────────────────────────────────────

app.post('/api/teste/enviar', async (req, res) => {
  try {
    const { numero, mensagem, midias, modo, configuracao } = req.body;
    
    // Validações
    if (!numero) {
      return res.json({ ok: false, erro: 'Número não informado' });
    }
    
    if (!mensagem && (!midias || midias.length === 0)) {
      return res.json({ ok: false, erro: 'Informe pelo menos uma mensagem ou mídia' });
    }
    
    if (state.whatsapp.status !== 'connected') {
      return res.json({ ok: false, erro: 'WhatsApp não está conectado' });
    }
    
    // Limpa o número
    const numeroLimpo = numero.replace(/\D/g, '');
    if (numeroLimpo.length < 10 || numeroLimpo.length > 15) {
      return res.json({ ok: false, erro: 'Número inválido' });
    }
    
    const chatId = `${numeroLimpo}@c.us`;
    
    // Se for envio programado, agenda
    if (modo === 'programado' && configuracao) {
      // TODO: Implementar fila de envio programado
      return res.json({ ok: false, erro: 'Envio programado ainda não implementado. Use envio rápido.' });
    }
    
    // Envio rápido
    try {
      // Envia mensagem de texto
      if (mensagem) {
        await state.whatsapp.client.sendMessage(chatId, mensagem);
        log('success', `[TESTE] Mensagem enviada para ${numeroLimpo}`);
      }
      
      // Envia mídias selecionadas
      if (midias && midias.length > 0) {
        const MessageMedia = require('whatsapp-web.js').MessageMedia;
        
        for (const nomeArquivo of midias) {
          const caminhoCompleto = `./media/${nomeArquivo}`;
          
          // Verifica se arquivo existe
          try {
            await fs.access(caminhoCompleto);
          } catch {
            log('warning', `[TESTE] Arquivo não encontrado: ${nomeArquivo}`);
            continue;
          }
          
          const media = MessageMedia.fromFilePath(caminhoCompleto);
          await state.whatsapp.client.sendMessage(chatId, media);
          
          const ext = nomeArquivo.split('.').pop().toLowerCase();
          const isVideo = ['mp4', 'mov', 'avi', 'webm', 'mkv'].includes(ext);
          
          log('success', `[TESTE] ${isVideo ? '🎥 Vídeo' : '🖼️ Imagem'} enviado: ${nomeArquivo}`);
        }
      }
      
      res.json({ 
        ok: true, 
        mensagem: 'Teste enviado com sucesso!',
        detalhes: {
          numero: numeroLimpo,
          mensagem: !!mensagem,
          midias: midias?.length || 0
        }
      });
      
    } catch (err) {
      log('error', `[TESTE] Erro ao enviar para ${numeroLimpo}: ${err.message}`);
      res.json({ ok: false, erro: `Erro ao enviar: ${err.message}` });
    }
    
  } catch (err) {
    log('error', `[TESTE] Erro geral: ${err.message}`);
    res.status(500).json({ ok: false, erro: err.message });
  }
});

// ─── Loop de Disparo ─────────────────────────────────────────────────────────

async function iniciarLoopDisparo() {
  const numeros = await lerJSON('./data/numeros.json') || [];
  const disparados = await lerJSON('./data/disparados.json') || {};
  const config = await lerJSON('./data/config.json') || {};
  
  while (state.campanha.ativa && state.campanha.index_atual < numeros.length) {
    // Se pausado, aguarda
    while (state.campanha.pausada) {
      await new Promise(r => setTimeout(r, 1000));
    }
    
    // Verifica horário permitido
    const agora = new Date();
    const horaAtual = agora.getHours() * 60 + agora.getMinutes();
    const [hi, mi] = config.horario_inicio.split(':').map(Number);
    const [hf, mf] = config.horario_fim.split(':').map(Number);
    const horaInicio = hi * 60 + mi;
    const horaFim = hf * 60 + mf;
    
    if (horaAtual < horaInicio || horaAtual > horaFim) {
      log('warning', 'Fora do horário de operação — aguardando...');
      await new Promise(r => setTimeout(r, 60000)); // Aguarda 1 min
      continue;
    }
    
    // Verifica fim de semana
    if (config.pausar_fim_semana && (agora.getDay() === 0 || agora.getDay() === 6)) {
      log('warning', 'Fim de semana — aguardando segunda-feira...');
      await new Promise(r => setTimeout(r, 3600000)); // Aguarda 1 hora
      continue;
    }
    
    const numero = numeros[state.campanha.index_atual];
    
    // Pula se já foi enviado
    if (disparados[numero] && disparados[numero].status === 'enviado') {
      state.campanha.index_atual++;
      continue;
    }
    
    // Envia mensagem
    try {
      const chatId = `${numero}@c.us`;
      await state.whatsapp.client.sendMessage(chatId, config.mensagem);
      
      // Envia mídias (imagens e vídeos) se configurado
      if (config.enviar_imagens) {
        const arquivos = await fs.readdir('./media');
        
        // Processa até 10 arquivos (imagens + vídeos)
        for (const arquivo of arquivos.slice(0, 10)) {
          const ext = arquivo.split('.').pop().toLowerCase();
          const isVideo = ['mp4', 'mov', 'avi', 'webm', 'mkv'].includes(ext);
          
          const MessageMedia = require('whatsapp-web.js').MessageMedia;
          const media = MessageMedia.fromFilePath(`./media/${arquivo}`);
          
          await state.whatsapp.client.sendMessage(chatId, media);
          
          log('info', `  └─ ${isVideo ? '🎥 Vídeo' : '🖼️ Imagem'} enviado: ${arquivo}`);
        }
      }
      
      disparados[numero] = {
        timestamp: new Date().toISOString(),
        status: 'enviado',
        erro: null
      };
      
      log('success', `✅ Enviado para ${numero}`);
      
    } catch (err) {
      disparados[numero] = {
        timestamp: new Date().toISOString(),
        status: 'erro',
        erro: err.message
      };
      
      log('error', `❌ Erro ao enviar para ${numero}: ${err.message}`);
    }
    
    // Salva progresso
    await salvarJSON('./data/disparados.json', disparados);
    
    // Calcula intervalo
    let intervalo;
    if (config.intervalo_tipo === 'aleatorio') {
      intervalo = Math.random() * (config.intervalo_max - config.intervalo_min) + config.intervalo_min;
    } else {
      intervalo = config.intervalo_min;
    }
    
    log('info', `⏳ Aguardando ${Math.floor(intervalo)} segundos...`);
    
    // Aguarda intervalo
    await new Promise(r => {
      state.campanha.timeout_id = setTimeout(r, intervalo * 1000);
    });
    
    state.campanha.index_atual++;
  }
  
  // Fim da campanha
  state.campanha.ativa = false;
  log('success', '🎉 Campanha concluída!');
}
