const { default: makeWASocket, DisconnectReason, useMultiFileAuthState, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const pino = require('pino');
const qrcode = require('qrcode');
const { EventEmitter } = require('events');
const io = require('socket.io-client');
const express = require('express');

class WhatsAppService extends EventEmitter {
  constructor(config) {
    super();
    this.config = config;
    this.sock = null;
    this.status = 'disconnected';
    this.numero = null;
    this.qr = null;
    this.pairingCode = null;
    
    // WebSocket para comunicação com servidor
    this.socket = null;
    
    // API REST local para receber comandos
    this.app = express();
    this.server = null;
    
    this.init();
  }

  async init() {
    console.log('🔧 Inicializando WhatsApp Service...');
    
    // Inicia API REST local
    this.startLocalAPI();
    
    // Conecta ao servidor via WebSocket
    this.connectToServer();
    
    // NÃO inicia WhatsApp automaticamente
    // Aguarda comando do usuário
  }

  startLocalAPI() {
    this.app.use(express.json());

    // Endpoint de saúde
    this.app.get('/health', (req, res) => {
      res.json({
        ok: true,
        status: this.status,
        numero: this.numero
      });
    });

    // Endpoint para enviar mensagem
    this.app.post('/send', async (req, res) => {
      try {
        const { to, message, media } = req.body;
        
        if (!this.sock || this.status !== 'connected') {
          return res.status(503).json({ ok: false, erro: 'WhatsApp não conectado' });
        }

        const result = await this.sendMessage(to, message, media);
        res.json({ ok: true, result });
        
      } catch (err) {
        console.error('❌ Erro ao enviar mensagem:', err);
        res.status(500).json({ ok: false, erro: err.message });
      }
    });

    // Endpoint para obter status
    this.app.get('/status', (req, res) => {
      res.json(this.getStatus());
    });

    this.server = this.app.listen(5000, () => {
      console.log('✅ API REST local rodando em http://localhost:5000');
    });
  }

  connectToServer() {
    console.log('🔌 Conectando ao servidor:', this.config.serverUrl);
    
    this.socket = io(this.config.serverUrl, {
      auth: {
        apiKey: this.config.apiKey,
        type: 'electron-bridge'
      },
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: Infinity
    });

    this.socket.on('connect', () => {
      console.log('✅ Conectado ao servidor via WebSocket');
      this.socket.emit('bridge-status', this.getStatus());
    });

    this.socket.on('disconnect', () => {
      console.log('❌ Desconectado do servidor');
    });

    // Recebe comandos do servidor
    this.socket.on('request-pairing', async (data) => {
      console.log('📞 Servidor solicitou pairing:', data.phoneNumber);
      const result = await this.requestPairing(data.phoneNumber);
      this.socket.emit('pairing-response', result);
    });

    this.socket.on('send-message', async (data) => {
      console.log('💬 Servidor solicitou envio de mensagem');
      const result = await this.sendMessage(data.to, data.message, data.media);
      this.socket.emit('message-response', result);
    });

    this.socket.on('disconnect-whatsapp', async () => {
      console.log('🔌 Servidor solicitou desconexão');
      await this.disconnect();
    });
  }

  async startWhatsApp(phoneNumber = null) {
    console.log('🚀 Iniciando WhatsApp...');
    
    try {
      const { state: authState, saveCreds } = await useMultiFileAuthState('./auth_info_baileys');
      const { version } = await fetchLatestBaileysVersion();

      this.sock = makeWASocket({
        version,
        auth: authState,
        logger: pino({ level: 'silent' }),
        printQRInTerminal: false,
        browser: ['WhatsApp Disparo', 'Chrome', '10.0'],
      });

      // Se tiver número, solicita pairing code
      if (phoneNumber) {
        await this.generatePairingCode(phoneNumber);
      }

      this.sock.ev.on('creds.update', saveCreds);

      this.sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;

        console.log('📡 Connection update:', connection);

        if (qr) {
          console.log('📱 QR Code gerado');
          this.qr = await qrcode.toDataURL(qr);
          this.status = 'qr';
          this.emit('qr', this.qr);
          this.notifyServer();
        }

        if (connection === 'close') {
          const statusCode = lastDisconnect?.error?.output?.statusCode;
          const shouldReconnect = statusCode !== DisconnectReason.loggedOut;

          console.log('❌ Conexão fechada:', statusCode);

          if (shouldReconnect) {
            this.status = 'disconnected';
            this.emit('disconnected');
            this.notifyServer();
            setTimeout(() => this.startWhatsApp(phoneNumber), 5000);
          } else {
            this.status = 'disconnected';
            this.emit('disconnected');
            this.notifyServer();
          }
        } else if (connection === 'open') {
          console.log('✅ WhatsApp conectado!');
          this.status = 'connected';
          this.numero = this.sock.user?.id?.split(':')[0] || null;
          this.pairingCode = null;
          this.qr = null;
          this.emit('connected', this.numero);
          this.notifyServer();
        } else if (connection === 'connecting') {
          console.log('🔄 Conectando...');
          if (!this.pairingCode) {
            this.status = 'connecting';
            this.emit('status-change', 'connecting');
            this.notifyServer();
          }
        }
      });

    } catch (err) {
      console.error('❌ Erro ao iniciar WhatsApp:', err);
      this.status = 'error';
      this.emit('error', err);
      this.notifyServer();
    }
  }

  async generatePairingCode(phoneNumber) {
    try {
      let cleanPhone = phoneNumber.replace(/[\s\-\+]/g, '');

      if (cleanPhone.length === 11 && !cleanPhone.startsWith('55')) {
        cleanPhone = '55' + cleanPhone;
      }

      console.log('📱 Gerando pairing code para:', cleanPhone);

      await new Promise(resolve => setTimeout(resolve, 3000));

      if (!this.sock.authState.creds.registered) {
        const code = await this.sock.requestPairingCode(cleanPhone);
        console.log('✅ Pairing code gerado:', code);
        this.pairingCode = code;
        this.status = 'pairing';
        this.emit('pairing-code', code);
        this.notifyServer();
        return { ok: true, code };
      }

      return { ok: false, erro: 'Já registrado' };

    } catch (err) {
      console.error('❌ Erro ao gerar pairing code:', err);
      this.status = 'error';
      this.emit('error', err);
      this.notifyServer();
      return { ok: false, erro: err.message };
    }
  }

  async requestPairing(phoneNumber) {
    console.log('📞 Requisitando pairing para:', phoneNumber);
    
    if (this.sock) {
      this.sock.end();
    }

    return await this.startWhatsApp(phoneNumber);
  }

  async sendMessage(to, message, mediaUrl = null) {
    if (!this.sock || this.status !== 'connected') {
      throw new Error('WhatsApp não conectado');
    }

    const jid = to.includes('@') ? to : `${to}@s.whatsapp.net`;

    if (mediaUrl) {
      // Envia mídia
      return await this.sock.sendMessage(jid, {
        image: { url: mediaUrl },
        caption: message
      });
    } else {
      // Envia texto
      return await this.sock.sendMessage(jid, { text: message });
    }
  }

  async disconnect() {
    console.log('🔌 Desconectando WhatsApp...');
    
    if (this.sock) {
      await this.sock.logout();
      this.sock.end();
      this.sock = null;
    }

    this.status = 'disconnected';
    this.numero = null;
    this.qr = null;
    this.pairingCode = null;
    
    this.emit('disconnected');
    this.notifyServer();
  }

  getStatus() {
    return {
      status: this.status,
      numero: this.numero,
      qr: this.qr,
      pairingCode: this.pairingCode
    };
  }

  notifyServer() {
    if (this.socket && this.socket.connected) {
      this.socket.emit('bridge-status', this.getStatus());
    }
  }

  async stop() {
    console.log('🛑 Parando serviço...');
    
    if (this.sock) {
      this.sock.end();
    }

    if (this.socket) {
      this.socket.disconnect();
    }

    if (this.server) {
      this.server.close();
    }
  }
}

module.exports = WhatsAppService;
