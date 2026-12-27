const express = require('express');
const { Client, LocalAuth, MessageMedia } = require('whatsapp-web.js');
const qrcode = require('qrcode');
const cors = require('cors');
const { exec } = require('child_process');
const ngrok = require('@ngrok/ngrok');
const axios = require('axios');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 8080;

const NGROK_AUTHTOKEN = '3F3kLsVXOFXzqlOVJMgZkiLBgwG_2mdA4ir7gGBHGUpmnK2ei';

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Estado com múltiplas sessões
const state = {
  sessoes: [],  // Array de sessões WhatsApp
  ngrokUrl: null,
  ngrokStatus: 'offline',
  logs: [],
  proximaSessaoIndex: 0  // Para rodízio
};

function addLog(tipo, mensagem, categoria = null) {
  const entry = {
    timestamp: new Date().toISOString(),
    tipo,
    mensagem,
    origem: 'whatsapp-local'
  };
  if (categoria) entry.categoria = categoria;
  state.logs.push(entry);
  if (state.logs.length > 500) state.logs.shift();
  console.log(`[${tipo.toUpperCase()}] ${mensagem}`);
}

function criarSessao(sessionId) {
  const sessao = {
    id: sessionId,
    status: 'disconnected',
    qr: null,
    numero: null,
    nome: null,
    client: null,
    enviosRealizados: 0
  };

  console.log(`[SESSAO-${sessionId}] Inicializando...`);
  addLog('info', `[SESSAO-${sessionId}] Inicializando WhatsApp...`);

  sessao.client = new Client({
    authStrategy: new LocalAuth({ clientId: sessionId }),
    puppeteer: {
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
    },
    qrMaxRetries: 5
  });

  sessao.client.on('qr', async (qr) => {
    console.log(`[SESSAO-${sessionId}] QR Code gerado`);
    addLog('info', `[SESSAO-${sessionId}] QR Code gerado - Escaneie para conectar`);
    sessao.status = 'qr';
    sessao.qr = await qrcode.toDataURL(qr);
  });

  sessao.client.on('ready', () => {
    console.log(`[SESSAO-${sessionId}] WhatsApp conectado!`);
    sessao.status = 'connected';
    sessao.qr = null;
    const info = sessao.client.info;
    sessao.numero = info.wid.user;
    sessao.nome = info.pushname || 'Usuário';
    console.log(`[SESSAO-${sessionId}] ${sessao.nome} (${sessao.numero})`);
    addLog('success', `[SESSAO-${sessionId}] WhatsApp conectado: ${sessao.nome} (${sessao.numero})`);
  });

  sessao.client.on('disconnected', () => {
    console.log(`[SESSAO-${sessionId}] Desconectado`);
    addLog('warning', `[SESSAO-${sessionId}] WhatsApp desconectado`);
    sessao.status = 'disconnected';
    sessao.qr = null;
    sessao.numero = null;
    sessao.nome = null;
  });

  sessao.client.initialize();
  return sessao;
}

function obterSessaoParaEnvio() {
  const sessoesConectadas = state.sessoes.filter(s => s.status === 'connected');
  
  if (sessoesConectadas.length === 0) {
    return null;
  }

  // Rodízio: pega a próxima sessão conectada
  let tentativas = 0;
  while (tentativas < state.sessoes.length) {
    const sessao = state.sessoes[state.proximaSessaoIndex];
    state.proximaSessaoIndex = (state.proximaSessaoIndex + 1) % state.sessoes.length;
    
    if (sessao && sessao.status === 'connected') {
      return sessao;
    }
    tentativas++;
  }

  return null;
}

// Rotas da API

app.get('/api/status', (req, res) => {
  const sessoesInfo = state.sessoes.map(s => ({
    id: s.id,
    status: s.status,
    numero: s.numero,
    nome: s.nome,
    qr: s.qr,
    enviosRealizados: s.enviosRealizados
  }));

  res.json({
    sessoes: sessoesInfo,
    totalSessoes: state.sessoes.length,
    sessoesConectadas: state.sessoes.filter(s => s.status === 'connected').length,
    ngrokUrl: state.ngrokUrl,
    ngrokStatus: state.ngrokStatus
  });
});

app.get('/api/logs', (req, res) => {
  const limit = parseInt(req.query.limit) || 100;
  res.json(state.logs.slice(-limit).reverse());
});

app.post('/api/sessao/adicionar', async (req, res) => {
  try {
    const sessionId = `sessao-${Date.now()}`;
    
    // Limpa a pasta de autenticação antiga desta sessão se existir
    const fs = require('fs');
    const path = require('path');
    const authPath = path.join(__dirname, '.wwebjs_auth', `session-${sessionId}`);
    
    if (fs.existsSync(authPath)) {
      console.log(`[SISTEMA] Limpando sessão antiga: ${sessionId}`);
      fs.rmSync(authPath, { recursive: true, force: true });
    }
    
    const novaSessao = criarSessao(sessionId);
    state.sessoes.push(novaSessao);
    
    addLog('info', `[SISTEMA] Nova sessão adicionada: ${sessionId}`);
    res.json({ ok: true, sessionId, totalSessoes: state.sessoes.length });
  } catch (erro) {
    console.error('[ERRO] Erro ao adicionar sessão:', erro.message);
    res.status(500).json({ ok: false, erro: erro.message });
  }
});

app.post('/api/sessao/remover', async (req, res) => {
  try {
    const { sessionId } = req.body;
    const index = state.sessoes.findIndex(s => s.id === sessionId);
    
    if (index === -1) {
      return res.status(404).json({ ok: false, erro: 'Sessão não encontrada' });
    }

    const sessao = state.sessoes[index];
    if (sessao.client) {
      await sessao.client.destroy();
    }

    state.sessoes.splice(index, 1);
    addLog('info', `[SISTEMA] Sessão removida: ${sessionId}`);
    
    res.json({ ok: true, totalSessoes: state.sessoes.length });
  } catch (erro) {
    console.error('[ERRO] Erro ao remover sessão:', erro.message);
    res.status(500).json({ ok: false, erro: erro.message });
  }
});

app.post('/api/sessao/reconectar', async (req, res) => {
  try {
    const { sessionId } = req.body;
    const sessao = state.sessoes.find(s => s.id === sessionId);
    
    if (!sessao) {
      return res.status(404).json({ ok: false, erro: 'Sessão não encontrada' });
    }

    if (sessao.client) {
      await sessao.client.destroy();
    }

    setTimeout(() => {
      const index = state.sessoes.findIndex(s => s.id === sessionId);
      if (index !== -1) {
        state.sessoes[index] = criarSessao(sessionId);
      }
    }, 1000);

    res.json({ ok: true });
  } catch (erro) {
    res.status(500).json({ ok: false, erro: erro.message });
  }
});

app.post('/api/enviar', async (req, res) => {
  let numeroLimpo;
  try {
    const sessao = obterSessaoParaEnvio();
    
    if (!sessao) {
      addLog('error', '[ERRO] Nenhuma sessão WhatsApp conectada');
      return res.status(400).json({ ok: false, erro: 'Nenhuma sessão WhatsApp conectada' });
    }

    const { numero, mensagem, midia, isTeste } = req.body;
    if (!numero || !mensagem) {
      addLog('error', '[ERRO] Número ou mensagem não fornecidos');
      return res.status(400).json({ ok: false, erro: 'Número e mensagem obrigatórios' });
    }
    
    numeroLimpo = numero.replace(/\D/g, '');
    
    // Se já tem 11 dígitos (DDD + 9 + número), adiciona apenas o 55
    if (numeroLimpo.length === 11 && !numeroLimpo.startsWith('55')) {
      numeroLimpo = '55' + numeroLimpo;
      console.log(`[SYNC] Número já normalizado (11 dígitos): ${numeroLimpo}`);
    } 
    // Se tem 10 dígitos (DDD + número sem 9), adiciona 55 + 9
    else if (numeroLimpo.length === 10 && !numeroLimpo.startsWith('55')) {
      const ddd = numeroLimpo.substring(0, 2);
      const numeroSem9 = numeroLimpo.substring(2);
      numeroLimpo = '55' + ddd + '9' + numeroSem9;
      console.log(`[SYNC] Normalizado 10>11 dígitos (adicionou 9): ${numeroLimpo}`);
    }
    // Se já começa com 55, mantém
    else if (numeroLimpo.startsWith('55')) {
      console.log(`[SYNC] Número já tem código país: ${numeroLimpo}`);
    }
    // Se tem menos de 10 dígitos, está inválido
    else {
      throw new Error(`Número inválido: ${numeroLimpo} (${numeroLimpo.length} dígitos)`);
    }
    
    console.log(`[SESSAO-${sessao.id}] Enviando para: ${numeroLimpo}`);
    const categoria = isTeste ? 'teste' : null;
    
    if (midia) {
      addLog('info', `[SESSAO-${sessao.id}] ${isTeste ? '[TESTE] ' : ''}Enviando para ${numeroLimpo} com mídia`, categoria);
    } else {
      addLog('info', `[SESSAO-${sessao.id}] ${isTeste ? '[TESTE] ' : ''}Enviando para ${numeroLimpo}`, categoria);
    }
    
    // ─── Resolve o JID correto via getNumberId (evita erro "No LID for user") ──
    // Números que usam o novo protocolo LID do WhatsApp precisam ter o JID
    // resolvido via API antes do envio, caso contrário ocorre "No LID for user".
    let chatId = `${numeroLimpo}@c.us`;
    try {
      const numberId = await sessao.client.getNumberId(numeroLimpo);
      if (numberId && numberId._serialized) {
        chatId = numberId._serialized;
        console.log(`[JID] Resolvido via getNumberId: ${chatId}`);
      } else {
        // getNumberId retornou null: número não está no WhatsApp ou usa LID.
        // Tenta também com o número sem o 9 (para fixos de 8 dígitos).
        const ddd = numeroLimpo.slice(2, 4); // ex: "75"
        const semNove = '55' + ddd + numeroLimpo.slice(5); // remove o 9
        const numberIdSemNove = await sessao.client.getNumberId(semNove).catch(() => null);
        if (numberIdSemNove && numberIdSemNove._serialized) {
          chatId = numberIdSemNove._serialized;
          console.log(`[JID] Resolvido sem o 9: ${chatId}`);
        } else {
          console.warn(`[JID] getNumberId retornou null para ${numeroLimpo} — usando chatId padrão`);
        }
      }
    } catch (lidErr) {
      console.warn(`[JID] getNumberId falhou (${lidErr.message}) — usando chatId padrão: ${chatId}`);
    }
    
    if (midia) {
      try {
        console.log(`[DOWNLOAD] Baixando mídia de: ${midia}`);
        const response = await axios.get(midia, { responseType: 'arraybuffer' });
        const buffer = Buffer.from(response.data);
        const mimeType = response.headers['content-type'] || 'image/jpeg';
        const filename = midia.split('/').pop().split('?')[0] || 'media';
        
        const media = new MessageMedia(mimeType, buffer.toString('base64'), filename);
        await sessao.client.sendMessage(chatId, media, { caption: mensagem });
        
        console.log(`[OK] Mensagem com mídia enviada para ${numeroLimpo}`);
        addLog('success', `[SESSAO-${sessao.id}] Mensagem com mídia enviada para ${numeroLimpo}`, categoria);
      } catch (erroMedia) {
        console.error(`[ERRO] Erro ao processar mídia:`, erroMedia.message);
        await sessao.client.sendMessage(chatId, mensagem);
        addLog('success', `[SESSAO-${sessao.id}] Mensagem (sem mídia) enviada para ${numeroLimpo}`, categoria);
      }
    } else {
      await sessao.client.sendMessage(chatId, mensagem);
      console.log(`[OK] Mensagem enviada para ${numeroLimpo}`);
      addLog('success', `[SESSAO-${sessao.id}] Mensagem enviada para ${numeroLimpo}`, categoria);
    }
    
    sessao.enviosRealizados++;
    res.json({ ok: true, sessaoUsada: sessao.id });
  } catch (erro) {
    console.error(`[ERRO] Erro ao enviar:`, erro.message);
    addLog('error', `[ERRO] Erro ao enviar para ${numeroLimpo}: ${erro.message}`);
    res.status(500).json({ ok: false, erro: erro.message });
  }
});

/**
 * POST /api/resetar-contadores - Reseta contadores de envio de todas as sessões
 */
app.post('/api/resetar-contadores', (req, res) => {
  try {
    let totalAnterior = 0;
    
    state.sessoes.forEach(sessao => {
      totalAnterior += sessao.enviosRealizados;
      sessao.enviosRealizados = 0;
    });
    
    addLog('success', `🔄 Contadores resetados: ${totalAnterior} envios zerados em ${state.sessoes.length} sessões`);
    
    res.json({
      ok: true,
      totalAnterior,
      totalSessoes: state.sessoes.length,
      mensagem: `Contadores resetados! Total ontem: ${totalAnterior} mensagens`
    });
  } catch (err) {
    console.error('Erro ao resetar contadores:', err);
    res.status(500).json({ ok: false, erro: err.message });
  }
});

app.post('/api/injetar-render', async (req, res) => {
  try {
    const { injetarNoRender } = require('./injetar-env-render');
    
    if (!state.ngrokUrl || state.ngrokStatus !== 'online') {
      return res.json({
        ok: false,
        erro: 'ngrok não está rodando ou não foi possível obter a URL'
      });
    }
    
    const sucesso = await injetarNoRender(state.ngrokUrl);
    
    if (sucesso) {
      res.json({
        ok: true,
        ngrokUrl: state.ngrokUrl,
        mensagem: 'Variáveis injetadas com sucesso! Deploy iniciado no Render.'
      });
    } else {
      res.json({
        ok: false,
        erro: 'Falha ao injetar variáveis.'
      });
    }
  } catch (err) {
    res.json({ ok: false, erro: err.message });
  }
});

// Inicialização
exec('netstat -ano | findstr :8080', (err, stdout) => {
  if (stdout) {
    const lines = stdout.split('\n');
    lines.forEach(line => {
      const match = line.match(/LISTENING\s+(\d+)/);
      if (match) {
        exec(`taskkill /F /PID ${match[1]}`, () => {});
      }
    });
  }
  
  setTimeout(() => {
    app.listen(PORT, async () => {
      console.log(`[SERVER] Servidor na porta ${PORT}`);
      console.log(`[INFO] http://localhost:${PORT}`);
      
      try {
        console.log('[NGROK] Conectando ao ngrok...');
        addLog('info', '[NGROK] Conectando ao ngrok...');
        const listener = await ngrok.connect({
          addr: PORT,
          authtoken: NGROK_AUTHTOKEN
        });
        state.ngrokUrl = listener.url();
        state.ngrokStatus = 'online';
        console.log('[OK] Túnel ngrok estabelecido!');
        console.log('[URL] URL pública: ' + state.ngrokUrl);
        addLog('success', `[OK] Ngrok conectado: ${state.ngrokUrl}`);
        console.log('');
        console.log('[AVISO] IMPORTANTE: Atualize o Render com esta URL!');
        console.log('   WHATSAPP_API_URL=' + state.ngrokUrl);
        console.log('');
      } catch (erro) {
        console.error('[ERRO] Erro ao conectar ngrok:', erro.message);
        addLog('error', `[ERRO] Erro ao conectar ngrok: ${erro.message}`);
        state.ngrokStatus = 'error';
      }
      
      // Cria primeira sessão automaticamente
      const primeiraSessao = criarSessao('sessao-principal');
      state.sessoes.push(primeiraSessao);
      
      setTimeout(() => {
        exec(`start http://localhost:${PORT}`);
      }, 2000);
    });
  }, 1000);
});
