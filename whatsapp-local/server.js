const express = require('express');
const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode');
const cors = require('cors');
const { exec } = require('child_process');

const app = express();
const PORT = 8080;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

const state = {
  status: 'disconnected',
  qr: null,
  numero: null,
  nome: null,
  client: null
};

function iniciarWhatsApp() {
  console.log('🚀 Inicializando WhatsApp...');
  
  state.client = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: {
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    }
  });

  state.client.on('qr', async (qr) => {
    console.log('📱 QR Code gerado');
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
  });

  state.client.on('disconnected', () => {
    console.log('⚠️  Desconectado');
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
    qr: state.qr
  });
});

app.post('/api/enviar', async (req, res) => {
  let numeroLimpo;
  try {
    if (state.status !== 'connected') {
      return res.status(400).json({ ok: false, erro: 'WhatsApp não conectado' });
    }
    const { numero, mensagem } = req.body;
    if (!numero || !mensagem) {
      return res.status(400).json({ ok: false, erro: 'Número e mensagem obrigatórios' });
    }
    
    // Limpa o número (remove caracteres não numéricos)
    numeroLimpo = numero.replace(/\D/g, '');
    
    // Se o número não começa com 55 (código do Brasil), adiciona
    if (!numeroLimpo.startsWith('55')) {
      numeroLimpo = '55' + numeroLimpo;
    }
    
    console.log(`📤 Enviando para: ${numeroLimpo}`);
    
    const chatId = `${numeroLimpo}@c.us`;
    await state.client.sendMessage(chatId, mensagem);
    
    console.log(`✅ Mensagem enviada para ${numeroLimpo}`);
    res.json({ ok: true });
  } catch (erro) {
    console.error(`❌ Erro ao enviar:`, erro.message);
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
    const { injetarNoRender, obterUrlNgrok } = require('./injetar-env-render');
    
    console.log('🔄 Obtendo URL do ngrok...');
    const ngrokUrl = await obterUrlNgrok();
    
    if (!ngrokUrl) {
      return res.json({
        ok: false,
        erro: 'ngrok não está rodando ou não foi possível obter a URL'
      });
    }
    
    console.log('✅ URL ngrok:', ngrokUrl);
    console.log('🚀 Injetando variáveis no Render...');
    
    const sucesso = await injetarNoRender(ngrokUrl);
    
    if (sucesso) {
      res.json({
        ok: true,
        ngrokUrl,
        total: 6,
        mensagem: 'Variáveis injetadas com sucesso! Faça deploy manual no Render.'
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
    app.listen(PORT, () => {
      console.log(`🚀 Servidor na porta ${PORT}`);
      console.log(`📱 http://localhost:${PORT}`);
      iniciarWhatsApp();
      
      // Abre navegador automaticamente
      setTimeout(() => {
        exec(`start http://localhost:${PORT}`);
      }, 2000);
    });
  }, 1000);
});
