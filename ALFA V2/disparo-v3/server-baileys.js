const express = require('express');
const { default: makeWASocket, DisconnectReason, useMultiFileAuthState } = require('@whiskeysockets/baileys');
const qrcode = require('qrcode');
const pino = require('pino');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static('public'));

// Estado global
const state = {
  sock: null,
  qr: null,
  status: 'disconnected', // disconnected | qr | connecting | connected
  numero: null,
};

// Inicializa WhatsApp com Baileys
async function iniciarWhatsApp() {
  console.log('🚀 Iniciando WhatsApp com Baileys...');
  
  try {
    const { state: authState, saveCreds } = await useMultiFileAuthState('./auth_info_baileys');
    
    state.sock = makeWASocket({
      auth: authState,
      logger: pino({ level: 'silent' }),
      printQRInTerminal: false,
    });
    
    state.sock.ev.on('creds.update', saveCreds);
    
    state.sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;
      
      if (qr) {
        console.log('📱 QR Code gerado!');
        state.qr = await qrcode.toDataURL(qr);
        state.status = 'qr';
      }
      
      if (connection === 'close') {
        const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
        console.log('Conexão fechada. Reconectar?', shouldReconnect);
        
        if (shouldReconnect) {
          state.status = 'disconnected';
          setTimeout(() => iniciarWhatsApp(), 3000);
        } else {
          state.status = 'disconnected';
        }
      } else if (connection === 'open') {
        console.log('✅ WhatsApp conectado!');
        state.status = 'connected';
        state.numero = state.sock.user?.id?.split(':')[0] || null;
      }
    });
    
  } catch (err) {
    console.error('❌ Erro:', err.message);
    state.status = 'error';
  }
}

// Rotas
app.get('/api/status', async (req, res) => {
  res.json({
    whatsapp: {
      status: state.status,
      numero: state.numero,
    },
    campanha: {
      ativa: false,
      pausada: false,
      iniciada_em: null,
    },
    estatisticas: {
      total: 0,
      enviados: 0,
      erros: 0,
      pendentes: 0,
    },
    config: {},
  });
});

app.get('/api/whatsapp/status', (req, res) => {
  res.json({
    status: state.status,
    numero: state.numero,
  });
});

app.get('/api/whatsapp/qr', (req, res) => {
  res.json({
    disponivel: state.status === 'qr' && !!state.qr,
    qr: state.qr,
    status: state.status,
  });
});

app.post('/api/whatsapp/reconectar', async (req, res) => {
  console.log('🔄 Reconectando...');
  if (state.sock) {
    state.sock.end();
  }
  state.status = 'disconnected';
  state.qr = null;
  setTimeout(() => iniciarWhatsApp(), 1000);
  res.json({ ok: true });
});

app.get('/api/logs', (req, res) => {
  res.json([]);
});

// Inicia servidor
app.listen(PORT, () => {
  console.log(`🚀 Servidor rodando na porta ${PORT}`);
  setTimeout(() => iniciarWhatsApp(), 2000);
});
