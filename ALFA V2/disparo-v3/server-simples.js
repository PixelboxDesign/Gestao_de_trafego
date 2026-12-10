const express = require('express');
const { default: makeWASocket, DisconnectReason, useMultiFileAuthState, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const qrcode = require('qrcode');
const pino = require('pino');
const path = require('path');
const fs = require('fs').promises;
const multer = require('multer');
const { parse } = require('csv-parse/sync');

const app = express();
const PORT = process.env.PORT || 3000;

// ═══════════════════════════════════════════════════════════════════════════
// MIDDLEWARES
// ═══════════════════════════════════════════════════════════════════════════

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));
app.use('/media', express.static('media'));
app.use('/uploads', express.static('uploads'));

// ═══════════════════════════════════════════════════════════════════════════
// MULTER - Upload de arquivos
// ═══════════════════════════════════════════════════════════════════════════

const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadDir = 'uploads';
    try {
      await fs.mkdir(uploadDir, { recursive: true });
    } catch (err) {}
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage,
  limits: { fileSize: 16 * 1024 * 1024 } // 16MB
});

// ═══════════════════════════════════════════════════════════════════════════
// ESTADO GLOBAL
// ═══════════════════════════════════════════════════════════════════════════

let sock = null;
let qrCode = null;
let isConnected = false;
let connectedNumber = null;
let logs = [];

const state = {
  campanha: {
    ativa: false,
    pausada: false,
    iniciada_em: null,
    index_atual: 0,
    timeout_id: null,
  }
};

// ═══════════════════════════════════════════════════════════════════════════
// FUNÇÕES UTILITÁRIAS
// ═══════════════════════════════════════════════════════════════════════════

function log(tipo, mensagem) {
  const entry = {
    timestamp: new Date().toISOString(),
    tipo, // info | success | error | warning
    mensagem,
  };
  logs.push(entry);
  if (logs.length > 1000) logs.shift(); // Mantém só últimos 1000
  console.log(`[${tipo.toUpperCase()}] ${mensagem}`);
}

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
  const dir = path.dirname(arquivo);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(arquivo, JSON.stringify(dados, null, 2), 'utf8');
}

async function garantirPasta(caminho) {
  try {
    await fs.mkdir(caminho, { recursive: true });
  } catch {}
}

// ═══════════════════════════════════════════════════════════════════════════
// WHATSAPP - Conexão
// ═══════════════════════════════════════════════════════════════════════════

async function connectToWhatsApp() {
    console.log('\n╔═══════════════════════════════════════════════════════════════════╗');
    console.log('║   INICIALIZANDO WHATSAPP BAILEYS                                 ║');
    console.log('╚═══════════════════════════════════════════════════════════════════╝\n');
    
    log('info', 'Inicializando WhatsApp Baileys...');
    
    const authDir = 'sessao-whatsapp';
    await garantirPasta(authDir);
    
    const { state: authState, saveCreds } = await useMultiFileAuthState(authDir);
    const { version } = await fetchLatestBaileysVersion();
    
    console.log('📦 Baileys version:', version);
    
    sock = makeWASocket({
        version,
        logger: pino({ level: 'silent' }),
        printQRInTerminal: false,
        auth: authState,
        browser: ['Disparo WhatsApp', 'Chrome', '1.0.0'],
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;

        console.log('📡 Connection Update:', { connection, hasQR: !!qr });

        if (qr) {
            console.log('📱 QR Code gerado!');
            qrCode = await qrcode.toDataURL(qr);
            isConnected = false;
            log('info', 'QR Code gerado - aguardando leitura');
        }

        if (connection === 'close') {
            const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
            console.log('❌ Conexão fechada. Reconectar?', shouldReconnect);
            isConnected = false;
            connectedNumber = null;
            qrCode = null;
            log('warning', 'Conexão fechada');
            
            if (shouldReconnect) {
                log('info', 'Reconectando...');
                setTimeout(() => connectToWhatsApp(), 3000);
            }
        } else if (connection === 'open') {
            console.log('✅ CONECTADO!');
            isConnected = true;
            connectedNumber = sock.user.id.split(':')[0];
            qrCode = null;
            console.log('📞 Número conectado:', connectedNumber);
            log('success', `WhatsApp conectado - ${connectedNumber}`);
        } else if (connection === 'connecting') {
            console.log('🔄 Conectando...');
            log('info', 'Conectando ao WhatsApp...');
        }
    });
}

// ═══════════════════════════════════════════════════════════════════════════
// API - WhatsApp Status
// ═══════════════════════════════════════════════════════════════════════════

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

app.post('/api/whatsapp/desconectar', async (req, res) => {
    try {
        if (sock) {
            await sock.logout();
            log('info', 'WhatsApp desconectado manualmente');
        }
        isConnected = false;
        connectedNumber = null;
        qrCode = null;
        sock = null;
        res.json({ ok: true });
    } catch (err) {
        log('error', `Erro ao desconectar: ${err.message}`);
        res.status(500).json({ ok: false, erro: err.message });
    }
});

app.post('/api/whatsapp/reconectar', async (req, res) => {
    try {
        log('info', 'Reconectando WhatsApp...');
        if (sock) {
            await sock.logout();
        }
        isConnected = false;
        connectedNumber = null;
        qrCode = null;
        sock = null;
        
        setTimeout(() => connectToWhatsApp(), 1000);
        
        res.json({ ok: true, mensagem: 'Reconectando...' });
    } catch (err) {
        log('error', `Erro ao reconectar: ${err.message}`);
        res.status(500).json({ ok: false, erro: err.message });
    }
});

// ═══════════════════════════════════════════════════════════════════════════
// API - Números
// ═══════════════════════════════════════════════════════════════════════════

app.get('/api/numeros', async (req, res) => {
    try {
        const numeros = await lerJSON('data/numeros.json') || [];
        const disparados = await lerJSON('data/disparados.json') || {};
        res.json({ numeros, disparados });
    } catch (err) {
        log('error', `Erro ao carregar números: ${err.message}`);
        res.status(500).json({ erro: err.message });
    }
});

app.post('/api/numeros/upload', upload.single('arquivo'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ erro: 'Nenhum arquivo enviado' });
        }
        
        const conteudo = await fs.readFile(req.file.path, 'utf8');
        const records = parse(conteudo, {
            columns: false,
            skip_empty_lines: true,
            trim: true
        });
        
        const numeros = records
            .flat()
            .map(n => String(n).replace(/\D/g, ''))
            .filter(n => n.length >= 10);
        
        await salvarJSON('data/numeros.json', numeros);
        
        // Remove arquivo temporário
        await fs.unlink(req.file.path);
        
        log('success', `${numeros.length} números importados`);
        res.json({ ok: true, total: numeros.length });
        
    } catch (err) {
        log('error', `Erro ao importar CSV: ${err.message}`);
        res.status(500).json({ erro: err.message });
    }
});

app.delete('/api/numeros', async (req, res) => {
    try {
        await salvarJSON('data/numeros.json', []);
        await salvarJSON('data/disparados.json', {});
        log('info', 'Lista de números limpa');
        res.json({ ok: true });
    } catch (err) {
        log('error', `Erro ao limpar números: ${err.message}`);
        res.status(500).json({ erro: err.message });
    }
});

// ═══════════════════════════════════════════════════════════════════════════
// API - Mídia
// ═══════════════════════════════════════════════════════════════════════════

app.get('/api/media', async (req, res) => {
    try {
        await garantirPasta('media');
        const arquivos = await fs.readdir('media');
        const lista = [];
        
        for (const arquivo of arquivos) {
            const stats = await fs.stat(path.join('media', arquivo));
            lista.push({
                nome: arquivo,
                tamanho: stats.size,
                url: `/media/${arquivo}`
            });
        }
        
        res.json(lista);
    } catch (err) {
        log('error', `Erro ao listar mídia: ${err.message}`);
        res.json([]);
    }
});

app.post('/api/media/upload', upload.single('arquivo'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ erro: 'Nenhum arquivo enviado' });
        }
        
        await garantirPasta('media');
        const destino = path.join('media', req.file.filename);
        await fs.rename(req.file.path, destino);
        
        log('success', `Mídia enviada: ${req.file.originalname}`);
        
        res.json({ 
            ok: true, 
            arquivo: req.file.filename,
            url: `/media/${req.file.filename}`
        });
        
    } catch (err) {
        log('error', `Erro ao enviar mídia: ${err.message}`);
        res.status(500).json({ erro: err.message });
    }
});

app.delete('/api/media/:arquivo', async (req, res) => {
    try {
        const arquivo = path.join('media', req.params.arquivo);
        await fs.unlink(arquivo);
        log('info', `Mídia removida: ${req.params.arquivo}`);
        res.json({ ok: true });
    } catch (err) {
        log('error', `Erro ao remover mídia: ${err.message}`);
        res.status(500).json({ erro: err.message });
    }
});

// ═══════════════════════════════════════════════════════════════════════════
// API - Configuração
// ═══════════════════════════════════════════════════════════════════════════

app.get('/api/config', async (req, res) => {
    try {
        const config = await lerJSON('data/config.json') || {
            mensagem: '',
            enviar_imagens: true,
            quantidade_total: 1000,
            intervalo_tipo: 'aleatorio',
            intervalo_min: 30,
            intervalo_max: 60,
            duracao_horas: 8,
            horario_inicio: '09:00',
            horario_fim: '18:00',
            pausar_fim_semana: true
        };
        res.json(config);
    } catch (err) {
        log('error', `Erro ao carregar config: ${err.message}`);
        res.status(500).json({ erro: err.message });
    }
});

app.post('/api/config', async (req, res) => {
    try {
        await salvarJSON('data/config.json', req.body);
        log('success', 'Configurações salvas');
        res.json({ ok: true });
    } catch (err) {
        log('error', `Erro ao salvar config: ${err.message}`);
        res.status(500).json({ erro: err.message });
    }
});

// ═══════════════════════════════════════════════════════════════════════════
// API - Status Geral
// ═══════════════════════════════════════════════════════════════════════════

app.get('/api/status', async (req, res) => {
    try {
        const numeros = await lerJSON('data/numeros.json') || [];
        const disparados = await lerJSON('data/disparados.json') || {};
        const config = await lerJSON('data/config.json') || {};
        
        const total = numeros.length;
        const enviados = Object.values(disparados).filter(d => d.status === 'enviado').length;
        const erros = Object.values(disparados).filter(d => d.status === 'erro').length;
        const pendentes = total - enviados - erros;
        
        res.json({
            whatsapp: {
                status: isConnected ? 'connected' : (qrCode ? 'qr' : 'disconnected'),
                numero: connectedNumber
            },
            campanha: state.campanha,
            estatisticas: { total, enviados, erros, pendentes },
            config
        });
    } catch (err) {
        log('error', `Erro ao carregar status: ${err.message}`);
        res.status(500).json({ erro: err.message });
    }
});

// ═══════════════════════════════════════════════════════════════════════════
// API - Logs
// ═══════════════════════════════════════════════════════════════════════════

app.get('/api/logs', (req, res) => {
    const limit = parseInt(req.query.limit) || 100;
    res.json(logs.slice(-limit));
});

app.delete('/api/logs', (req, res) => {
    logs = [];
    res.json({ ok: true });
});

// ═══════════════════════════════════════════════════════════════════════════
// INICIALIZAÇÃO
// ═══════════════════════════════════════════════════════════════════════════

app.listen(PORT, async () => {
    console.log('\n╔═══════════════════════════════════════════════════════════════════╗');
    console.log(`║   Servidor rodando na porta ${PORT}                               ║`);
    console.log('╚═══════════════════════════════════════════════════════════════════╝\n');
    
    // Garante que pastas existem
    await garantirPasta('data');
    await garantirPasta('media');
    await garantirPasta('uploads');
    await garantirPasta('sessao-whatsapp');
    
    // Inicializa arquivos JSON se não existirem
    if (!await lerJSON('data/numeros.json')) {
        await salvarJSON('data/numeros.json', []);
    }
    if (!await lerJSON('data/disparados.json')) {
        await salvarJSON('data/disparados.json', {});
    }
    if (!await lerJSON('data/config.json')) {
        await salvarJSON('data/config.json', {
            mensagem: '',
            enviar_imagens: true,
            quantidade_total: 1000,
            intervalo_tipo: 'aleatorio',
            intervalo_min: 30,
            intervalo_max: 60,
            duracao_horas: 8,
            horario_inicio: '09:00',
            horario_fim: '18:00',
            pausar_fim_semana: true
        });
    }
    
    log('info', 'Sistema iniciado');
    connectToWhatsApp();
});
