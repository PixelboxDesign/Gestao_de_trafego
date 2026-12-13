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

// DEBUG COMPLETO DAS ENVs DO CLOUDINARY
console.log('\n🔍 DEBUG CLOUDINARY ENVs:');
console.log('   CLOUDINARY_CLOUD_NAME:', JSON.stringify(process.env.CLOUDINARY_CLOUD_NAME));
console.log('   CLOUDINARY_CLOUD_NAME length:', (process.env.CLOUDINARY_CLOUD_NAME || '').length);
console.log('   CLOUDINARY_CLOUD_NAME tem espaços:', (process.env.CLOUDINARY_CLOUD_NAME || '').includes(' '));
console.log('   CLOUDINARY_API_KEY:', JSON.stringify(process.env.CLOUDINARY_API_KEY));
console.log('   CLOUDINARY_API_KEY length:', (process.env.CLOUDINARY_API_KEY || '').length);
console.log('   CLOUDINARY_API_SECRET:', process.env.CLOUDINARY_API_SECRET ? `${process.env.CLOUDINARY_API_SECRET.substring(0, 10)}... (${process.env.CLOUDINARY_API_SECRET.length} chars)` : '❌ AUSENTE');
console.log('');

// Limpa espaços e caracteres invisíveis
const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();

console.log('✂️  Após limpeza (trim):');
console.log('   cloud_name:', JSON.stringify(cloudName), `(${cloudName.length} chars)`);
console.log('   api_key:', JSON.stringify(apiKey), `(${apiKey.length} chars)`);
console.log('   api_secret:', `${apiSecret.substring(0, 10)}... (${apiSecret.length} chars)`);
console.log('');

if (!cloudName || !apiKey || !apiSecret) {
  console.error('❌ ERRO CRÍTICO: Credenciais do Cloudinary AUSENTES!');
  console.error('   Certifique-se de definir no Render:');
  console.error('   - CLOUDINARY_CLOUD_NAME');
  console.error('   - CLOUDINARY_API_KEY');
  console.error('   - CLOUDINARY_API_SECRET');
}

cloudinary.config({
  cloud_name: cloudName,
  api_key: apiKey,
  api_secret: apiSecret
});

console.log('☁️  Cloudinary configurado com:');
console.log('   cloud_name:', cloudName);
console.log('   api_key:', apiKey);
console.log('');

// ─── Middlewares ─────────────────────────────────────────────────────────────

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

// ─── Estado Global (somente dados, sem WhatsApp) ─────────────────────────────

const state = {
  campanha: {
    ativa: false,
    pausada: false,
    iniciada_em: null,
    index_atual: 0,
    timeout_id: null,
  },
  logs: [],
};

// ─── Funções Utilitárias ─────────────────────────────────────────────────────

function log(tipo, mensagem) {
  const entry = {
    timestamp: new Date().toISOString(),
    tipo,
    mensagem,
  };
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

// ─── Funções Cloudinary para Persistência (PERSISTE ENTRE DEPLOYS!) ─────────

const CONFIG_CLOUDINARY_ID = 'whatsapp-disparo-config';
const NUMEROS_CLOUDINARY_ID = 'whatsapp-disparo-numeros';
const DISPARADOS_CLOUDINARY_ID = 'whatsapp-disparo-disparados';

// ═══════════════════════════════════════════════════════════════════════════
// FUNÇÕES GENÉRICAS DE CLOUDINARY
// ═══════════════════════════════════════════════════════════════════════════

async function salvarNoCloudinary(publicId, dados) {
  try {
    console.log(`💾 [CLOUDINARY] Iniciando upload de ${publicId}...`);
    console.log(`📊 [CLOUDINARY] Tamanho dos dados:`, JSON.stringify(dados).length, 'bytes');
    
    // Usa /tmp no Render (único local gravável)
    const tempDir = process.env.RENDER ? '/tmp' : './data';
    await garantirPasta(tempDir);
    
    const tempFile = `${tempDir}/temp-${publicId}-${Date.now()}.json`;
    await salvarJSON(tempFile, dados);
    console.log(`✅ [CLOUDINARY] Arquivo temporário criado: ${tempFile}`);
    
    // Verifica credenciais ANTES de tentar upload
    if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
      throw new Error('Credenciais do Cloudinary não configuradas! Verifique ENVs.');
    }
    
    // Upload pro Cloudinary como "raw" (não é imagem)
    console.log(`☁️  [CLOUDINARY] Fazendo upload para cloud_name: ${process.env.CLOUDINARY_CLOUD_NAME}`);
    const result = await cloudinary.uploader.upload(tempFile, {
      resource_type: 'raw',
      public_id: publicId,
      overwrite: true,
      invalidate: true,
      use_filename: false,  // NÃO usar o nome do arquivo
      unique_filename: false  // NÃO gerar nome único
    });
    
    console.log(`✅ [CLOUDINARY] ${publicId} salvo com sucesso!`);
    console.log(`   URL: ${result.secure_url}`);
    console.log(`   Public ID: ${result.public_id}`);
    console.log(`   Resource Type: ${result.resource_type}`);
    
    // Limpa arquivo temporário
    try {
      await fs.unlink(tempFile);
      console.log(`🗑️  [CLOUDINARY] Arquivo temporário removido`);
    } catch (unlinkErr) {
      console.warn(`⚠️  [CLOUDINARY] Não foi possível remover temp file: ${unlinkErr.message}`);
    }
    
    return true;
  } catch (err) {
    console.error(`❌ [CLOUDINARY] ERRO CRÍTICO ao salvar ${publicId}:`);
    console.error(`   Mensagem: ${err.message}`);
    console.error(`   Stack:`, err.stack);
    
    // Log de debug das credenciais (sem mostrar valores sensíveis)
    console.error(`   Cloud Name: ${process.env.CLOUDINARY_CLOUD_NAME ? '✅ Definido' : '❌ Ausente'}`);
    console.error(`   API Key: ${process.env.CLOUDINARY_API_KEY ? '✅ Definido' : '❌ Ausente'}`);
    console.error(`   API Secret: ${process.env.CLOUDINARY_API_SECRET ? '✅ Definido' : '❌ Ausente'}`);
    
    return false;
  }
}

async function lerDoCloudinary(publicId) {
  try {
    console.log(`📥 [CLOUDINARY] Lendo ${publicId}...`);
    
    // Verifica credenciais
    if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
      throw new Error('Credenciais do Cloudinary não configuradas!');
    }
    
    // FIX CRÍTICO: Cloudinary adiciona .json automaticamente para arquivos raw
    // Então precisamos buscar com .json no final
    const publicIdComExtensao = publicId.endsWith('.json') ? publicId : `${publicId}.json`;
    console.log(`🔍 [CLOUDINARY] Buscando com public_id: ${publicIdComExtensao}`);
    
    // Busca URL do arquivo no Cloudinary
    const result = await cloudinary.api.resource(publicIdComExtensao, {
      resource_type: 'raw'
    });
    
    console.log(`✅ [CLOUDINARY] ${publicId} encontrado na nuvem`);
    console.log(`   URL: ${result.secure_url}`);
    console.log(`   Criado em: ${result.created_at}`);
    
    // Faz download do conteúdo
    const response = await axios.get(result.secure_url);
    console.log(`✅ [CLOUDINARY] ${publicId} baixado com sucesso`);
    console.log(`   Tamanho: ${JSON.stringify(response.data).length} bytes`);
    
    return response.data;
  } catch (err) {
    if (err.error && err.error.http_code === 404) {
      console.log(`ℹ️  [CLOUDINARY] ${publicId} não existe ainda (404)`);
      return null;
    }
    
    console.error(`❌ [CLOUDINARY] Erro ao ler ${publicId}:`);
    
    // Melhor tratamento de erros
    if (err.response) {
      console.error(`   HTTP Error: ${err.response.status} ${err.response.statusText}`);
    } else if (err.error) {
      console.error(`   API Error:`, JSON.stringify(err.error));
    } else {
      console.error(`   Mensagem: ${err.message || 'Erro desconhecido'}`);
      console.error(`   Stack:`, err.stack);
    }
    
    return null;
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// FUNÇÕES ESPECÍFICAS (WRAPPERS)
// ═══════════════════════════════════════════════════════════════════════════

async function salvarConfigCloudinary(config) {
  return await salvarNoCloudinary(CONFIG_CLOUDINARY_ID, config);
}

async function lerConfigCloudinary() {
  return await lerDoCloudinary(CONFIG_CLOUDINARY_ID);
}

async function salvarNumerosCloudinary(numeros) {
  return await salvarNoCloudinary(NUMEROS_CLOUDINARY_ID, numeros);
}

async function lerNumerosCloudinary() {
  return await lerDoCloudinary(NUMEROS_CLOUDINARY_ID);
}

async function salvarDisparadosCloudinary(disparados) {
  return await salvarNoCloudinary(DISPARADOS_CLOUDINARY_ID, disparados);
}

async function lerDisparadosCloudinary() {
  return await lerDoCloudinary(DISPARADOS_CLOUDINARY_ID);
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

// ─── Rotas de Status ─────────────────────────────────────────────────────────

app.get('/api/status', async (req, res) => {
  // Carrega números do Cloudinary
  let numeros = await lerNumerosCloudinary() || [];
  if (numeros.length === 0) {
    numeros = await lerJSON('./data/numeros.json') || [];
  }
  
  // Carrega disparados do Cloudinary
  let disparados = await lerDisparadosCloudinary() || {};
  if (Object.keys(disparados).length === 0) {
    disparados = await lerJSON('./data/disparados.json') || {};
  }
  
  // Tenta PostgreSQL, fallback pra JSON
  let config;
  try {
    config = await db.getConfig();
  } catch {
    config = await lerConfigCloudinary() || await lerJSON('./data/config.json') || {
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
    config,
  });
});

// ─── Rotas de Logs ───────────────────────────────────────────────────────────

app.get('/api/logs', (req, res) => {
  const limit = parseInt(req.query.limit) || 100;
  res.json(state.logs.slice(-limit).reverse());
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
  limits: { fileSize: 5 * 1024 * 1024 },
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
    // 1. Tenta Cloudinary (PERSISTE!)
    let numeros = await lerNumerosCloudinary();
    let disparados = await lerDisparadosCloudinary();
    
    // 2. Fallback: JSON local
    if (!numeros) {
      numeros = await lerJSON('./data/numeros.json') || [];
      // Salva no Cloudinary para próxima vez
      if (numeros.length > 0) {
        await salvarNumerosCloudinary(numeros);
      }
    }
    
    if (!disparados) {
      disparados = await lerJSON('./data/disparados.json') || {};
      // Salva no Cloudinary para próxima vez
      if (Object.keys(disparados).length > 0) {
        await salvarDisparadosCloudinary(disparados);
      }
    }
    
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
    
    // 1. Carrega do Cloudinary
    let numerosAtuais = await lerNumerosCloudinary() || [];
    
    // 2. Fallback: JSON local
    if (numerosAtuais.length === 0) {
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
    
    // 1. Salva no Cloudinary (PERSISTE!)
    console.log(`💾 Salvando ${numerosFinais.length} números no Cloudinary...`);
    const salvouCloud = await salvarNumerosCloudinary(numerosFinais);
    
    if (!salvouCloud) {
      console.error('⚠️  AVISO: Falha ao salvar no Cloudinary! Dados salvos apenas localmente.');
    }
    
    // 2. Salva em JSON local (cache)
    await salvarJSON('./data/numeros.json', numerosFinais);
    
    await fs.unlink(req.file.path);
    
    log('success', `${adicionados} números adicionados via upload (total: ${numerosFinais.length}) - Cloudinary: ${salvouCloud ? '✅' : '❌'}`);
    res.json({ ok: true, adicionados, total: numerosFinais.length, persistido: salvouCloud });
    
  } catch (err) {
    log('error', `Erro no upload: ${err.message}`);
    res.status(500).json({ ok: false, erro: err.message });
  }
});

app.delete('/api/numeros/limpar', async (req, res) => {
  try {
    // 1. Limpa no Cloudinary
    await salvarNumerosCloudinary([]);
    await salvarDisparadosCloudinary({});
    
    // 2. Limpa JSON local
    await salvarJSON('./data/numeros.json', []);
    await salvarJSON('./data/disparados.json', {});
    
    log('warning', 'Números e disparados limpos (Cloudinary + local)');
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, erro: err.message });
  }
});

// ─── Rotas de Mídia ──────────────────────────────────────────────────────────

app.get('/api/media', async (req, res) => {
  try {
    const media = await lerJSON('./data/media.json') || { imagens: [], videos: [] };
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
    const nome = decodeURIComponent(req.params.nome);
    const media = await lerJSON('./data/media.json') || { imagens: [], videos: [] };
    
    // Remove de imagens
    media.imagens = media.imagens.filter(img => !img.includes(nome));
    // Remove de vídeos
    media.videos = media.videos.filter(vid => !vid.includes(nome));
    
    await salvarJSON('./data/media.json', media);
    
    // Tenta deletar do Cloudinary
    try {
      const publicId = nome.split('/').pop().split('.')[0];
      await cloudinary.uploader.destroy(`whatsapp-disparo/${publicId}`);
    } catch {}
    
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, erro: err.message });
  }
});

// ─── Rotas de Configuração ───────────────────────────────────────────────────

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
    
    // 1. Salva no Cloudinary (PERSISTE!)
    const salvouCloudinary = await salvarConfigCloudinary(config);
    
    if (!salvouCloudinary) {
      console.error('⚠️  AVISO CRÍTICO: Falha ao salvar config no Cloudinary!');
      return res.status(500).json({ 
        ok: false, 
        erro: 'Falha ao salvar no Cloudinary. Verifique os logs do servidor.' 
      });
    }
    
    // 2. Tenta salvar no PostgreSQL
    try {
      await db.setConfig(config);
      log('success', 'Configuração salva no PostgreSQL + Cloudinary');
    } catch (dbErr) {
      console.warn('PostgreSQL falhou, mas Cloudinary OK');
    }
    
    // 3. Salva em JSON local (cache temporário)
    await salvarJSON('./data/config.json', config);
    
    log('success', `Configuração salva no Cloudinary: ${config.horario_inicio} - ${config.horario_fim}`);
    res.json({ ok: true, message: 'Salvo no Cloudinary ✅', config });
  } catch (err) {
    console.error('Erro fatal ao salvar config:', err);
    res.status(500).json({ ok: false, erro: err.message });
  }
});

// ─── Rotas de Campanha ───────────────────────────────────────────────────────

app.post('/api/disparo/iniciar', async (req, res) => {
  try {
    if (state.campanha.ativa) {
      return res.status(400).json({ ok: false, erro: 'Campanha já está ativa' });
    }
    
    const numeros = await lerJSON('./data/numeros.json') || [];
    if (numeros.length === 0) {
      return res.status(400).json({ ok: false, erro: 'Nenhum número cadastrado' });
    }
    
    state.campanha.ativa = true;
    state.campanha.pausada = false;
    state.campanha.iniciada_em = new Date().toISOString();
    state.campanha.index_atual = 0;
    
    log('success', 'Campanha iniciada');
    
    // Inicia o loop de disparo
    executarProximoDisparo();
    
    res.json({ ok: true });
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

// ─── Lógica de Disparo ───────────────────────────────────────────────────────

async function executarProximoDisparo() {
  try {
    if (!state.campanha.ativa || state.campanha.pausada) return;
    
    // Carrega números do Cloudinary
    let numeros = await lerNumerosCloudinary() || [];
    if (numeros.length === 0) {
      numeros = await lerJSON('./data/numeros.json') || [];
    }
    
    // Carrega disparados do Cloudinary
    let disparados = await lerDisparadosCloudinary() || {};
    if (Object.keys(disparados).length === 0) {
      disparados = await lerJSON('./data/disparados.json') || {};
    }
    
    // Tenta Cloudinary, depois PostgreSQL, depois JSON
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
    
    // Verifica se acabou
    if (state.campanha.index_atual >= numeros.length) {
      state.campanha.ativa = false;
      log('success', 'Campanha finalizada - todos os números foram processados');
      return;
    }
    
    const numero = numeros[state.campanha.index_atual];
    
    // Pula se já foi disparado
    if (disparados[numero]) {
      state.campanha.index_atual++;
      executarProximoDisparo();
      return;
    }
    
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
    
    // DEBUG - Log detalhado de horário
    console.log('[HORÁRIO DEBUG]', {
      agoraUTC: agora.toISOString(),
      agoraBrasil: agoraBrasil.toISOString(),
      horaLocal: `${hora}:${String(minuto).padStart(2, '0')}`,
      horaAtual,
      config_inicio: config.horario_inicio,
      config_fim: config.horario_fim,
      horaInicio,
      horaFim,
      dentroDaJanela: horaAtual >= horaInicio && horaAtual < horaFim
    });
    
    if (horaAtual < horaInicio || horaAtual >= horaFim) {
      log('info', `Fora do horário configurado (${config.horario_inicio}-${config.horario_fim}) - aguardando... (Horário atual: ${hora}:${String(minuto).padStart(2, '0')})`);
      state.campanha.timeout_id = setTimeout(executarProximoDisparo, 60000); // 1 minuto
      return;
    }
    
    // Verifica fim de semana - CORRIGIDO PARA FUSO HORÁRIO DO BRASIL
    const diaSemana = agoraBrasil.getDay();
    if (config.pausar_fim_semana && (diaSemana === 0 || diaSemana === 6)) {
      log('info', 'Fim de semana - campanha pausada');
      state.campanha.timeout_id = setTimeout(executarProximoDisparo, 3600000); // 1 hora
      return;
    }
    
    // Envia mensagem
    await enviarMensagem(numero, config);
    
    // Calcula próximo intervalo
    const intervalo = calcularIntervalo(config);
    state.campanha.index_atual++;
    
    log('info', `Próximo envio em ${intervalo}s`);
    state.campanha.timeout_id = setTimeout(executarProximoDisparo, intervalo * 1000);
    
  } catch (err) {
    log('error', `Erro no loop de disparo: ${err.message}`);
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
    const media = await lerJSON('./data/media.json') || { imagens: [], videos: [] };
    
    // Carrega disparados do Cloudinary
    let disparados = await lerDisparadosCloudinary() || {};
    
    // Fallback: JSON local
    if (Object.keys(disparados).length === 0) {
      disparados = await lerJSON('./data/disparados.json') || {};
    }
    
    // Seleciona uma mídia aleatória se configurado
    let midiaUrl = null;
    if (config.enviar_imagens) {
      const todasMidias = [...media.imagens, ...media.videos];
      if (todasMidias.length > 0) {
        midiaUrl = todasMidias[Math.floor(Math.random() * todasMidias.length)];
      }
    }
    
    // Chama API local
    const result = await chamarAPILocal('/api/enviar', 'POST', {
      numero,
      mensagem: config.mensagem || '',
      midia: midiaUrl
    });
    
    if (result.ok) {
      disparados[numero] = {
        status: 'enviado',
        timestamp: new Date().toISOString()
      };
      log('success', `Enviado para ${numero}`);
    } else {
      disparados[numero] = {
        status: 'erro',
        timestamp: new Date().toISOString(),
        erro: result.erro
      };
      log('error', `Erro ao enviar para ${numero}: ${result.erro}`);
    }
    
    // 1. Salva no Cloudinary (PERSISTE!)
    console.log(`💾 Salvando histórico de disparo para ${numero}...`);
    const salvouCloud = await salvarDisparadosCloudinary(disparados);
    
    if (!salvouCloud) {
      console.error(`⚠️  AVISO: Falha ao salvar histórico no Cloudinary para ${numero}`);
    }
    
    // 2. Salva em JSON local (cache)
    await salvarJSON('./data/disparados.json', disparados);
    
  } catch (err) {
    log('error', `Erro ao enviar mensagem: ${err.message}`);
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
      midia: midias && midias.length > 0 ? midias[0] : null
    };
    
    console.log('📦 [TESTE] Payload:', JSON.stringify(payload));
    
    const result = await chamarAPILocal('/api/enviar', 'POST', payload);
    
    console.log('📥 [TESTE] Resposta da API local:', JSON.stringify(result));
    
    if (result.ok) {
      log('success', `Teste enviado para ${numero}`);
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
  
  // ═══════════════════════════════════════════════════════════════════════════
  // CARREGA DADOS DO CLOUDINARY (PERSISTE ENTRE DEPLOYS!)
  // ═══════════════════════════════════════════════════════════════════════════
  
  // 1. Números
  let numerosIniciais = await lerNumerosCloudinary();
  if (!numerosIniciais || numerosIniciais.length === 0) {
    numerosIniciais = await lerJSON('./data/numeros.json') || [];
  }
  await salvarJSON('./data/numeros.json', numerosIniciais);
  console.log(`📱 ${numerosIniciais.length} números carregados`);
  
  // 2. Disparados (histórico)
  let disparadosIniciais = await lerDisparadosCloudinary();
  if (!disparadosIniciais) {
    disparadosIniciais = await lerJSON('./data/disparados.json') || {};
  }
  await salvarJSON('./data/disparados.json', disparadosIniciais);
  const enviados = Object.values(disparadosIniciais).filter(d => d.status === 'enviado').length;
  console.log(`✅ ${enviados} números já disparados`);
  
  // Inicializa PostgreSQL
  let dbDisponivel = false;
  try {
    await db.inicializarDB();
    dbDisponivel = true;
  } catch (err) {
    console.error('⚠️  PostgreSQL não disponível');
  }
  
  // Tenta carregar config do Cloudinary (PERSISTE!)
  let configInicial = await lerConfigCloudinary();
  
  if (!configInicial) {
    // Fallback: tenta PostgreSQL
    if (dbDisponivel) {
      try {
        configInicial = await db.getConfig();
        console.log('✅ Config carregado do PostgreSQL');
      } catch {}
    }
  }
  
  if (!configInicial) {
    // Último fallback: valores do .env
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
  
  app.listen(PORT, () => {
    console.log(`\n🚀 Servidor rodando: http://localhost:${PORT}`);
    console.log(`📱 WhatsApp API: ${WHATSAPP_API_URL}`);
    console.log(`☁️  Cloudinary: ${process.env.CLOUDINARY_CLOUD_NAME || 'não configurado'}`);
    console.log(`💾 Persistência: Cloudinary (números, config, disparados) ✅`);
    console.log(`📊 Status: ${numerosIniciais.length} números | ${enviados} enviados\n`);
    
    if (process.env.RENDER_EXTERNAL_URL) {
      setInterval(() => {
        require('http').get(`${process.env.RENDER_EXTERNAL_URL}/health`);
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
