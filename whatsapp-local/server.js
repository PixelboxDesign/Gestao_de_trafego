const express = require('express');
const { Client, LocalAuth, MessageMedia } = require('whatsapp-web.js');
const qrcode = require('qrcode');
const cors = require('cors');
const { exec } = require('child_process');
const ngrok = require('@ngrok/ngrok');
const axios = require('axios');

const app = express();
const PORT = 8080;

// Configuração do ngrok
const NGROK_AUTHTOKEN = '3F3kLsVXOFXzqlOVJMgZkiLBgwG_2mdA4ir7gGBHGUpmnK2ei';
// Plano gratuito não permite domínio fixo - URL será temporária

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

const state = {
  status: 'disconnected',
  qr: null,
  numero: null,
  nome: null,
  client: null,
  ngrokUrl: null,
  ngrokStatus: 'offline',
  logs: []  // ← NOVO: Array para armazenar logs
};

// ← NOVO: Função para adicionar logs
function addLog(tipo, mensagem, categoria = null) {
  const entry = {
    timestamp: new Date().toISOString(),
    tipo,
    mensagem,
    origem: 'whatsapp-local'
  };
  
  if (categoria) {
    entry.categoria = categoria;
  }
  
  state.logs.push(entry);
  if (state.logs.length > 500) state.logs.shift();  // Limita a 500
  console.log(`[${tipo.toUpperCase()}] ${mensagem}`);
}

function iniciarWhatsApp() {
  console.log('🚀 Inicializando WhatsApp...');
  addLog('info', '🚀 Inicializando WhatsApp...');
  
  state.client = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: {
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    }
  });

  state.client.on('qr', async (qr) => {
    console.log('📱 QR Code gerado');
    addLog('info', '📱 QR Code gerado - Escaneie para conectar');
    state.status = 'qr';
    state.qr = await qrcode.toDataURL(qr);
  });

  state.client.on('ready', () => {
    console.log('✅ WhatsApp conectado!');
    state.status = 'connected';
    state.qr = null;
    const info = state.client.info;
    state.numero = info.wid.user;
    state.nome = info.pushname || 'Usuário';
    console.log(`📱 ${state.nome} (${state.numero})`);
    addLog('success', `✅ WhatsApp conectado: ${state.nome} (${state.numero})`);
  });

  state.client.on('disconnected', () => {
    console.log('⚠️  Desconectado');
    addLog('warning', '⚠️ WhatsApp desconectado');
    state.status = 'disconnected';
    state.qr = null;
    state.numero = null;
    state.nome = null;
  });

  state.client.initialize();
}

app.get('/api/status', (req, res) => {
  res.json({
    status: state.status,
    numero: state.numero,
    nome: state.nome,
    qr: state.qr,
    ngrokUrl: state.ngrokUrl,
    ngrokStatus: state.ngrokStatus
  });
});

// ← NOVO: Rota para retornar logs do WhatsApp Local
app.get('/api/logs', (req, res) => {
  const limit = parseInt(req.query.limit) || 100;
  res.json(state.logs.slice(-limit).reverse());
});

app.post('/api/enviar', async (req, res) => {
  let numeroLimpo;
  try {
    if (state.status !== 'connected') {
      addLog('error', '❌ WhatsApp não conectado');
      return res.status(400).json({ ok: false, erro: 'WhatsApp não conectado' });
    }
    const { numero, mensagem, midia, isTeste } = req.body;
    if (!numero || !mensagem) {
      addLog('error', '❌ Número ou mensagem não fornecidos');
      return res.status(400).json({ ok: false, erro: 'Número e mensagem obrigatórios' });
    }
    
    // Limpa o número (remove caracteres não numéricos)
    numeroLimpo = numero.replace(/\D/g, '');
    
    // ⚡ NORMALIZAÇÃO: Números armazenados têm formato DDD + 9 dígitos (já com o 9)
    // Ex: 75992739695 (11 dígitos) -> 557592739695 (13 dígitos)
    // Ex: 7596421602 (10 dígitos - SEM o 9) -> 55759642160 -> 5575996421602 (13 dígitos)
    
    // Se o número não começa com 55, adiciona o código do Brasil
    if (!numeroLimpo.startsWith('55')) {
      numeroLimpo = '55' + numeroLimpo;
    }
    
    // Verifica se precisa adicionar o 9º dígito
    if (numeroLimpo.length === 12) {
      // Número com 8 dígitos (formato antigo) -> adiciona o 9
      // 557596421602 -> 5575996421602
      const ddd = numeroLimpo.substring(2, 4);
      const numeroSem9 = numeroLimpo.substring(4);
      numeroLimpo = '55' + ddd + '9' + numeroSem9;
      console.log(`🔄 Normalizado 8→9 dígitos: ${numeroLimpo}`);
    } else if (numeroLimpo.length === 13) {
      // Número já tem 9 dígitos (formato correto)
      console.log(`✅ Número já normalizado: ${numeroLimpo}`);
    } else {
      console.log(`⚠️ Número com formato inesperado (${numeroLimpo.length} dígitos): ${numeroLimpo}`);
    }
    
    console.log(`📤 Enviando para: ${numeroLimpo}`);
    const categoria = isTeste ? 'teste' : null;
    
    if (midia) {
      console.log(`🖼️ Com mídia: ${midia}`);
      addLog('info', `📤 ${isTeste ? '[TESTE] ' : ''}Enviando para ${numeroLimpo} com mídia`, categoria);
    } else {
      addLog('info', `📤 ${isTeste ? '[TESTE] ' : ''}Enviando para ${numeroLimpo}`, categoria);
    }
    
    const chatId = `${numeroLimpo}@c.us`;
    
    // Se tem mídia, baixa e envia com a mensagem
    if (midia) {
      try {
        console.log(`⬇️ Baixando mídia de: ${midia}`);
        addLog('info', `⬇️ ${isTeste ? '[TESTE] ' : ''}Baixando mídia...`, categoria);
        const response = await axios.get(midia, { responseType: 'arraybuffer' });
        const buffer = Buffer.from(response.data);
        const mimeType = response.headers['content-type'] || 'image/jpeg';
        const filename = midia.split('/').pop().split('?')[0] || 'media';
        
        console.log(`📦 Mídia baixada: ${mimeType}, ${buffer.length} bytes`);
        
        const media = new MessageMedia(mimeType, buffer.toString('base64'), filename);
        await state.client.sendMessage(chatId, media, { caption: mensagem });
        
        console.log(`✅ Mensagem com mídia enviada para ${numeroLimpo}`);
        addLog('success', `✅ ${isTeste ? '[TESTE] ' : ''}Mensagem com mídia enviada para ${numeroLimpo}`, categoria);
      } catch (erroMedia) {
        console.error(`❌ Erro ao processar mídia:`, erroMedia.message);
        addLog('warning', `⚠️ ${isTeste ? '[TESTE] ' : ''}Erro ao processar mídia, enviando só texto para ${numeroLimpo}`, categoria);
        // Se falhar mídia, envia só texto
        await state.client.sendMessage(chatId, mensagem);
        console.log(`✅ Mensagem (sem mídia) enviada para ${numeroLimpo}`);
        addLog('success', `✅ ${isTeste ? '[TESTE] ' : ''}Mensagem (sem mídia) enviada para ${numeroLimpo}`, categoria);
      }
    } else {
      // Sem mídia, envia só texto
      await state.client.sendMessage(chatId, mensagem);
      console.log(`✅ Mensagem enviada para ${numeroLimpo}`);
      addLog('success', `✅ ${isTeste ? '[TESTE] ' : ''}Mensagem enviada para ${numeroLimpo}`, categoria);
    }
    
    res.json({ ok: true });
  } catch (erro) {
    console.error(`❌ Erro ao enviar:`, erro.message);
    addLog('error', `❌ Erro ao enviar para ${numeroLimpo}: ${erro.message}`);
    res.status(500).json({ ok: false, erro: erro.message });
  }
});

app.post('/api/desconectar', async (req, res) => {
  try {
    if (state.client) {
      await state.client.destroy();
      state.status = 'disconnected';
      state.qr = null;
      state.numero = null;
      state.nome = null;
    }
    res.json({ ok: true });
  } catch (erro) {
    res.status(500).json({ ok: false, erro: erro.message });
  }
});

app.post('/api/reconectar', async (req, res) => {
  try {
    if (state.client) {
      await state.client.destroy();
    }
    setTimeout(() => iniciarWhatsApp(), 1000);
    res.json({ ok: true });
  } catch (erro) {
    res.status(500).json({ ok: false, erro: erro.message });
  }
});

// Rota para injetar variáveis no Render automaticamente
app.post('/api/injetar-render', async (req, res) => {
  try {
    const { injetarNoRender } = require('./injetar-env-render');
    
    console.log('🔄 Obtendo URL do ngrok...');
    
    if (!state.ngrokUrl || state.ngrokStatus !== 'online') {
      return res.json({
        ok: false,
        erro: 'ngrok não está rodando ou não foi possível obter a URL'
      });
    }
    
    console.log('✅ URL ngrok:', state.ngrokUrl);
    console.log('🚀 Injetando variáveis no Render...');
    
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
        erro: 'Falha ao injetar variáveis. Verifique API Key e Service ID no arquivo injetar-env-render.js'
      });
    }
    
  } catch (err) {
    console.error('❌ Erro:', err);
    res.json({
      ok: false,
      erro: err.message
    });
  }
});

// Mata processos na porta 8080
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
      console.log(`🚀 Servidor na porta ${PORT}`);
      console.log(`📱 http://localhost:${PORT}`);
      
      // Inicializa ngrok com URL temporária (plano gratuito)
      try {
        console.log('🌐 Conectando ao ngrok...');
        addLog('info', '🌐 Conectando ao ngrok...');
        const listener = await ngrok.connect({
          addr: PORT,
          authtoken: NGROK_AUTHTOKEN
        });
        state.ngrokUrl = listener.url();
        state.ngrokStatus = 'online';
        console.log('✅ Túnel ngrok estabelecido!');
        console.log('🌍 URL pública: ' + state.ngrokUrl);
        addLog('success', `✅ Ngrok conectado: ${state.ngrokUrl}`);
        console.log('');
        console.log('⚠️  IMPORTANTE: Atualize o Render com esta URL!');
        console.log('   WHATSAPP_API_URL=' + state.ngrokUrl);
        console.log('');
      } catch (erro) {
        console.error('❌ Erro ao conectar ngrok:', erro.message);
        addLog('error', `❌ Erro ao conectar ngrok: ${erro.message}`);
        state.ngrokStatus = 'error';
      }
      
      iniciarWhatsApp();
      
      // Abre navegador automaticamente
      setTimeout(() => {
        exec(`start http://localhost:${PORT}`);
      }, 2000);
    });
  }, 1000);
});
