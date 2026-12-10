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
      logger: pino({ level: 'info' }), // ATIVA LOGS PARA VER O ERRO
      printQRInTerminal: true, // IMPRIME QR NO CONSOLE TAMBÉM
    });
    
    state.sock.ev.on('creds.update', saveCreds);
    
    state.sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;
      
      console.log('📡 Connection update:', { connection, hasQR: !!qr, lastDisconnect: lastDisconnect?.error?.message });
      
      if (qr) {
        console.log('📱 QR Code gerado!');
        state.qr = await qrcode.toDataURL(qr);
        state.status = 'qr';
      }
      
      if (connection === 'close') {
        const statusCode = lastDisconnect?.error?.output?.statusCode;
        const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
        
        console.log('❌ Conexão fechada:', {
          statusCode,
          shouldReconnect,
          error: lastDisconnect?.error?.message
        });
        
        if (shouldReconnect) {
          state.status = 'disconnected';
          setTimeout(() => iniciarWhatsApp(), 5000); // 5 segundos entre tentativas
        } else {
          state.status = 'disconnected';
          console.log('⚠️  Deslogado. Limpe a pasta auth_info_baileys e tente novamente.');
        }
      } else if (connection === 'open') {
        console.log('✅ WhatsApp conectado!');
        state.status = 'connected';
        state.numero = state.sock.user?.id?.split(':')[0] || null;
      } else if (connection === 'connecting') {
        console.log('🔄 Conectando...');
        state.status = 'connecting';
      }
    });
    
  } catch (err) {
    console.error('❌ Erro crítico:', err.message);
    console.error('Stack:', err.stack);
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
