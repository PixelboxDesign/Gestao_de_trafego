const { app, BrowserWindow, Tray, Menu, ipcMain } = require('electron');
const path = require('path');
const WhatsAppService = require('./whatsapp-service');

let tray = null;
let mainWindow = null;
let whatsappService = null;

// Configuração
const CONFIG = {
  serverUrl: process.env.SERVER_URL || 'https://seu-site.onrender.com',
  apiKey: process.env.API_KEY || 'sua-chave-secreta-aqui', // Para autenticação
};

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 400,
    height: 600,
    show: false, // Inicia escondido
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    },
    icon: path.join(__dirname, 'assets', 'icon.png')
  });

  mainWindow.loadFile('index.html');

  // Esconde em vez de fechar
  mainWindow.on('close', (event) => {
    if (!app.isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
}

function createTray() {
  const iconPath = path.join(__dirname, 'assets', 'icon.png');
  tray = new Tray(iconPath);

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Abrir WhatsApp',
      click: () => {
        mainWindow.show();
      }
    },
    {
      label: 'Status',
      click: () => {
        const status = whatsappService.getStatus();
        console.log('Status:', status);
        mainWindow.webContents.send('status-update', status);
        mainWindow.show();
      }
    },
    { type: 'separator' },
    {
      label: 'Desconectar WhatsApp',
      click: async () => {
        await whatsappService.disconnect();
      }
    },
    { type: 'separator' },
    {
      label: 'Sair',
      click: () => {
        app.isQuitting = true;
        app.quit();
      }
    }
  ]);

  tray.setToolTip('WhatsApp Disparo');
  tray.setContextMenu(contextMenu);

  // Duplo clique abre a janela
  tray.on('double-click', () => {
    mainWindow.show();
  });

  // Atualiza ícone baseado no status
  whatsappService.on('status-change', (status) => {
    updateTrayIcon(status);
  });
}

function updateTrayIcon(status) {
  let iconName = 'icon.png';
  
  if (status === 'connected') {
    iconName = 'icon-connected.png';
    tray.setToolTip('WhatsApp Disparo - Conectado');
  } else if (status === 'connecting') {
    iconName = 'icon-connecting.png';
    tray.setToolTip('WhatsApp Disparo - Conectando...');
  } else {
    iconName = 'icon-disconnected.png';
    tray.setToolTip('WhatsApp Disparo - Desconectado');
  }

  const iconPath = path.join(__dirname, 'assets', iconName);
  if (require('fs').existsSync(iconPath)) {
    tray.setImage(iconPath);
  }
}

app.whenReady().then(() => {
  console.log('🚀 Iniciando Electron WhatsApp Bridge...');
  
  // Inicializa serviço WhatsApp
  whatsappService = new WhatsAppService(CONFIG);
  
  createWindow();
  createTray();

  // Eventos do WhatsApp
  whatsappService.on('qr', (qr) => {
    console.log('📱 QR Code gerado');
    mainWindow.webContents.send('qr-code', qr);
  });

  whatsappService.on('pairing-code', (code) => {
    console.log('🔑 Pairing code:', code);
    mainWindow.webContents.send('pairing-code', code);
  });

  whatsappService.on('connected', (numero) => {
    console.log('✅ WhatsApp conectado:', numero);
    mainWindow.webContents.send('connected', numero);
  });

  whatsappService.on('disconnected', () => {
    console.log('❌ WhatsApp desconectado');
    mainWindow.webContents.send('disconnected');
  });

  // IPC Handlers
  ipcMain.handle('request-pairing', async (event, phoneNumber) => {
    return await whatsappService.requestPairing(phoneNumber);
  });

  ipcMain.handle('disconnect', async () => {
    return await whatsappService.disconnect();
  });

  ipcMain.handle('get-status', async () => {
    return whatsappService.getStatus();
  });

  ipcMain.handle('send-message', async (event, { to, message, media }) => {
    return await whatsappService.sendMessage(to, message, media);
  });
});

app.on('window-all-closed', () => {
  // Não fecha o app quando fechar janela
  // app.quit() só quando clicar em "Sair" no tray
});

app.on('before-quit', async () => {
  console.log('🛑 Encerrando aplicação...');
  if (whatsappService) {
    await whatsappService.stop();
  }
});
