const express = require('express');
const { default: makeWASocket, DisconnectReason, useMultiFileAuthState, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const qrcode = require('qrcode');
const pino = require('pino');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static('public'));

let sock = null;
let qrCode = null;
let isConnected = false;
let connectedNumber = null;

async function connectToWhatsApp() {
    const { state, saveCreds } = await useMultiFileAuthState('auth_info');
    const { version } = await fetchLatestBaileysVersion();
    
    sock = makeWASocket({
        version,
        logger: pino({ level: 'silent' }),
        printQRInTerminal: true,
        auth: state,
        browser: ['Chrome (Linux)', '', ''],
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;

        console.log('📡 Update:', { connection, hasQR: !!qr });

        if (qr) {
            console.log('📱 QR Code gerado!');
            qrCode = await qrcode.toDataURL(qr);
            isConnected = false;
        }

        if (connection === 'close') {
            const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
            console.log('❌ Conexão fechada. Reconectar?', shouldReconnect);
            isConnected = false;
            connectedNumber = null;
            if (shouldReconnect) {
                connectToWhatsApp();
            }
        } else if (connection === 'open') {
            console.log('✅ CONECTADO!');
            isConnected = true;
            connectedNumber = sock.user.id.split(':')[0];
            qrCode = null; // LIMPA O QR CODE
            console.log('Número conectado:', connectedNumber);
        } else if (connection === 'connecting') {
            console.log('🔄 Conectando...');
        }
    });
}

app.get('/api/whatsapp/status', (req, res) => {
    res.json({
        status: isConnected ? 'connected' : (qrCode ? 'qr' : 'disconnected'),
        numero: connectedNumber
    });
});

app.get('/api/whatsapp/qr', (req, res) => {
    res.json({
        disponivel: !!qrCode,
        qr: qrCode,
        status: isConnected ? 'connected' : (qrCode ? 'qr' : 'disconnected')
    });
});

app.get('/api/status', (req, res) => {
    res.json({
        whatsapp: {
            status: isConnected ? 'connected' : (qrCode ? 'qr' : 'disconnected'),
            numero: connectedNumber
        },
        campanha: { ativa: false, pausada: false, iniciada_em: null },
        estatisticas: { total: 0, enviados: 0, erros: 0, pendentes: 0 },
        config: {}
    });
});

app.get('/api/logs', (req, res) => {
    res.json([]);
});

app.listen(PORT, () => {
    console.log(`Servidor rodando na porta ${PORT}`);
    connectToWhatsApp();
});
