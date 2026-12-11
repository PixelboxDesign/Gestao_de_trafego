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
  pairingCode: null, // NOVO: código de 8 dígitos
  status: 'disconnected', // disconnected | qr | pairing | connecting | connected
  numero: null,
  usePairingCode: true, // USAR PAIRING CODE em vez de QR
  phoneNumber: null, // Número para gerar pairing code
};

// Inicializa WhatsApp com Baileys
async function iniciarWhatsApp(phoneNumber = null) {
  console.log('🚀 Iniciando WhatsApp com Baileys...');
  console.log('📱 Modo:', state.usePairingCode ? 'PAIRING CODE' : 'QR CODE');
  
  try {
    const { state: authState, saveCreds } = await useMultiFileAuthState('./auth_info_baileys');
    
    state.sock = makeWASocket({
      auth: authState,
      logger: pino({ level: 'silent' }), // silent | info | debug
      printQRInTerminal: !state.usePairingCode, // Só imprime QR se não usar pairing
      browser: ['Disparo WhatsApp', 'Chrome', '10.0'],
    });
    
    // Se usar pairing code e tiver número
    if (state.usePairingCode && phoneNumber) {
      console.log('📞 Gerando pairing code para número:', phoneNumber);
      
      // Remove +, espaços e hífens
      const cleanPhone = phoneNumber.replace(/[\s\-\+]/g, '');
      
      // Aguarda conexão iniciar
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      if (!state.sock.authState.creds.registered) {
        console.log('🔑 Solicitando pairing code...');
        const code = await state.sock.requestPairingCode(cleanPhone);
        console.log('✅ PAIRING CODE GERADO:', code);
        state.pairingCode = code;
        state.status = 'pairing';
      }
    }
    
    state.sock.ev.on('creds.update', saveCreds);
    
    state.sock.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect, qr } = update;
      
      console.log('📡 Connection update:', { connection, hasQR: !!qr, lastDisconnect: lastDisconnect?.error?.message });
      
      if (qr && !state.usePairingCode) {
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
          state.pairingCode = null;
          setTimeout(() => iniciarWhatsApp(state.phoneNumber), 5000);
        } else {
          state.status = 'disconnected';
          state.pairingCode = null;
          console.log('⚠️  Deslogado. Limpe a pasta auth_info_baileys e tente novamente.');
        }
      } else if (connection === 'open') {
        console.log('✅ WhatsApp conectado!');
        state.status = 'connected';
        state.numero = state.sock.user?.id?.split(':')[0] || null;
        state.pairingCode = null;
      } else if (connection === 'connecting') {
        console.log('🔄 Conectando...');
        if (!state.pairingCode) {
          state.status = 'connecting';
        }
      }
    });
    
  } catch (err) {
    console.error('❌ Erro crítico:', err.message);
    console.error('Stack:', err.stack);
    state.status = 'error';
    state.pairingCode = null;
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

// NOVO: Rota para obter pairing code
app.get('/api/whatsapp/pairing-code', (req, res) => {
  res.json({
    disponivel: state.status === 'pairing' && !!state.pairingCode,
    code: state.pairingCode,
    status: state.status,
  });
});

// NOVO: Rota para solicitar pairing code com número
app.post('/api/whatsapp/request-pairing', async (req, res) => {
  try {
    const { phoneNumber } = req.body;
    
    if (!phoneNumber) {
      return res.status(400).json({ 
        ok: false, 
        erro: 'Número de telefone não fornecido' 
      });
    }
    
    console.log('📞 Solicitação de pairing code para:', phoneNumber);
    
    state.phoneNumber = phoneNumber;
    state.usePairingCode = true;
    
    // Reinicia conexão com pairing code
    if (state.sock) {
      state.sock.end();
    }
    
    state.status = 'disconnected';
    state.qr = null;
    state.pairingCode = null;
    
    setTimeout(() => iniciarWhatsApp(phoneNumber), 1000);
    
    res.json({ 
      ok: true, 
      mensagem: 'Pairing code será gerado em alguns segundos...' 
    });
    
  } catch (err) {
    console.error('❌ Erro ao solicitar pairing code:', err);
    res.status(500).json({ 
      ok: false, 
      erro: err.message 
    });
  }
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
  console.log('📱 WhatsApp será inicializado quando você solicitar pairing code');
  console.log('👉 Acesse a aba Conexão e digite seu número');
  
  // NÃO inicia automaticamente - aguarda usuário solicitar pairing code
  // setTimeout(() => iniciarWhatsApp(), 2000);
});
