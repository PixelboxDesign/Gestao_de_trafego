/**
 * Servidor Frontend - Sistema de Disparo WhatsApp v3.0
 * Render.com - Faz proxy para WhatsApp API Local + PostgreSQL
 */

// Carregar variáveis de ambiente
require('dotenv').config();

const express = require('express');
const path = require('path');
const multer = require('multer');
const { parse } = require('csv-parse/sync');
const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const axios = require('axios');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

// URL da API WhatsApp Local (seu PC)
const WHATSAPP_API_URL = process.env.WHATSAPP_API_URL || 'http://localhost:8080';

console.log('🌐 Configuração do Servidor:');
console.log('   PORT:', PORT);
console.log('   WHATSAPP_API_URL:', WHATSAPP_API_URL);
console.log('   DATABASE_URL:', process.env.DATABASE_URL ? 'Configurado ✅' : 'Não configurado ❌');

// ─── Configuração Cloudinary ─────────────────────────────────────────────────

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME || 'seu-cloud-name',
  api_key: process.env.CLOUDINARY_API_KEY || 'sua-api-key',
  api_secret: process.env.CLOUDINARY_API_SECRET || 'sua-api-secret'
});

// ─── Middlewares ─────────────────────────────────────────────────────────────

// CORS - permite requests do frontend
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept');
  
  // Desabilita cache para JSON/API
  if (req.url.includes('/api/') || req.url.endsWith('.js')) {
    res.header('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.header('Pragma', 'no-cache');
    res.header('Expires', '0');
  }
  
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(express.static('public', {
  maxAge: 0,  // Desabilita cache de arquivos estáticos
  etag: false
}));

// ─── Estado Global (dados + múltiplas sessões WhatsApp) ──────────────────────

const state = {
  campanha: {
    ativa: false,
    pausada: false,
    iniciada_em: null,
    index_atual: 0,
    timeout_id: null,
  },
  // 🔄 NOVO: Sistema de múltiplas sessões WhatsApp
  sessoes: [
    // Cada sessão representa um número WhatsApp conectado
    // Exemplo:
    // {
    //   id: 'whatsapp-1',
    //   numero: '+5511XXXX1111',
    //   status: 'conectado' | 'desconectado' | 'conectando',
    //   mensagensHoje: 15,
    //   limiteDaily: 40,
    //   ultimoEnvio: 1734180000000,
    //   qrCode: 'data:image/png;base64...',
    //   conectadoEm: '2024-12-14T10:30:00Z'
    // }
  ],
  // Configurações de rodízio
  rodizio: {
    ativo: true,
    limite_por_numero: 40,
    estrategia: 'aleatorio', // 'aleatorio' ou 'round-robin'
    resetar_meia_noite: true,
    ultimo_reset: null,
    proximo_indice: 0 // Para estratégia round-robin
  },
  logs: [],
  cache: {
    numeros: { data: null, timestamp: 0 },
    disparados: { data: null, timestamp: 0 },
    config: { data: null, timestamp: 0 },
    media: { data: null, timestamp: 0 },
    sessoes: { data: null, timestamp: 0 }, // NOVO: cache de sessões
  }
};

// Cache duration: 2 minutos
const CACHE_DURATION = 2 * 60 * 1000;

// ─── Funções Utilitárias ─────────────────────────────────────────────────────

function log(tipo, mensagem, categoria = null) {
  const entry = {
    timestamp: new Date().toISOString(),
    tipo,
    mensagem,
    origem: 'render',
  };
  
  if (categoria) {
    entry.categoria = categoria;
  }
  
  state.logs.push(entry);
  if (state.logs.length > 1000) state.logs.shift();
  console.log(`[${tipo.toUpperCase()}] ${mensagem}`);
}

const fs = require('fs').promises;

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

// ─── Cache Inteligente (reduz requests Cloudinary) ──────────────────────────

async function lerNumerosComCache() {
  const agora = Date.now();
  
  // Se cache válido, retorna
  if (state.cache.numeros.data && (agora - state.cache.numeros.timestamp) < CACHE_DURATION) {
    console.log('📦 Cache HIT: Números (', state.cache.numeros.data.length, 'números)');
    return state.cache.numeros.data;
  }
  
  // Cache expirado, lê do Cloudinary
  console.log('🔄 Cache MISS: Lendo números do Cloudinary...');
  let numeros = await lerNumerosCloudinary();
  if (!numeros) {
    numeros = await lerJSON('./data/numeros.json') || [];
  }
  
  // Atualiza cache
  state.cache.numeros = { data: numeros, timestamp: agora };
  await salvarJSON('./data/numeros.json', numeros);
  
  return numeros;
}

async function lerDisparadosComCache() {
  const agora = Date.now();
  
  // Se cache válido, retorna
  if (state.cache.disparados.data && (agora - state.cache.disparados.timestamp) < CACHE_DURATION) {
    console.log('📦 Cache HIT: Disparados');
    return state.cache.disparados.data;
  }
  
  // Cache expirado, lê do Cloudinary
  console.log('🔄 Cache MISS: Lendo disparados do Cloudinary...');
  let disparados = await lerDisparadosCloudinary();
  if (!disparados) {
    disparados = await lerJSON('./data/disparados.json') || {};
  }
  
  // Atualiza cache
  state.cache.disparados = { data: disparados, timestamp: agora };
  await salvarJSON('./data/disparados.json', disparados);
  
  return disparados;
}

async function lerConfigComCache() {
  const agora = Date.now();
  
  // Se cache válido, retorna
  if (state.cache.config.data && (agora - state.cache.config.timestamp) < CACHE_DURATION) {
    console.log('📦 Cache HIT: Config');
    return state.cache.config.data;
  }
  
  // Cache expirado, lê do Cloudinary
  console.log('🔄 Cache MISS: Lendo config do Cloudinary...');
  let config = await lerConfigCloudinary();
  if (!config) {
    try {
      config = await db.getConfig();
    } catch {
      config = await lerJSON('./data/config.json') || {
        horario_inicio: process.env.CONFIG_HORARIO_INICIO || '09:00',
        horario_fim: process.env.CONFIG_HORARIO_FIM || '18:00',
        pausar_fim_semana: process.env.CONFIG_PAUSAR_FIM_SEMANA !== 'false',
        intervalo_min: parseInt(process.env.CONFIG_INTERVALO_MIN) || 30,
        intervalo_max: parseInt(process.env.CONFIG_INTERVALO_MAX) || 60,
      };
    }
  }
  
  // Atualiza cache
  state.cache.config = { data: config, timestamp: agora };
  await salvarJSON('./data/config.json', config);
  
  return config;
}

async function lerMediaComCache() {
  const agora = Date.now();
  
  // Se cache válido, retorna
  if (state.cache.media.data && (agora - state.cache.media.timestamp) < CACHE_DURATION) {
    console.log('📦 Cache HIT: Mídia');
    return state.cache.media.data;
  }
  
  // Cache expirado, lê do Cloudinary
  console.log('🔄 Cache MISS: Lendo mídia do Cloudinary...');
  let media = await lerMediaCloudinary();
  if (!media) {
    media = await lerJSON('./data/media.json') || { imagens: [], videos: [] };
  }
  
  // Atualiza cache
  state.cache.media = { data: media, timestamp: agora };
  await salvarJSON('./data/media.json', media);
  
  return media;
}

async function salvarDisparadosComCache(disparados) {
  // Salva no Cloudinary
  await salvarDisparadosCloudinary(disparados);
  
  // Atualiza cache
  state.cache.disparados = { data: disparados, timestamp: Date.now() };
  
  // Salva cache local
  await salvarJSON('./data/disparados.json', disparados);
}

function invalidarCache(tipo) {
  if (tipo === 'all') {
    state.cache.numeros = { data: null, timestamp: 0 };
    state.cache.disparados = { data: null, timestamp: 0 };
    state.cache.config = { data: null, timestamp: 0 };
    state.cache.media = { data: null, timestamp: 0 };
    state.cache.sessoes = { data: null, timestamp: 0 };
    console.log('🗑️ Cache invalidado completamente');
  } else if (state.cache[tipo]) {
    state.cache[tipo] = { data: null, timestamp: 0 };
    console.log(`🗑️ Cache invalidado: ${tipo}`);
  }
}

// ─── Gerenciamento de Múltiplas Sessões WhatsApp ────────────────────────────

/**
 * Adiciona uma nova sessão WhatsApp ao sistema
 */
function adicionarSessao(sessionId, limiteDaily = 40) {
  const novaSessao = {
    id: sessionId,
    numero: null, // Será preenchido após conexão
    status: 'conectando',
    mensagensHoje: 0,
    limiteDaily: limiteDaily,
    ultimoEnvio: null,
    qrCode: null,
    conectadoEm: null,
    erros: 0
  };
  
  state.sessoes.push(novaSessao);
  log('info', `📱 Nova sessão adicionada: ${sessionId}`);
  
  return novaSessao;
}

/**
 * Remove uma sessão WhatsApp
 */
function removerSessao(sessionId) {
  const index = state.sessoes.findIndex(s => s.id === sessionId);
  if (index !== -1) {
    state.sessoes.splice(index, 1);
    log('info', `🗑️ Sessão removida: ${sessionId}`);
    return true;
  }
  return false;
}

/**
 * Atualiza status de uma sessão
 */
function atualizarSessao(sessionId, updates) {
  const sessao = state.sessoes.find(s => s.id === sessionId);
  if (sessao) {
    Object.assign(sessao, updates);
    return sessao;
  }
  return null;
}

/**
 * Busca uma sessão por ID
 */
function buscarSessao(sessionId) {
  return state.sessoes.find(s => s.id === sessionId);
}

/**
 * Retorna sessões disponíveis para envio (conectadas e abaixo do limite)
 */
async function sessoesDisponiveis() {
  // 🔄 BUSCA SESSÕES EM TEMPO REAL DO WHATSAPP-LOCAL
  const result = await chamarAPILocal('/api/status');
  
  if (!result.ok || !result.data || !result.data.sessoes) {
    return [];
  }
  
  const sessoesRemote = result.data.sessoes;
  
  // Filtra apenas as conectadas
  const disponiveis = sessoesRemote.filter(s => s.status === 'connected');
  
  // Mapeia para o formato esperado pelo rodízio
  return disponiveis.map(s => ({
    id: s.id,
    status: 'conectado',
    numero: s.numero,
    nome: s.nome,
    mensagensHoje: s.enviosRealizados || 0,
    limiteDaily: state.rodizio?.limite_por_numero || 40
  }));
}

/**
 * Seleciona próxima sessão para envio baseado na estratégia configurada
 */
async function selecionarProximaSessao() {
  const disponiveis = await sessoesDisponiveis();
  
  if (disponiveis.length === 0) {
    log('warning', '⚠️ Nenhuma sessão disponível para envio');
    return null;
  }
  
  if (state.rodizio.estrategia === 'aleatorio') {
    // Estratégia aleatória
    const index = Math.floor(Math.random() * disponiveis.length);
    return disponiveis[index];
  } else {
    // Estratégia round-robin
    const sessao = disponiveis[state.rodizio.proximo_indice % disponiveis.length];
    state.rodizio.proximo_indice++;
    return sessao;
  }
}

/**
 * Incrementa contador de mensagens de uma sessão
 */
function registrarEnvio(sessionId) {
  const sessao = buscarSessao(sessionId);
  if (sessao) {
    sessao.mensagensHoje++;
    sessao.ultimoEnvio = Date.now();
    
    log('info', `📊 ${sessionId}: ${sessao.mensagensHoje}/${sessao.limiteDaily} msgs hoje`);
    
    // Verifica se atingiu o limite
    if (sessao.mensagensHoje >= sessao.limiteDaily) {
      log('warning', `⚠️ ${sessionId} atingiu limite diário (${sessao.limiteDaily} msgs)`);
    }
  }
}

/**
 * Reseta contadores de todas as sessões à meia-noite (chama whatsapp-local)
 */
async function resetarContadoresSessoesAutomatico() {
  try {
    const result = await chamarAPILocal('/api/resetar-contadores', 'POST', {});
    
    if (result.ok && result.data) {
      state.rodizio.ultimo_reset = new Date().toISOString();
      log('success', `🔄 Reset automático (meia-noite): ${result.data.totalAnterior} msgs zeradas`);
      return result.data.totalAnterior;
    } else {
      log('error', '❌ Erro ao resetar contadores automaticamente');
      return 0;
    }
  } catch (err) {
    log('error', `❌ Erro ao resetar contadores: ${err.message}`);
    return 0;
  }
}

/**
 * Verifica se precisa resetar contadores (meia-noite)
 */
async function verificarResetMeiaNoite() {
  if (!state.rodizio.resetar_meia_noite) return;
  
  const agora = new Date();
  const ultimoReset = state.rodizio.ultimo_reset ? new Date(state.rodizio.ultimo_reset) : null;
  
  // Se nunca resetou OU já passou da meia-noite desde o último reset
  if (!ultimoReset || agora.getDate() !== ultimoReset.getDate()) {
    await resetarContadoresSessoesAutomatico();
  }
}

/**
 * Retorna estatísticas consolidadas de todas as sessões
 */
function estatisticasSessoes() {
  const total = state.sessoes.length;
  const conectadas = state.sessoes.filter(s => s.status === 'conectado').length;
  const disponiveis = sessoesDisponiveis().length;
  
  const mensagensEnviadas = state.sessoes.reduce((sum, s) => sum + s.mensagensHoje, 0);
  const limiteTotal = state.sessoes.reduce((sum, s) => sum + s.limiteDaily, 0);
  
  return {
    total,
    conectadas,
    disponiveis,
    mensagensEnviadas,
    limiteTotal,
    percentualUso: limiteTotal > 0 ? (mensagensEnviadas / limiteTotal * 100).toFixed(1) : 0,
    sessoes: state.sessoes.map(s => ({
      id: s.id,
      numero: s.numero,
      status: s.status,
      mensagensHoje: s.mensagensHoje,
      limiteDaily: s.limiteDaily,
      percentual: ((s.mensagensHoje / s.limiteDaily) * 100).toFixed(1)
    }))
  };
}

// ─── Persistência de Sessões no Cloudinary ───────────────────────────────────

const SESSOES_CLOUDINARY_ID = 'whatsapp-disparo-sessoes.json';

async function salvarSessoesCloudinary() {
  try {
    const tempFile = './data/temp-sessoes.json';
    
    // Salva apenas metadados (sem dados sensíveis)
    const sessoesParaSalvar = state.sessoes.map(s => ({
      id: s.id,
      numero: s.numero,
      mensagensHoje: s.mensagensHoje,
      limiteDaily: s.limiteDaily,
      ultimoEnvio: s.ultimoEnvio,
      status: s.status === 'conectado' ? 'desconectado' : s.status // Força desconexão após deploy
    }));
    
    const dados = {
      sessoes: sessoesParaSalvar,
      rodizio: state.rodizio,
      atualizado_em: new Date().toISOString()
    };
    
    await salvarJSON(tempFile, dados);
    
    const result = await cloudinary.uploader.upload(tempFile, {
      resource_type: 'raw',
      public_id: SESSOES_CLOUDINARY_ID,
      overwrite: true,
      type: 'authenticated'
    });
    
    console.log('✅ Sessões salvas no Cloudinary');
    return result;
  } catch (err) {
    console.error('❌ Erro ao salvar sessões no Cloudinary:', err.message);
    throw err;
  }
}

async function lerSessoesCloudinary() {
  try {
    const url = cloudinary.url(SESSOES_CLOUDINARY_ID, {
      resource_type: 'raw',
      type: 'authenticated',
      sign_url: true
    });
    
    const response = await axios.get(url, { timeout: 10000 });
    console.log('✅ Sessões lidas do Cloudinary');
    
    return response.data;
  } catch (err) {
    if (err.response?.status === 404) {
      console.log('ℹ️ Arquivo de sessões não existe no Cloudinary (primeira execução)');
      return null;
    }
    console.error('❌ Erro ao ler sessões do Cloudinary:', err.message);
    return null;
  }
}

async function carregarSessoesIniciais() {
  try {
    const dados = await lerSessoesCloudinary();
    
    if (dados) {
      // Restaura configurações de rodízio
      if (dados.rodizio) {
        state.rodizio = { ...state.rodizio, ...dados.rodizio };
      }
      
      // Restaura sessões (mas marcadas como desconectadas)
      if (dados.sessoes && Array.isArray(dados.sessoes)) {
        state.sessoes = dados.sessoes.map(s => ({
          ...s,
          status: 'desconectado',
          qrCode: null,
          conectadoEm: null
        }));
        
        log('info', `📱 ${state.sessoes.length} sessões restauradas do Cloudinary`);
      }
      
      // Verifica se precisa resetar contadores
      verificarResetMeiaNoite();
    } else {
      // Primeira execução: cria sessão padrão
      adicionarSessao('whatsapp-1', 40);
      log('info', '📱 Primeira execução: sessão padrão criada');
    }
  } catch (err) {
    console.error('❌ Erro ao carregar sessões:', err);
    // Cria sessão padrão em caso de erro
    if (state.sessoes.length === 0) {
      adicionarSessao('whatsapp-1', 40);
    }
  }
}

// Timer para verificar reset à meia-noite (roda a cada 1 hora)
setInterval(() => {
  verificarResetMeiaNoite();
}, 60 * 60 * 1000); // 1 hora

// ─── Funções Cloudinary para Config (PERSISTE ENTRE DEPLOYS!) ───────────────

const CONFIG_CLOUDINARY_ID = 'whatsapp-disparo-config.json';

async function salvarConfigCloudinary(config) {
  try {
    const tempFile = './data/temp-config.json';
    await salvarJSON(tempFile, config);
    
    // Upload pro Cloudinary como "raw" (não é imagem)
    const result = await cloudinary.uploader.upload(tempFile, {
      resource_type: 'raw',
      public_id: CONFIG_CLOUDINARY_ID,
      overwrite: true,
      invalidate: true,
    });
    
    console.log('✅ Config salvo no Cloudinary:', result.secure_url);
    return true;
  } catch (err) {
    console.error('❌ Erro ao salvar config no Cloudinary:', err.message);
    return false;
  }
}

async function lerConfigCloudinary() {
  try {
    // Busca URL do arquivo no Cloudinary
    const result = await cloudinary.api.resource(CONFIG_CLOUDINARY_ID, {
      resource_type: 'raw'
    });
    
    // Faz download do conteúdo
    const response = await axios.get(result.secure_url);
    console.log('✅ Config lido do Cloudinary');
    console.log('📄 Config carregado:', JSON.stringify(response.data));
    return response.data;
  } catch (err) {
    if (err.error && err.error.http_code === 404) {
      console.log('ℹ️  Config não existe no Cloudinary ainda');
      return null;
    }
    // Melhor tratamento de erros
    if (err.response) {
      console.error('❌ Erro HTTP ao ler config do Cloudinary:', err.response.status, err.response.statusText);
    } else if (err.error) {
      console.error('❌ Erro da API Cloudinary:', JSON.stringify(err.error));
    } else {
      console.error('❌ Erro ao ler config do Cloudinary:', err.message || 'Erro desconhecido');
    }
    return null;
  }
}

// ─── Funções Cloudinary para Números (PERSISTE ENTRE DEPLOYS!) ──────────────

const NUMEROS_CLOUDINARY_ID = 'whatsapp-disparo-numeros.json';
const MEDIA_CLOUDINARY_ID = 'whatsapp-disparo-media.json';
const DISPARADOS_CLOUDINARY_ID = 'whatsapp-disparo-disparados.json';

async function salvarNumerosCloudinary(numeros) {
  try {
    const tempFile = './data/temp-numeros.json';
    await salvarJSON(tempFile, numeros);
    
    // Upload pro Cloudinary como "raw" (não é imagem)
    const result = await cloudinary.uploader.upload(tempFile, {
      resource_type: 'raw',
      public_id: NUMEROS_CLOUDINARY_ID,
      overwrite: true,
      invalidate: true,
    });
    
    console.log('✅ Números salvos no Cloudinary:', result.secure_url);
    return true;
  } catch (err) {
    console.error('❌ Erro ao salvar números no Cloudinary:', err.message);
    return false;
  }
}

async function lerNumerosCloudinary() {
  try {
    console.log('🔍 Tentando ler números do Cloudinary...');
    console.log('   ID:', NUMEROS_CLOUDINARY_ID);
    
    // Busca URL do arquivo no Cloudinary
    const result = await cloudinary.api.resource(NUMEROS_CLOUDINARY_ID, {
      resource_type: 'raw'
    });
    
    console.log('   URL encontrada:', result.secure_url);
    
    // Faz download do conteúdo
    const response = await axios.get(result.secure_url);
    console.log('✅ Números lidos do Cloudinary');
    console.log('📄 Números carregados:', response.data.length, 'números');
    return response.data;
  } catch (err) {
    console.error('❌ ERRO ao ler números do Cloudinary:');
    console.error('   Tipo:', err.constructor.name);
    console.error('   Mensagem:', err.message);
    if (err.error) {
      console.error('   Cloudinary Error:', JSON.stringify(err.error, null, 2));
    }
    if (err.response) {
      console.error('   HTTP Status:', err.response.status);
      console.error('   HTTP Data:', err.response.data);
    }
    
    if (err.error && err.error.http_code === 404) {
      console.log('ℹ️  Números não existem no Cloudinary ainda');
      console.log('💡 Faça upload de números para salvá-los no Cloudinary');
      return null;
    }
    return null;
  }
}

// ─── Funções Cloudinary para Mídia (PERSISTE ENTRE DEPLOYS!) ────────────────

async function salvarMediaCloudinary(media) {
  try {
    await garantirPasta('./data');
    const tempFile = './data/temp-media.json';
    await salvarJSON(tempFile, media);
    
    // Upload pro Cloudinary como "raw" (não é imagem)
    const result = await cloudinary.uploader.upload(tempFile, {
      resource_type: 'raw',
      public_id: MEDIA_CLOUDINARY_ID,
      overwrite: true,
      invalidate: true,
    });
    
    console.log('✅ Mídia salva no Cloudinary:', result.secure_url);
    return true;
  } catch (err) {
    console.error('❌ Erro ao salvar mídia no Cloudinary:', err.message);
    return false;
  }
}

async function lerMediaCloudinary() {
  try {
    console.log('🔍 Tentando ler mídia do Cloudinary...');
    console.log('   ID:', MEDIA_CLOUDINARY_ID);
    
    // Busca URL do arquivo no Cloudinary
    const result = await cloudinary.api.resource(MEDIA_CLOUDINARY_ID, {
      resource_type: 'raw'
    });
    
    console.log('   URL encontrada:', result.secure_url);
    
    // Faz download do conteúdo
    const response = await axios.get(result.secure_url);
    console.log('✅ Mídia lida do Cloudinary');
    console.log('📄 Mídia carregada:', response.data.imagens?.length || 0, 'imagens,', response.data.videos?.length || 0, 'vídeos');
    return response.data;
  } catch (err) {
    console.error('❌ ERRO ao ler mídia do Cloudinary:');
    console.error('   Tipo:', err.constructor.name);
    console.error('   Mensagem:', err.message);
    if (err.error) {
      console.error('   Cloudinary Error:', JSON.stringify(err.error, null, 2));
    }
    if (err.response) {
      console.error('   HTTP Status:', err.response.status);
      console.error('   HTTP Data:', err.response.data);
    }
    
    if (err.error && err.error.http_code === 404) {
      console.log('ℹ️  Mídia não existe no Cloudinary ainda');
      console.log('💡 Faça upload de mídia para salvá-la no Cloudinary');
      return null;
    }
    return null;
  }
}

// ─── Funções Cloudinary para Disparados (PERSISTE ENTRE DEPLOYS!) ───────────

async function salvarDisparadosCloudinary(disparados) {
  try {
    await garantirPasta('./data');
    const tempFile = './data/temp-disparados.json';
    await salvarJSON(tempFile, disparados);
    
    // Upload pro Cloudinary como "raw"
    const result = await cloudinary.uploader.upload(tempFile, {
      resource_type: 'raw',
      public_id: DISPARADOS_CLOUDINARY_ID,
      overwrite: true,
      invalidate: true,
    });
    
    console.log('✅ Disparados salvos no Cloudinary:', result.secure_url);
    return true;
  } catch (err) {
    console.error('❌ Erro ao salvar disparados no Cloudinary:', err.message);
    return false;
  }
}

async function lerDisparadosCloudinary() {
  try {
    console.log('🔍 Tentando ler disparados do Cloudinary...');
    console.log('   ID:', DISPARADOS_CLOUDINARY_ID);
    
    // Busca URL do arquivo no Cloudinary
    const result = await cloudinary.api.resource(DISPARADOS_CLOUDINARY_ID, {
      resource_type: 'raw'
    });
    
    console.log('   URL encontrada:', result.secure_url);
    
    // Faz download do conteúdo
    const response = await axios.get(result.secure_url);
    console.log('✅ Disparados lidos do Cloudinary');
    
    const totalStatus = Object.keys(response.data).length;
    const enviados = Object.values(response.data).filter(d => d.status === 'enviado').length;
    const erros = Object.values(response.data).filter(d => d.status === 'erro').length;
    const pendentes = Object.values(response.data).filter(d => d.status === 'pendente').length;
    
    console.log('📄 Disparados carregados:', totalStatus, 'números (', enviados, 'enviados,', erros, 'erros,', pendentes, 'pendentes)');
    return response.data;
  } catch (err) {
    console.error('❌ ERRO ao ler disparados do Cloudinary:');
    console.error('   Tipo:', err.constructor.name);
    console.error('   Mensagem:', err.message);
    if (err.error) {
      console.error('   Cloudinary Error:', JSON.stringify(err.error, null, 2));
    }
    if (err.response) {
      console.error('   HTTP Status:', err.response.status);
      console.error('   HTTP Data:', err.response.data);
    }
    
    if (err.error && err.error.http_code === 404) {
      console.log('ℹ️  Disparados não existem no Cloudinary ainda');
      console.log('💡 Os status serão criados conforme os disparos acontecerem');
      return null;
    }
    return null;
  }
}

// ─── PROXY PARA API LOCAL DO WHATSAPP ────────────────────────────────────────

// Função auxiliar para fazer chamadas à API local
async function chamarAPILocal(endpoint, method = 'GET', data = null) {
  try {
    const url = `${WHATSAPP_API_URL}${endpoint}`;
    console.log(`[PROXY] ${method} ${url}`);
    
    const config = {
      method,
      url,
      timeout: 30000, // 30 segundos
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'ngrok-skip-browser-warning': 'true'
      }
    };
    
    if (data) {
      config.data = data;
      config.headers['Content-Type'] = 'application/json';
    }
    
    const response = await axios(config);
    return { ok: true, data: response.data };
    
  } catch (error) {
    console.error(`[PROXY] Erro ao chamar ${endpoint}:`, error.message);
    console.error(`[PROXY] Error code:`, error.code);
    console.error(`[PROXY] Error response:`, error.response?.status, error.response?.data);
    
    if (error.code === 'ECONNREFUSED') {
      return {
        ok: false,
        erro: 'Não foi possível conectar à API local do WhatsApp. Verifique se o aplicativo local está rodando.',
        code: 'ECONNREFUSED'
      };
    }
    
    if (error.code === 'ENOTFOUND' || error.code === 'EAI_AGAIN') {
      return {
        ok: false,
        erro: 'Erro de DNS ao tentar conectar à API local. Verifique a URL do ngrok.',
        code: error.code
      };
    }
    
    return {
      ok: false,
      erro: error.response?.data?.erro || error.response?.data?.message || error.message,
      status: error.response?.status,
      code: error.code
    };
  }
}

// Rota para "ativar" ngrok (bypass do warning)
app.get('/api/ngrok/ativar', async (req, res) => {
  try {
    const headers = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'ngrok-skip-browser-warning': 'true'
    };
    
    const response = await axios.get(`${WHATSAPP_API_URL}/api/status`, { headers, timeout: 10000 });
    
    res.json({
      ok: true,
      mensagem: 'Ngrok ativado com sucesso!',
      sessoes: response.data.sessoes || [],
      totalSessoes: response.data.totalSessoes || 0
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      erro: `Erro ao ativar ngrok: ${error.message}`,
      detalhes: 'Abra a URL do ngrok no navegador e clique em "Visit Site" primeiro.'
    });
  }
});

// Rota de status da API local
app.get('/api/whatsapp/status', async (req, res) => {
  const result = await chamarAPILocal('/api/status');
  
  if (result.ok) {
    res.json(result.data);
  } else {
    res.status(503).json({
      status: 'error',
      erro: result.erro,
      code: result.code
    });
  }
});

// Rota para enviar mensagem (chama API local)
app.post('/api/enviar', async (req, res) => {
  const { numero, mensagem, midia } = req.body;
  
  log('info', `Solicitando envio para ${numero}`);
  
  const result = await chamarAPILocal('/api/enviar', 'POST', {
    numero,
    mensagem,
    midia
  });
  
  if (result.ok) {
    log('success', `Mensagem enviada para ${numero}`);
    res.json(result.data);
  } else {
    log('error', `Erro ao enviar para ${numero}: ${result.erro}`);
    res.status(result.status || 500).json({
      ok: false,
      erro: result.erro
    });
  }
});

// ─── Rotas Principais ────────────────────────────────────────────────────────

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    whatsapp_api: WHATSAPP_API_URL,
    campanha_ativa: state.campanha.ativa,
  });
});

// Rota de debug do Cloudinary
app.get('/api/debug/cloudinary', (req, res) => {
  res.json({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY ? 'Configurado ✅' : 'Não configurado ❌',
    api_secret: process.env.CLOUDINARY_API_SECRET ? 'Configurado ✅' : 'Não configurado ❌',
    ids: {
      config: CONFIG_CLOUDINARY_ID,
      numeros: NUMEROS_CLOUDINARY_ID,
      media: MEDIA_CLOUDINARY_ID,
    }
  });
});

// ─── Rotas de Status ─────────────────────────────────────────────────────────

app.get('/api/status', async (req, res) => {
  // Usa cache para reduzir requests
  const numeros = await lerNumerosComCache();
  const disparados = await lerDisparadosComCache();
  
  // Tenta PostgreSQL, fallback pra JSON
  let config;
  try {
    config = await db.getConfig();
  } catch {
    config = await lerJSON('./data/config.json') || {
      horario_inicio: process.env.CONFIG_HORARIO_INICIO || '09:00',
      horario_fim: process.env.CONFIG_HORARIO_FIM || '18:00',
      pausar_fim_semana: process.env.CONFIG_PAUSAR_FIM_SEMANA !== 'false',
    };
  }
  
  const enviados = Object.values(disparados).filter(d => d.status === 'enviado').length;
  const erros = Object.values(disparados).filter(d => d.status === 'erro').length;
  const pendentes = numeros.length - enviados - erros;
  
  // Verifica status do WhatsApp na API local
  const whatsappResult = await chamarAPILocal('/api/status');
  const whatsappStatus = whatsappResult.ok && whatsappResult.data.connected
    ? { status: 'connected', numero: whatsappResult.data.numero }
    : { status: 'disconnected', numero: null };
  
  // 🔄 NOVO: Adiciona estatísticas de sessões
  const estatisticasSessao = estatisticasSessoes();
  
  res.json({
    whatsapp: whatsappStatus,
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
    // 🔄 NOVO: Inclui dados de sessões
    sessoes: {
      total: estatisticasSessao.total,
      conectadas: estatisticasSessao.conectadas,
      disponiveis: estatisticasSessao.disponiveis,
      mensagensHoje: estatisticasSessao.mensagensEnviadas,
      limiteTotal: estatisticasSessao.limiteTotal,
      percentualUso: estatisticasSessao.percentualUso
    },
    config,
  });
});

// ─── Rotas de Logs ───────────────────────────────────────────────────────────

app.get('/api/logs', (req, res) => {
  const limit = parseInt(req.query.limit) || 100;
  res.json(state.logs.slice(-limit).reverse());
});

// ─── Rotas de Gerenciamento de Sessões WhatsApp ──────────────────────────────

/**
 * GET /api/sessoes - Lista todas as sessões (SINCRONIZA COM WHATSAPP-LOCAL)
 */
app.get('/api/sessoes', async (req, res) => {
  try {
    // Busca sessões em tempo real do whatsapp-local
    const result = await chamarAPILocal('/api/status');
    
    if (result.ok && result.data && result.data.sessoes) {
      // Mapeia para o formato esperado
      const sessoesRemote = result.data.sessoes.map(s => ({
        id: s.id,
        status: s.status === 'connected' ? 'conectado' : 'desconectado',
        numero: s.numero,
        nome: s.nome,
        mensagensHoje: s.enviosRealizados || 0,
        limiteDaily: state.rodizio?.limite_por_numero || 40
      }));
      
      // Calcula total de mensagens enviadas hoje
      const mensagensEnviadas = sessoesRemote.reduce((sum, s) => sum + (s.mensagensHoje || 0), 0);
      const limiteTotal = sessoesRemote.reduce((sum, s) => sum + (s.limiteDaily || 0), 0);
      const percentualUso = limiteTotal > 0 ? ((mensagensEnviadas / limiteTotal) * 100).toFixed(1) : 0;
      
      res.json({
        ok: true,
        sessoes: sessoesRemote,
        rodizio: state.rodizio,
        estatisticas: {
          total: result.data.totalSessoes || 0,
          conectadas: result.data.sessoesConectadas || 0,
          disponiveis: sessoesRemote.filter(s => s.status === 'conectado' && s.mensagensHoje < s.limiteDaily).length,
          mensagensEnviadas: mensagensEnviadas,
          limiteTotal: limiteTotal,
          percentualUso: parseFloat(percentualUso)
        }
      });
    } else {
      // Fallback para state local se não conseguir buscar
      res.json({
        ok: true,
        sessoes: state.sessoes,
        rodizio: state.rodizio,
        estatisticas: estatisticasSessoes()
      });
    }
  } catch (err) {
    console.error('Erro ao sincronizar sessões:', err);
    res.json({
      ok: true,
      sessoes: state.sessoes,
      rodizio: state.rodizio,
      estatisticas: estatisticasSessoes()
    });
  }
});

/**
 * POST /api/sessoes/adicionar - Adiciona nova sessão
 */
app.post('/api/sessoes/adicionar', async (req, res) => {
  try {
    const { limiteDaily } = req.body;
    
    // Gera ID único
    const sessionId = `whatsapp-${state.sessoes.length + 1}`;
    
    // Adiciona sessão
    const sessao = adicionarSessao(sessionId, limiteDaily || 40);
    
    // Salva no Cloudinary
    await salvarSessoesCloudinary();
    
    res.json({
      ok: true,
      sessao,
      mensagem: `Sessão ${sessionId} criada. Aguardando conexão...`
    });
  } catch (err) {
    console.error('❌ Erro ao adicionar sessão:', err);
    res.status(500).json({ ok: false, erro: err.message });
  }
});

/**
 * DELETE /api/sessoes/:sessionId - Remove sessão
 */
app.delete('/api/sessoes/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    
    const removido = removerSessao(sessionId);
    
    if (removido) {
      // Salva no Cloudinary
      await salvarSessoesCloudinary();
      
      // TODO: Desconectar sessão na API local
      chamarAPILocal(`/api/desconectar/${sessionId}`, 'POST');
      
      res.json({
        ok: true,
        mensagem: `Sessão ${sessionId} removida com sucesso`
      });
    } else {
      res.status(404).json({
        ok: false,
        erro: 'Sessão não encontrada'
      });
    }
  } catch (err) {
    console.error('❌ Erro ao remover sessão:', err);
    res.status(500).json({ ok: false, erro: err.message });
  }
});

/**
 * PUT /api/sessoes/:sessionId - Atualiza sessão
 */
app.put('/api/sessoes/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const updates = req.body;
    
    const sessao = atualizarSessao(sessionId, updates);
    
    if (sessao) {
      // Salva no Cloudinary
      await salvarSessoesCloudinary();
      
      res.json({
        ok: true,
        sessao,
        mensagem: 'Sessão atualizada com sucesso'
      });
    } else {
      res.status(404).json({
        ok: false,
        erro: 'Sessão não encontrada'
      });
    }
  } catch (err) {
    console.error('❌ Erro ao atualizar sessão:', err);
    res.status(500).json({ ok: false, erro: err.message });
  }
});

/**
 * POST /api/sessoes/:sessionId/conectar - Solicita QR code para conexão
 */
app.post('/api/sessoes/:sessionId/conectar', async (req, res) => {
  try {
    const { sessionId } = req.params;
    
    const sessao = buscarSessao(sessionId);
    if (!sessao) {
      return res.status(404).json({ ok: false, erro: 'Sessão não encontrada' });
    }
    
    // Atualiza status
    atualizarSessao(sessionId, { status: 'conectando' });
    
    // Chama API local para gerar QR code
    const result = await chamarAPILocal(`/api/conectar/${sessionId}`, 'POST');
    
    if (result.ok) {
      atualizarSessao(sessionId, {
        qrCode: result.data.qrCode
      });
      
      res.json({
        ok: true,
        qrCode: result.data.qrCode,
        mensagem: 'Escaneie o QR code com seu WhatsApp'
      });
    } else {
      atualizarSessao(sessionId, { status: 'erro' });
      res.status(500).json({ ok: false, erro: result.erro });
    }
  } catch (err) {
    console.error('❌ Erro ao conectar sessão:', err);
    res.status(500).json({ ok: false, erro: err.message });
  }
});

/**
 * POST /api/rodizio/config - Atualiza configurações de rodízio
 */
app.post('/api/rodizio/config', async (req, res) => {
  try {
    const { limite_por_numero, estrategia, resetar_meia_noite } = req.body;
    
    if (limite_por_numero !== undefined) {
      state.rodizio.limite_por_numero = parseInt(limite_por_numero);
      
      // Atualiza limite de todas as sessões existentes
      state.sessoes.forEach(s => {
        s.limiteDaily = parseInt(limite_por_numero);
      });
    }
    
    if (estrategia) {
      state.rodizio.estrategia = estrategia;
    }
    
    if (resetar_meia_noite !== undefined) {
      state.rodizio.resetar_meia_noite = resetar_meia_noite;
    }
    
    // Salva no Cloudinary
    await salvarSessoesCloudinary();
    
    log('success', `✅ Configurações de rodízio atualizadas: ${JSON.stringify(state.rodizio)}`);
    
    res.json({
      ok: true,
      rodizio: state.rodizio,
      mensagem: 'Configurações de rodízio atualizadas'
    });
  } catch (err) {
    console.error('❌ Erro ao atualizar config de rodízio:', err);
    res.status(500).json({ ok: false, erro: err.message });
  }
});

/**
 * POST /api/rodizio/resetar - Reseta contadores manualmente
 * 
 * ⚠️ IMPORTANTE: Reseta contadores das sessões WhatsApp E limpa histórico de disparados.
 */
app.post('/api/rodizio/resetar', async (req, res) => {
  try {
    // 1️⃣ Chama API do whatsapp-local para resetar contadores das sessões
    const result = await chamarAPILocal('/api/resetar-contadores', 'POST', {});
    
    if (!result.ok || !result.data) {
      throw new Error(result.erro || 'Erro ao resetar contadores no whatsapp-local');
    }
    
    // 2️⃣ Limpa o arquivo disparados.json (marca todos como pendente)
    let disparados = {};
    const numeros = await lerNumerosComCache();
    
    numeros.forEach(num => {
      disparados[num] = {
        status: 'pendente',
        timestamp: new Date().toISOString()
      };
    });
    
    await salvarDisparadosComCache(disparados);
    
    // 🔥 INVALIDA CACHE para forçar reload dos dados atualizados
    invalidarCache('disparados');
    invalidarCache('numeros');
    
    log('success', `🔄 Contadores resetados: ${result.data.totalAnterior} msgs WhatsApp + ${numeros.length} números resetados`);
    
    res.json({
      ok: true,
      totalAnterior: result.data.totalAnterior,
      totalSessoes: result.data.totalSessoes,
      numerosResetados: numeros.length,
      mensagem: `Contadores resetados! ${result.data.totalAnterior} msgs ontem, ${numeros.length} números prontos para novo ciclo.`
    });
  } catch (err) {
    console.error('❌ Erro ao resetar contadores:', err);
    res.status(500).json({ ok: false, erro: err.message });
  }
});

/**
 * POST /api/disparos/limpar-historico - Limpa histórico de disparos (marca todos como pendente)
 * 
 * ⚠️ IMPORTANTE: Este endpoint limpa o histórico de números enviados.
 * Use APENAS quando quiser recomeçar do zero com os mesmos números.
 */
app.post('/api/disparos/limpar-historico', async (req, res) => {
  try {
    let disparados = {};
    const numeros = await lerNumerosComCache();
    
    numeros.forEach(num => {
      disparados[num] = {
        status: 'pendente',
        timestamp: new Date().toISOString()
      };
    });
    
    await salvarDisparadosComCache(disparados);
    log('success', `🧹 Histórico limpo: ${numeros.length} números marcados como pendente`);
    
    res.json({
      ok: true,
      total: numeros.length,
      mensagem: `Histórico limpo. ${numeros.length} números prontos para novo disparo.`
    });
  } catch (err) {
    console.error('❌ Erro ao limpar histórico:', err);
    res.status(500).json({ ok: false, erro: err.message });
  }
});

// ─── Configuração de Upload (Multer + Cloudinary) ───────────────────────────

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

const cloudinaryStorage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'whatsapp-disparo',
    allowed_formats: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'mp4', 'mov', 'avi', 'webm'],
    resource_type: 'auto',
    public_id: (req, file) => `media-${Date.now()}-${file.originalname.split('.')[0]}`
  }
});

const uploadLocal = multer({
  storage: localStorage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB — suporta listas grandes de números
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['text/csv', 'application/json'];
    if (allowedTypes.includes(file.mimetype) || file.mimetype === 'text/plain') {
      cb(null, true);
    } else {
      cb(new Error('Formato não permitido. Use CSV ou JSON.'));
    }
  }
});

const uploadMedia = multer({
  storage: cloudinaryStorage,
  limits: { fileSize: 16 * 1024 * 1024 },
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
    // Usa cache para reduzir requests
    const numeros = await lerNumerosComCache();
    const disparados = await lerDisparadosComCache();
    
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
    
    // Lê números atuais do Cloudinary PRIMEIRO (fonte de verdade!)
    let numerosAtuais = await lerNumerosCloudinary();
    if (!numerosAtuais) {
      // Fallback: JSON local
      numerosAtuais = await lerJSON('./data/numeros.json') || [];
    }
    
    const setNumeros = new Set(numerosAtuais);
    
    let adicionados = 0;
    const isJSON = req.file.mimetype === 'application/json' || req.file.originalname.endsWith('.json');
    
    if (isJSON) {
      try {
        const numerosJSON = JSON.parse(fileContent);
        if (!Array.isArray(numerosJSON)) {
          throw new Error('JSON deve ser um array de strings');
        }
        
        numerosJSON.forEach(numero => {
          const limpo = String(numero).replace(/\D/g, '');
          if (limpo.length >= 10 && !setNumeros.has(limpo)) {
            setNumeros.add(limpo);
            adicionados++;
          }
        });
      } catch (err) {
        return res.status(400).json({ ok: false, erro: `Erro ao processar JSON: ${err.message}` });
      }
    } else {
      // Processa CSV
      const records = parse(fileContent, {
        skip_empty_lines: true,
        trim: true,
        relax_column_count: true
      });
      
      records.forEach(row => {
        const numero = String(row[0] || '').replace(/\D/g, '');
        if (numero.length >= 10 && !setNumeros.has(numero)) {
          setNumeros.add(numero);
          adicionados++;
        }
      });
    }
    
    const numerosFinais = Array.from(setNumeros);
    
    // Salva no Cloudinary (PERSISTE!)
    await salvarNumerosCloudinary(numerosFinais);
    
    // Salva no JSON local (cache)
    await salvarJSON('./data/numeros.json', numerosFinais);
    await fs.unlink(req.file.path);
    
    // Invalida cache para forçar reload
    invalidarCache('numeros');
    
    log('success', `${adicionados} números adicionados via upload`);
    res.json({ ok: true, adicionados, total: setNumeros.size });
    
  } catch (err) {
    log('error', `Erro no upload: ${err.message}`);
    res.status(500).json({ ok: false, erro: err.message });
  }
});

app.delete('/api/numeros/limpar', async (req, res) => {
  try {
    // Salva lista vazia no Cloudinary (PERSISTE!)
    await salvarNumerosCloudinary([]);
    await salvarDisparadosCloudinary({});
    
    // Limpa JSON local (cache)
    await salvarJSON('./data/numeros.json', []);
    await salvarJSON('./data/disparados.json', {});
    
    // Invalida cache
    invalidarCache('all');
    
    log('warning', 'Números e disparados limpos');
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, erro: err.message });
  }
});

// ─── Rotas de Mídia ──────────────────────────────────────────────────────────

app.get('/api/media', async (req, res) => {
  try {
    // SEMPRE lê do Cloudinary (fonte da verdade!)
    let media = await lerMediaCloudinary();
    if (!media) {
      media = { imagens: [], videos: [] }; // Se não existir, retorna vazio
    }
    
    // Atualiza cache local
    await salvarJSON('./data/media.json', media);
    
    res.json(media);
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

app.post('/api/media/upload', uploadMedia.array('imagens', 10), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ ok: false, erro: 'Nenhum arquivo enviado' });
    }
    
    const media = await lerJSON('./data/media.json') || { imagens: [], videos: [] };
    
    let imagensCount = 0;
    let videosCount = 0;
    
    req.files.forEach(file => {
      const isVideo = file.mimetype.startsWith('video/');
      const url = file.path; // URL do Cloudinary
      
      if (isVideo) {
        media.videos.push(url);
        videosCount++;
      } else {
        media.imagens.push(url);
        imagensCount++;
      }
    });
    
    // Salva no Cloudinary (PERSISTE!)
    await salvarMediaCloudinary(media);
    
    // Salva no JSON local (cache)
    await salvarJSON('./data/media.json', media);
    
    log('success', `Upload: ${imagensCount} imagens, ${videosCount} vídeos`);
    res.json({ ok: true, imagens: imagensCount, videos: videosCount });
    
  } catch (err) {
    log('error', `Erro no upload de mídia: ${err.message}`);
    res.status(500).json({ ok: false, erro: err.message });
  }
});

app.delete('/api/media/:nome', async (req, res) => {
  try {
    // :nome é a URL completa do Cloudinary (double-encoded pelo frontend)
    const nomeRaw = decodeURIComponent(req.params.nome);
    const urlCompleta = decodeURIComponent(nomeRaw);
    
    // Lê mídia — usa cache em memória se disponível (evita CDN stale)
    let media = await lerMediaComCache();
    if (!media) {
      media = await lerJSON('./data/media.json') || { imagens: [], videos: [] };
    }
    
    const isUrlCompleta = urlCompleta.startsWith('http');
    if (isUrlCompleta) {
      media.imagens = media.imagens.filter(img => img !== urlCompleta);
      media.videos  = media.videos.filter(vid => vid !== urlCompleta);
    } else {
      media.imagens = media.imagens.filter(img => !img.includes(urlCompleta));
      media.videos  = media.videos.filter(vid => !vid.includes(urlCompleta));
    }
    
    // 1. Atualiza cache em memória IMEDIATAMENTE (GET /api/media retorna já atualizado)
    state.cache.media = { data: media, timestamp: Date.now() };
    
    // 2. Salva em JSON local
    await salvarJSON('./data/media.json', media);
    
    // 3. Persiste no Cloudinary (async, não bloqueia resposta)
    salvarMediaCloudinary(media).catch(err =>
      console.warn('[DELETE MÍDIA] Erro ao salvar no Cloudinary:', err.message)
    );
    
    // 4. Tenta destruir o asset no Cloudinary
    try {
      let publicId = null;
      if (isUrlCompleta) {
        const uploadMatch = urlCompleta.match(/\/upload\/v\d+\/(.+?)(\.\w+)?(\?.*)?$/);
        if (uploadMatch) publicId = uploadMatch[1];
      }
      if (!publicId) {
        const fileName = urlCompleta.split('/').pop().split('?')[0];
        publicId = `whatsapp-disparo/${fileName.split('.')[0]}`;
      }
      await cloudinary.uploader.destroy(publicId, { resource_type: 'image' }).catch(() => {});
      await cloudinary.uploader.destroy(publicId, { resource_type: 'video' }).catch(() => {});
    } catch (destroyErr) {
      console.warn('[DELETE MÍDIA] Erro ao destruir asset:', destroyErr.message);
    }
    
    log('success', `Mídia removida: ${decodeURIComponent(urlCompleta.split('/').pop().split('?')[0])}`);
    res.json({ ok: true });
  } catch (err) {
    log('error', `Erro ao deletar mídia: ${err.message}`);
    res.status(500).json({ ok: false, erro: err.message });
  }
});

// ─── Rota de delete de mídia (recebe URL no body — sem problemas de encoding) ──
app.post('/api/media/deletar', async (req, res) => {
  try {
    const { url } = req.body;
    if (!url) return res.status(400).json({ ok: false, erro: 'URL não informada' });

    // Lê mídia do cache em memória
    let media = await lerMediaComCache();
    if (!media) {
      media = await lerJSON('./data/media.json') || { imagens: [], videos: [] };
    }

    const antesImagens = media.imagens.length;
    const antesVideos  = media.videos.length;

    media.imagens = media.imagens.filter(img => img !== url);
    media.videos  = media.videos.filter(vid => vid !== url);

    const removeu = (antesImagens + antesVideos) - (media.imagens.length + media.videos.length);
    if (removeu === 0) {
      console.warn('[DELETE MÍDIA] URL não encontrada na lista:', url);
      // Retorna ok mesmo assim — a mídia pode já ter sido removida
    }

    // 1. Atualiza cache em memória IMEDIATAMENTE
    state.cache.media = { data: media, timestamp: Date.now() };

    // 2. Salva JSON local
    await salvarJSON('./data/media.json', media);

    // 3. Persiste no Cloudinary em background
    salvarMediaCloudinary(media).catch(err =>
      console.warn('[DELETE MÍDIA] Erro ao salvar no Cloudinary:', err.message)
    );

    // 4. Tenta destruir o asset no Cloudinary
    try {
      const uploadMatch = url.match(/\/upload\/v\d+\/(.+?)(\.\w+)?(\?.*)?$/);
      if (uploadMatch) {
        const publicId = uploadMatch[1];
        await cloudinary.uploader.destroy(publicId, { resource_type: 'image' }).catch(() => {});
        await cloudinary.uploader.destroy(publicId, { resource_type: 'video' }).catch(() => {});
      }
    } catch (destroyErr) {
      console.warn('[DELETE MÍDIA] Erro ao destruir asset:', destroyErr.message);
    }

    const nome = url.split('/').pop().split('?')[0];
    log('success', `Mídia removida: ${decodeURIComponent(nome)}`);
    res.json({ ok: true });
  } catch (err) {
    log('error', `Erro ao deletar mídia: ${err.message}`);
    res.status(500).json({ ok: false, erro: err.message });
  }
});



app.get('/api/disparo/config', async (req, res) => {
  try {
    let config = null;
    
    // 1. Tenta Cloudinary primeiro (PERSISTE!)
    config = await lerConfigCloudinary();
    if (config) {
      res.json({ ok: true, config });
      return;
    }
    
    // 2. Tenta PostgreSQL
    try {
      config = await db.getConfig();
      if (config && config.horario_inicio) {
        res.json({ ok: true, config });
        return;
      }
    } catch (dbErr) {
      console.warn('PostgreSQL falhou:', dbErr.message);
    }
    
    // 3. Fallback: JSON local
    config = await lerJSON('./data/config.json');
    if (config) {
      res.json({ ok: true, config });
      return;
    }
    
    // 4. Último fallback: valores do .env
    config = {
      mensagem: '',
      enviar_imagens: true,
      quantidade_total: 1000,
      intervalo_tipo: 'fixo',
      intervalo_min: parseInt(process.env.CONFIG_INTERVALO_MIN) || 30,
      intervalo_max: parseInt(process.env.CONFIG_INTERVALO_MAX) || 60,
      duracao_horas: parseInt(process.env.CONFIG_DURACAO_HORAS) || 8,
      horario_inicio: process.env.CONFIG_HORARIO_INICIO || '09:00',
      horario_fim: process.env.CONFIG_HORARIO_FIM || '18:00',
      pausar_fim_semana: process.env.CONFIG_PAUSAR_FIM_SEMANA !== 'false',
      ddd_filtro: [],
    };
    res.json({ ok: true, config });
  } catch (err) {
    console.error('Erro fatal ao buscar config:', err);
    res.status(500).json({ ok: false, erro: err.message });
  }
});

app.post('/api/disparo/config', async (req, res) => {
  try {
    const config = req.body;
    
    // VALIDAÇÃO CRÍTICA: Garante que horários são strings válidas
    if (!config.horario_inicio || typeof config.horario_inicio !== 'string' || !/^\d{2}:\d{2}$/.test(config.horario_inicio)) {
      return res.status(400).json({ ok: false, erro: 'horario_inicio inválido (formato esperado: HH:MM)' });
    }
    if (!config.horario_fim || typeof config.horario_fim !== 'string' || !/^\d{2}:\d{2}$/.test(config.horario_fim)) {
      return res.status(400).json({ ok: false, erro: 'horario_fim inválido (formato esperado: HH:MM)' });
    }
    
    console.log('💾 Salvando configuração:', {
      horario_inicio: config.horario_inicio,
      horario_fim: config.horario_fim,
      intervalo_tipo: config.intervalo_tipo,
      intervalo_min: config.intervalo_min,
      intervalo_max: config.intervalo_max
    });
    
    // Filtro por DDD: se o client não enviou o campo, preserva o filtro já salvo
    if (!Array.isArray(config.ddd_filtro)) {
      try {
        const cfgAtual = await lerConfigCloudinary();
        config.ddd_filtro = Array.isArray(cfgAtual && cfgAtual.ddd_filtro) ? cfgAtual.ddd_filtro : [];
      } catch (cfgErr) {
        config.ddd_filtro = [];
      }
    } else {
      config.ddd_filtro = [...new Set(config.ddd_filtro.map(d => String(d).replace(/\D/g, '')).filter(d => d.length === 2))];
    }
    
    // 1. Salva no Cloudinary (PERSISTE!)
    const salvouCloudinary = await salvarConfigCloudinary(config);
    
    // 2. Tenta salvar no PostgreSQL
    try {
      await db.setConfig(config);
      log('success', 'Configuração salva no PostgreSQL + Cloudinary');
    } catch (dbErr) {
      console.warn('PostgreSQL falhou, mas Cloudinary OK');
    }
    
    // 3. Salva em JSON local (cache temporário)
    await salvarJSON('./data/config.json', config);
    
    // Invalida cache de config
    invalidarCache('config');
    
    if (salvouCloudinary) {
      log('success', `Configuração salva no Cloudinary: ${config.horario_inicio} - ${config.horario_fim}`);
      res.json({ ok: true, message: 'Salvo no Cloudinary ✅', config });
    } else {
      log('warning', 'Configuração salva apenas localmente (perdida no próximo deploy)');
      res.json({ ok: true, message: 'Salvo localmente ⚠️', config });
    }
  } catch (err) {
    console.error('Erro fatal ao salvar config:', err);
    res.status(500).json({ ok: false, erro: err.message });
  }
});

// ─── Filtro por DDD (aba Campanha) ───────────────────────────────────────────

// Extrai o DDD (2 primeiros dígitos úteis) de um número armazenado.
// A lista pode conter formatos como 11987654321, 5511987654321 ou 1138765432.
function extrairDDD(numero) {
  let digitos = String(numero || '').replace(/\D/g, '');
  if (digitos.length >= 12 && digitos.startsWith('55')) {
    digitos = digitos.slice(2);
  }
  if (digitos.length < 10) return null;
  return digitos.slice(0, 2);
}

// Sem filtro configurado, todo número é elegível. Com filtro, só números do DDD escolhido.
function numeroAtendeFiltroDDD(numero, dddFiltro) {
  if (!Array.isArray(dddFiltro) || dddFiltro.length === 0) return true;
  const ddd = extrairDDD(numero);
  return !!ddd && dddFiltro.includes(ddd);
}

// ─── Rotas de Campanha ───────────────────────────────────────────────────────

app.post('/api/disparo/iniciar', async (req, res) => {
  try {
    if (state.campanha.ativa) {
      return res.status(400).json({ ok: false, erro: 'Campanha já está ativa' });
    }
    
    // 🔥 INVALIDA CACHE ANTES DE INICIAR para garantir dados atualizados
    invalidarCache('disparados');
    invalidarCache('numeros');
    invalidarCache('config');
    
    // Lê números do Cloudinary PRIMEIRO
    let numeros = await lerNumerosCloudinary();
    if (!numeros) {
      numeros = await lerJSON('./data/numeros.json') || [];
    }
    
    if (numeros.length === 0) {
      return res.status(400).json({ ok: false, erro: 'Nenhum número cadastrado' });
    }
    
    // ═══ FILTRO POR DDD (aba Campanha) ═══
    // Aceita { ddds: ["11", "21"] } no body. Sem ddds no body, mantém o filtro salvo na config.
    let dddFiltro;
    if (req.body && Array.isArray(req.body.ddds)) {
      dddFiltro = [...new Set(
        req.body.ddds
          .map(d => String(d || '').replace(/\D/g, ''))
          .filter(d => d.length === 2)
      )];
    } else {
      const cfgAtual = await lerConfigComCache();
      dddFiltro = Array.isArray(cfgAtual && cfgAtual.ddd_filtro) ? cfgAtual.ddd_filtro.map(String) : [];
    }
    
    const numerosNoFiltro = dddFiltro.length === 0
      ? numeros.length
      : numeros.filter(n => numeroAtendeFiltroDDD(n, dddFiltro)).length;
    
    if (dddFiltro.length > 0 && numerosNoFiltro === 0) {
      return res.status(400).json({ ok: false, erro: `Nenhum número pertence aos DDDs informados: ${dddFiltro.join(', ')}` });
    }
    
    // Persiste o filtro na config para a campanha respeitar durante todo o ciclo
    if (dddFiltro.length > 0 || (req.body && Array.isArray(req.body.ddds))) {
      const configAtual = (await lerConfigComCache()) || {};
      configAtual.ddd_filtro = dddFiltro;
      
      await salvarConfigCloudinary(configAtual);
      try {
        await db.setConfig(configAtual);
      } catch (dbErr) {
        console.warn('PostgreSQL falhou ao salvar filtro DDD:', dbErr.message);
      }
      await salvarJSON('./data/config.json', configAtual);
      invalidarCache('config');
    }
    
    state.campanha.ativa = true;
    state.campanha.pausada = false;
    state.campanha.iniciada_em = new Date().toISOString();
    state.campanha.index_atual = 0;
    
    if (dddFiltro.length > 0) {
      log('success', `Campanha iniciada (filtro DDD: ${dddFiltro.join(', ')} | ${numerosNoFiltro}/${numeros.length} números elegíveis)`);
    } else {
      log('success', 'Campanha iniciada (sem filtro de DDD: todos os números elegíveis)');
    }
    
    // Inicia o loop de disparo
    executarProximoDisparo();
    
    res.json({ ok: true, ddd_filtro: dddFiltro, numeros_no_filtro: numerosNoFiltro });
  } catch (err) {
    res.status(500).json({ ok: false, erro: err.message });
  }
});

app.post('/api/disparo/pausar', async (req, res) => {
  try {
    if (!state.campanha.ativa) {
      return res.status(400).json({ ok: false, erro: 'Nenhuma campanha ativa' });
    }
    
    state.campanha.pausada = !state.campanha.pausada;
    
    if (state.campanha.pausada) {
      log('warning', 'Campanha pausada');
      if (state.campanha.timeout_id) {
        clearTimeout(state.campanha.timeout_id);
      }
    } else {
      log('success', 'Campanha retomada');
      executarProximoDisparo();
    }
    
    res.json({ ok: true, pausada: state.campanha.pausada });
  } catch (err) {
    res.status(500).json({ ok: false, erro: err.message });
  }
});

app.post('/api/disparo/parar', async (req, res) => {
  try {
    if (state.campanha.timeout_id) {
      clearTimeout(state.campanha.timeout_id);
    }
    
    state.campanha.ativa = false;
    state.campanha.pausada = false;
    state.campanha.index_atual = 0;
    
    log('warning', 'Campanha parada');
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, erro: err.message });
  }
});

app.post('/api/disparo/pular', async (req, res) => {
  try {
    if (!state.campanha.ativa) {
      return res.status(400).json({ ok: false, erro: 'Nenhuma campanha ativa' });
    }
    
    if (state.campanha.timeout_id) {
      clearTimeout(state.campanha.timeout_id);
    }
    
    state.campanha.index_atual++;
    executarProximoDisparo();
    
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, erro: err.message });
  }
});

app.post('/api/disparo/resetar-ciclo', async (req, res) => {
  try {
    // Lê números do Cloudinary
    let numeros = await lerNumerosCloudinary();
    if (!numeros) {
      numeros = await lerJSON('./data/numeros.json') || [];
    }
    
    if (numeros.length === 0) {
      return res.status(400).json({ ok: false, erro: 'Nenhum número cadastrado' });
    }
    
    // Reseta TODOS os números para pendente
    const disparados = {};
    numeros.forEach(num => {
      disparados[num] = {
        status: 'pendente',
        timestamp: new Date().toISOString()
      };
    });
    
    // Salva no Cloudinary (PERSISTE!)
    await salvarDisparadosCloudinary(disparados);
    
    // Salva cache local
    await salvarJSON('./data/disparados.json', disparados);
    
    // Reinicia index se campanha estiver ativa
    if (state.campanha.ativa) {
      state.campanha.index_atual = 0;
    }
    
    log('success', `✅ Ciclo resetado manualmente - ${numeros.length} números resetados para pendente`);
    res.json({ ok: true, resetados: numeros.length });
  } catch (err) {
    res.status(500).json({ ok: false, erro: err.message });
  }
});

app.post('/api/admin/marcar-enviados', async (req, res) => {
  try {
    const { numeros: numerosParaMarcar } = req.body;
    
    if (!numerosParaMarcar || !Array.isArray(numerosParaMarcar)) {
      return res.status(400).json({ ok: false, erro: 'Envie um array de números no body' });
    }
    
    // Lê disparados atuais
    let disparados = await lerDisparadosComCache();
    
    const timestamp = new Date().toISOString();
    let marcados = 0;
    
    numerosParaMarcar.forEach(numero => {
      disparados[numero] = {
        status: 'enviado',
        timestamp: timestamp,
        manualmente_marcado: true
      };
      marcados++;
    });
    
    // Salva no Cloudinary via cache
    await salvarDisparadosComCache(disparados);
    
    // Invalida cache para forçar reload
    invalidarCache('disparados');
    
    log('success', `✅ ${marcados} números marcados como enviados manualmente`);
    console.log('📋 Números marcados:', numerosParaMarcar);
    
    res.json({ ok: true, marcados, numeros: numerosParaMarcar });
  } catch (err) {
    console.error('❌ Erro ao marcar enviados:', err);
    res.status(500).json({ ok: false, erro: err.message });
  }
});

// ─── Lógica de Disparo ───────────────────────────────────────────────────────

async function executarProximoDisparo() {
  try {
    if (!state.campanha.ativa || state.campanha.pausada) return;
    
    // Usa cache para reduzir requests do Cloudinary
    const numeros = await lerNumerosComCache();
    const disparados = await lerDisparadosComCache();
    const config = await lerConfigComCache();
    
    // Filtro por DDD configurado na aba Campanha ([] = todos)
    const dddFiltro = Array.isArray(config.ddd_filtro) ? config.ddd_filtro.map(String) : [];
    
    // ═══ VERIFICAR SE PRECISA PAUSAR ═══
    if (!state.campanha.contador_pausas) {
      state.campanha.contador_pausas = 0;
    }
    
    // Se usar pausas e atingiu o limite, PAUSA
    if (config.usar_pausas && state.campanha.contador_pausas >= (config.pausar_a_cada || 5)) {
      const duracaoPausa = config.duracao_pausa || 30; // minutos
      const variacao = config.variacao_pausa || 10; // ±minutos
      
      // Calcula pausa com variação aleatória
      const variacaoAleatoria = Math.floor(Math.random() * (variacao * 2 + 1)) - variacao;
      const pausaTotal = (duracaoPausa + variacaoAleatoria) * 60 * 1000; // converte para ms
      
      const minutosPausa = Math.round(pausaTotal / 60000);
      log('warning', `☕ PAUSA AUTOMÁTICA: ${minutosPausa} minutos (enviou ${state.campanha.contador_pausas} mensagens)`);
      
      // Reseta contador
      state.campanha.contador_pausas = 0;
      
      // Agenda próximo disparo após a pausa
      state.campanha.timeout_id = setTimeout(executarProximoDisparo, pausaTotal);
      return;
    }
    
    // ⚡ LÓGICA DE CICLO: Encontra próximo número PENDENTE
    let numeroEncontrado = null;
    let indexEncontrado = -1;
    
    // Procura a partir do index atual
    for (let i = state.campanha.index_atual; i < numeros.length; i++) {
      const num = numeros[i];
      const statusAtual = disparados[num]?.status;
      
      // Envia apenas se status é "pendente" ou se nunca foi enviado (undefined)
      // e se o número pertence ao DDD filtrado (quando houver filtro)
      if ((!statusAtual || statusAtual === 'pendente') && numeroAtendeFiltroDDD(num, dddFiltro)) {
        numeroEncontrado = num;
        indexEncontrado = i;
        break;
      }
    }
    
    // ⚡ Se não encontrou nenhum pendente, REINICIA O CICLO
    if (!numeroEncontrado) {
      log('warning', '🔄 Nenhum número pendente encontrado - REINICIANDO CICLO');
      log('info', '📋 Resetando status para "pendente" (preservando marcados manualmente)');
      
      // Conta quantos números foram marcados manualmente (não serão resetados)
      const manuais = Object.values(disparados).filter(d => d.manualmente_marcado).length;
      
      // Reseta apenas números que NÃO foram marcados manualmente
      numeros.forEach(num => {
        const atual = disparados[num];
        
        // Se foi marcado manualmente como enviado, PRESERVA
        if (atual?.manualmente_marcado && atual?.status === 'enviado') {
          // Mantém como está
          return;
        }
        
        // Caso contrário, reseta para pendente
        disparados[num] = {
          status: 'pendente',
          timestamp: new Date().toISOString()
        };
      });
      
      // Salva usando cache
      await salvarDisparadosComCache(disparados);
      
      // Reinicia do começo E reseta contador de pausas
      state.campanha.index_atual = 0;
      state.campanha.contador_pausas = 0;
      
      // Busca o primeiro número pendente após o reset (respeitando o filtro de DDD)
      for (let i = 0; i < numeros.length; i++) {
        const num = numeros[i];
        const statusAtual = disparados[num]?.status;
        
        if ((!statusAtual || statusAtual === 'pendente') && numeroAtendeFiltroDDD(num, dddFiltro)) {
          numeroEncontrado = num;
          indexEncontrado = i;
          break;
        }
      }
      
      // Se ainda assim não encontrou (todos marcados manualmente), para a campanha
      if (!numeroEncontrado) {
        const motivoFiltro = dddFiltro.length > 0 ? ` (filtro DDD ativo: ${dddFiltro.join(', ')})` : '';
        log('warning', `🛑 Todos os números elegíveis já foram enviados${motivoFiltro} - parando campanha`);
        state.campanha.ativa = false;
        state.campanha.pausada = false;
        return;
      }
      
      log('success', `✅ Ciclo reiniciado - ${numeros.length - manuais} números resetados (${manuais} manuais preservados)`);
    }
    
    // Atualiza o index para o número encontrado
    state.campanha.index_atual = indexEncontrado;
    const numero = numeroEncontrado;
    
    // Verifica horário - CORRIGIDO PARA FUSO HORÁRIO DO BRASIL
    const agora = new Date();
    
    // Converte UTC para horário do Brasil (UTC-3)
    const agoraBrasil = new Date(agora.toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }));
    const hora = agoraBrasil.getHours();
    const minuto = agoraBrasil.getMinutes();
    const horaAtual = hora * 60 + minuto;
    
    const [horaInicioH, horaInicioM] = (config.horario_inicio || '09:00').split(':').map(Number);
    const [horaFimH, horaFimM] = (config.horario_fim || '18:00').split(':').map(Number);
    const horaInicio = horaInicioH * 60 + horaInicioM;
    const horaFim = horaFimH * 60 + horaFimM;
    
    if (horaAtual < horaInicio || horaAtual >= horaFim) {
      log('info', `⏰ Fora do horário configurado (${config.horario_inicio}-${config.horario_fim})`);
      state.campanha.timeout_id = setTimeout(executarProximoDisparo, 60000); // 1 minuto
      return;
    }
    
    // Verifica fim de semana - CORRIGIDO PARA FUSO HORÁRIO DO BRASIL
    const diaSemana = agoraBrasil.getDay();
    if (config.pausar_fim_semana && (diaSemana === 0 || diaSemana === 6)) {
      log('info', '🏖️ Fim de semana - campanha pausada');
      state.campanha.timeout_id = setTimeout(executarProximoDisparo, 3600000); // 1 hora
      return;
    }
    
    // ═══ VERIFICAR LIMITE DE MENSAGENS POR HORA ═══
    if (!state.campanha.mensagens_ultima_hora) {
      state.campanha.mensagens_ultima_hora = [];
    }
    
    // Remove mensagens antigas (mais de 1 hora)
    const umaHoraAtras = Date.now() - (60 * 60 * 1000);
    state.campanha.mensagens_ultima_hora = state.campanha.mensagens_ultima_hora.filter(
      timestamp => timestamp > umaHoraAtras
    );
    
    // Verifica se atingiu limite por hora
    const limiteHora = config.mensagens_por_hora || 10;
    if (state.campanha.mensagens_ultima_hora.length >= limiteHora) {
      log('warning', `⚠️ Limite de ${limiteHora} msgs/hora atingido - aguardando...`);
      state.campanha.timeout_id = setTimeout(executarProximoDisparo, 300000); // 5 minutos
      return;
    }
    
    // ═══ VERIFICAR LIMITE TOTAL DO DIA ═══
    // Conta apenas mensagens enviadas HOJE (não as marcadas manualmente de outros dias)
    const inicioHoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate()).getTime();
    
    const totalEnviadosHoje = Object.values(disparados).filter(d => {
      if (d.status !== 'enviado') return false;
      
      // Se foi marcado manualmente, ignora (não conta no limite)
      if (d.manualmente_marcado) return false;
      
      // Conta apenas se foi enviado hoje
      const dataEnvio = new Date(d.timestamp).getTime();
      return dataEnvio >= inicioHoje;
    }).length;
    
    const limiteTotal = config.quantidade_total || 100;
    
    if (totalEnviadosHoje >= limiteTotal) {
      log('warning', `🛑 Limite diário de ${limiteTotal} mensagens atingido - parando campanha`);
      state.campanha.ativa = false;
      state.campanha.pausada = false;
      return;
    }
    
    // Envia mensagem
    await enviarMensagem(numero, config);
    
    // Incrementa contadores
    state.campanha.contador_pausas++;
    state.campanha.mensagens_ultima_hora.push(Date.now());
    
    // Calcula próximo intervalo
    const intervalo = calcularIntervalo(config);
    state.campanha.index_atual++;
    
    log('info', `⏱️ Próximo envio em ${Math.round(intervalo/60)} min | Contador pausas: ${state.campanha.contador_pausas}/${config.pausar_a_cada || 5}`);
    state.campanha.timeout_id = setTimeout(executarProximoDisparo, intervalo * 1000);
    
  } catch (err) {
    log('error', `❌ Erro no loop de disparo: ${err.message}`);
    state.campanha.timeout_id = setTimeout(executarProximoDisparo, 10000);
  }
}

function calcularIntervalo(config) {
  if (config.intervalo_tipo === 'fixo') {
    return config.intervalo_min || 45;
  }
  
  const min = config.intervalo_min || 30;
  const max = config.intervalo_max || 60;
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

async function enviarMensagem(numero, config) {
  try {
    // ═══ VERIFICA RESET À MEIA-NOITE ═══
    verificarResetMeiaNoite();
    
    // ═══ SELECIONA SESSÃO DISPONÍVEL ═══
    const sessao = await selecionarProximaSessao();
    
    if (!sessao) {
      throw new Error('Nenhuma sessão WhatsApp disponível (todas atingiram o limite ou desconectadas)');
    }
    
    log('info', `📱 Usando ${sessao.id} (${sessao.mensagensHoje}/${sessao.limiteDaily} msgs hoje)`);
    
    // Usa cache para reduzir requests
    const media = await lerMediaComCache();
    const disparados = await lerDisparadosComCache();
    
    // ═══ SELECIONA MENSAGEM ALEATÓRIA ═══
    let mensagemEscolhida = '';
    
    if (config.mensagens && Array.isArray(config.mensagens) && config.mensagens.length > 0) {
      // Filtra mensagens válidas (não vazias)
      const mensagensValidas = config.mensagens.filter(msg => msg && msg.trim().length > 0);
      
      if (mensagensValidas.length > 0) {
        // Escolhe aleatoriamente
        const indexAleatorio = Math.floor(Math.random() * mensagensValidas.length);
        mensagemEscolhida = mensagensValidas[indexAleatorio];
        console.log(`🎲 Mensagem escolhida: ${indexAleatorio + 1}/${mensagensValidas.length} - "${mensagemEscolhida.substring(0, 50)}..."`);
      } else {
        throw new Error('Nenhuma mensagem válida configurada');
      }
    } else {
      throw new Error('Nenhuma mensagem configurada (array vazio ou indefinido)');
    }
    
    // Seleciona uma mídia aleatória se configurado
    let midiaUrl = null;
    if (config.enviar_imagens) {
      const todasMidias = [...media.imagens, ...media.videos];
      if (todasMidias.length > 0) {
        midiaUrl = todasMidias[Math.floor(Math.random() * todasMidias.length)];
      }
    }
    
    // ═══ CHAMA API LOCAL COM SESSION_ID ESPECÍFICO ═══
    const result = await chamarAPILocal('/api/enviar', 'POST', {
      numero,
      mensagem: mensagemEscolhida,
      midia: midiaUrl,
      sessionId: sessao.id  // 🔄 NOVO: Especifica qual sessão usar
    });
    
    if (result.ok) {
      disparados[numero] = {
        status: 'enviado',
        timestamp: new Date().toISOString(),
        sessionId: sessao.id  // 🔄 NOVO: Registra qual sessão foi usada
      };
      
      // 🔄 NOVO: Incrementa contador da sessão
      registrarEnvio(sessao.id);
      
      // Salva sessões no Cloudinary
      await salvarSessoesCloudinary();
      
      log('success', `Enviado para ${numero} via ${sessao.id}`);
    } else {
      disparados[numero] = {
        status: 'erro',
        timestamp: new Date().toISOString(),
        erro: result.erro,
        sessionId: sessao.id
      };
      
      // Incrementa contador de erros da sessão
      atualizarSessao(sessao.id, {
        erros: (sessao.erros || 0) + 1
      });
      
      log('error', `Erro ao enviar para ${numero} via ${sessao.id}: ${result.erro}`);
    }
    
    // Salva usando cache
    await salvarDisparadosComCache(disparados);
    
  } catch (err) {
    log('error', `Erro ao enviar mensagem: ${err.message}`);
    
    // Marca como erro no disparados
    const disparados = await lerDisparadosComCache();
    disparados[numero] = {
      status: 'erro',
      timestamp: new Date().toISOString(),
      erro: err.message
    };
    await salvarDisparadosComCache(disparados);
  }
}

// ─── Rota de Teste ───────────────────────────────────────────────────────────

app.post('/api/teste/enviar', async (req, res) => {
  try {
    console.log('📨 [TESTE] Recebido:', JSON.stringify(req.body));
    
    let { numero, mensagem, midias } = req.body;
    
    // Limpa o número (remove tudo que não é dígito)
    if (numero) {
      numero = numero.replace(/\D/g, '');
      console.log(`🧹 [TESTE] Número limpo: ${numero}`);
    }
    
    if (!numero || numero.length < 10) {
      console.log('❌ [TESTE] Número inválido!');
      return res.status(400).json({ ok: false, erro: 'Número inválido ou muito curto' });
    }
    
    console.log(`📱 [TESTE] Enviando para ${numero}...`);
    
    // Envia para API local
    const payload = {
      numero,
      mensagem: mensagem || '',
      midia: midias && midias.length > 0 ? midias[0] : null,
      isTeste: true  // ← Marca como teste
    };
    
    console.log('📦 [TESTE] Payload:', JSON.stringify(payload));
    
    const result = await chamarAPILocal('/api/enviar', 'POST', payload);
    
    console.log('📥 [TESTE] Resposta da API local:', JSON.stringify(result));
    
    if (result.ok) {
      log('success', `[TESTE] Teste enviado para ${numero}`, 'teste');
      res.json({
        ok: true,
        detalhes: {
          numero,
          mensagem: !!mensagem,
          midias: midias ? midias.length : 0
        }
      });
    } else {
      console.log('❌ [TESTE] Erro da API local:', result.erro);
      res.status(500).json(result);
    }
    
  } catch (err) {
    res.status(500).json({ ok: false, erro: err.message });
  }
});

// ─── Inicialização do Servidor ───────────────────────────────────────────────

async function iniciar() {
  // Cria pastas e arquivos padrão
  await garantirPasta('./data');
  await garantirPasta('./uploads');
  
  // NÃO cria arquivos padrão - deixa vazio para forçar leitura do Cloudinary
  // Os arquivos serão criados automaticamente quando houver dados do Cloudinary
  
  // 🔄 NOVO: Carrega sessões do Cloudinary
  console.log('📱 Carregando sessões WhatsApp...');
  await carregarSessoesIniciais();
  
  // Tenta carregar config do Cloudinary (PERSISTE!)
  let configInicial = await lerConfigCloudinary();
  
  if (!configInicial) {
    // Fallback: valores do .env
    configInicial = {
      mensagem: '',
      enviar_imagens: true,
      quantidade_total: 1000,
      intervalo_tipo: 'fixo',
      intervalo_min: parseInt(process.env.CONFIG_INTERVALO_MIN) || 30,
      intervalo_max: parseInt(process.env.CONFIG_INTERVALO_MAX) || 60,
      duracao_horas: parseInt(process.env.CONFIG_DURACAO_HORAS) || 8,
      horario_inicio: process.env.CONFIG_HORARIO_INICIO || '09:00',
      horario_fim: process.env.CONFIG_HORARIO_FIM || '18:00',
      pausar_fim_semana: process.env.CONFIG_PAUSAR_FIM_SEMANA !== 'false',
      ddd_filtro: [],
    };
    
    console.log('⚠️  Nenhuma config encontrada, usando defaults do .env');
    
    // Salva no Cloudinary para próxima vez
    await salvarConfigCloudinary(configInicial);
  }
  
  // VALIDAÇÃO CRÍTICA: Garante que horários são strings válidas
  if (!configInicial.horario_inicio || typeof configInicial.horario_inicio !== 'string') {
    configInicial.horario_inicio = '09:00';
  }
  if (!configInicial.horario_fim || typeof configInicial.horario_fim !== 'string') {
    configInicial.horario_fim = '18:00';
  }
  
  console.log('🔍 Validação de Config:', {
    horario_inicio: configInicial.horario_inicio,
    horario_fim: configInicial.horario_fim,
    intervalo_min: configInicial.intervalo_min,
    intervalo_max: configInicial.intervalo_max
  });
  
  // Salva em JSON local (cache)
  await salvarJSON('./data/config.json', configInicial);
  console.log(`✅ Config carregado: ${configInicial.horario_inicio} - ${configInicial.horario_fim}`);
  
  // ─── Rota de Debug (TEMPORÁRIA) ──────────────────────────────────────────────
  
  app.get('/api/debug/disparados', async (req, res) => {
    try {
      // Força leitura direto do Cloudinary (sem cache)
      const disparados = await lerDisparadosCloudinary();
      
      const numerosParaVerificar = [
        '5511913170143',
        '5511911894023',
        '5511911384251',
        '5511911054021',
        '5511910906427',
        '5511910093995',
        '5511948981802'
      ];
      
      const resultado = {
        total_disparados: Object.keys(disparados || {}).length,
        numeros_verificados: {},
        primeiras_20_chaves: Object.keys(disparados || {}).slice(0, 20),
        cache_timestamp: state.cache.disparados.timestamp,
        cache_idade_segundos: (Date.now() - state.cache.disparados.timestamp) / 1000
      };
      
      numerosParaVerificar.forEach(num => {
        resultado.numeros_verificados[num] = disparados[num] || 'NAO_ENCONTRADO';
      });
      
      res.json(resultado);
    } catch (err) {
      res.status(500).json({ erro: err.message });
    }
  });
  
  app.listen(PORT, () => {
    console.log(`\n🚀 Servidor rodando: http://localhost:${PORT}`);
    console.log(`📱 WhatsApp API: ${WHATSAPP_API_URL}`);
    console.log(`☁️  Cloudinary: ${process.env.CLOUDINARY_CLOUD_NAME || 'não configurado'}`);
    console.log(`💾 Persistência: Cloudinary ✅ (persiste entre deploys)\n`);
    
    if (process.env.RENDER_EXTERNAL_URL) {
      setInterval(() => {
        const protocol = process.env.RENDER_EXTERNAL_URL.startsWith('https') ? require('https') : require('http');
        protocol.get(`${process.env.RENDER_EXTERNAL_URL}/health`, (res) => {
          // Keep-alive bem-sucedido
        }).on('error', (err) => {
          console.error('Keep-alive error:', err.message);
        });
      }, 10 * 60 * 1000);
    }
  });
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
