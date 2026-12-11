// Elementos DOM
const statusDot = document.getElementById('statusDot');
const statusText = document.getElementById('statusText');
const numeroText = document.getElementById('numeroText');
const pairingForm = document.getElementById('pairingForm');
const phoneInput = document.getElementById('phoneInput');
const btnConnect = document.getElementById('btnConnect');
const qrContainer = document.getElementById('qrContainer');
const qrImage = document.getElementById('qrImage');
const pairingContainer = document.getElementById('pairingContainer');
const pairingCode = document.getElementById('pairingCode');
const connectedCard = document.getElementById('connectedCard');
const connectedNumber = document.getElementById('connectedNumber');
const btnDisconnect = document.getElementById('btnDisconnect');

// Estado
let currentStatus = 'disconnected';

// Event Listeners
btnConnect.addEventListener('click', async () => {
  const phone = phoneInput.value.trim();
  
  if (!phone || phone.length < 10) {
    alert('Digite um número válido');
    return;
  }

  btnConnect.disabled = true;
  btnConnect.textContent = '⏳ Gerando código...';
  
  try {
    const result = await window.electronAPI.requestPairing(phone);
    console.log('Pairing result:', result);
  } catch (err) {
    console.error('Erro:', err);
    alert('Erro ao gerar código: ' + err.message);
    btnConnect.disabled = false;
    btnConnect.textContent = '🔑 Gerar Código';
  }
});

btnDisconnect.addEventListener('click', async () => {
  if (confirm('Desconectar WhatsApp?')) {
    await window.electronAPI.disconnect();
  }
});

// Recebe eventos do main process
window.electronAPI.onQRCode((qr) => {
  console.log('QR Code recebido');
  qrImage.src = qr;
  qrContainer.classList.add('active');
  pairingContainer.classList.remove('active');
  updateStatus('qr');
});

window.electronAPI.onPairingCode((code) => {
  console.log('Pairing code recebido:', code);
  
  // Formata código (1234-5678)
  const formatted = code.length === 8 
    ? `${code.substring(0, 4)}-${code.substring(4)}` 
    : code;
  
  pairingCode.textContent = formatted;
  pairingContainer.classList.add('active');
  qrContainer.classList.remove('active');
  
  btnConnect.disabled = false;
  btnConnect.textContent = '✅ Código Gerado';
  
  updateStatus('pairing');
});

window.electronAPI.onConnected((numero) => {
  console.log('WhatsApp conectado:', numero);
  
  numeroText.textContent = numero ? `📱 ${numero}` : '';
  connectedNumber.textContent = numero ? `📱 ${numero}` : 'Conectado!';
  
  pairingForm.classList.add('hidden');
  qrContainer.classList.remove('active');
  pairingContainer.classList.remove('active');
  connectedCard.classList.remove('hidden');
  
  btnConnect.disabled = false;
  btnConnect.textContent = '🔑 Gerar Código';
  phoneInput.value = '';
  
  updateStatus('connected');
});

window.electronAPI.onDisconnected(() => {
  console.log('WhatsApp desconectado');
  
  numeroText.textContent = '';
  connectedNumber.textContent = '';
  
  pairingForm.classList.remove('hidden');
  qrContainer.classList.remove('active');
  pairingContainer.classList.remove('active');
  connectedCard.classList.add('hidden');
  
  btnConnect.disabled = false;
  btnConnect.textContent = '🔑 Gerar Código';
  
  updateStatus('disconnected');
});

function updateStatus(status) {
  currentStatus = status;
  statusDot.className = `status-dot ${status}`;
  
  switch(status) {
    case 'connected':
      statusText.textContent = '✅ Conectado';
      break;
    case 'connecting':
      statusText.textContent = '🔄 Conectando...';
      break;
    case 'pairing':
      statusText.textContent = '🔑 Aguardando código';
      break;
    case 'qr':
      statusText.textContent = '📱 Escaneie QR Code';
      break;
    default:
      statusText.textContent = '❌ Desconectado';
  }
}

// Carrega status inicial
window.electronAPI.getStatus().then(status => {
  console.log('Status inicial:', status);
  if (status.status === 'connected') {
    window.electronAPI.onConnected(status.numero);
  }
});
