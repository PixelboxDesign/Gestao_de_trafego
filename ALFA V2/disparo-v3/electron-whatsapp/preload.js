const { contextBridge, ipcRenderer } = require('electron');

// Expõe API segura para o renderer
contextBridge.exposeInMainWorld('electronAPI', {
  // Solicita pairing code
  requestPairing: (phoneNumber) => ipcRenderer.invoke('request-pairing', phoneNumber),
  
  // Desconecta WhatsApp
  disconnect: () => ipcRenderer.invoke('disconnect'),
  
  // Obtém status
  getStatus: () => ipcRenderer.invoke('get-status'),
  
  // Envia mensagem
  sendMessage: (to, message, media) => ipcRenderer.invoke('send-message', { to, message, media }),
  
  // Listeners de eventos
  onQRCode: (callback) => ipcRenderer.on('qr-code', (event, qr) => callback(qr)),
  onPairingCode: (callback) => ipcRenderer.on('pairing-code', (event, code) => callback(code)),
  onConnected: (callback) => ipcRenderer.on('connected', (event, numero) => callback(numero)),
  onDisconnected: (callback) => ipcRenderer.on('disconnected', () => callback()),
  onStatusUpdate: (callback) => ipcRenderer.on('status-update', (event, status) => callback(status)),
});
