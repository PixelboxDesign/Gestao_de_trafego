# 📱 WhatsApp Electron Bridge

App Electron que roda **localmente no seu Windows**, fica na **bandeja** e gerencia a conexão WhatsApp.

## 🚀 Instalação Rápida

### 1. Instalar dependências

```bash
cd electron-whatsapp
npm install
```

### 2. Configurar

Crie arquivo `.env`:

```env
SERVER_URL=https://seu-site.onrender.com
API_KEY=sua-chave-secreta-aqui
```

### 3. Rodar

```bash
npm start
```

## 🎯 Uso

1. **App inicia** e vai para a bandeja
2. **Duplo clique** no ícone abre a janela
3. **Digite seu número** WhatsApp (ex: `75999887766`)
4. **Clique "Gerar Código"**
5. **Código aparece** na tela (ex: `1234-5678`)
6. **Digite no WhatsApp** do celular:
   - Configurações → Aparelhos conectados
   - Conectar com número de telefone
   - Digite o código
7. **✅ Conectado!**

## 📦 Gerar Executável

Para criar um `.exe` instalável:

```bash
npm run build:win
```

O arquivo será gerado em `dist/WhatsApp Disparo Setup.exe`

## 🔧 Funcionalidades

- ✅ Fica na bandeja (system tray)
- ✅ Pairing code (8 dígitos)
- ✅ Conexão estável com WhatsApp
- ✅ API REST local (porta 5000)
- ✅ WebSocket com servidor Render
- ✅ Multi-computador (use em vários PCs)
- ✅ Notificações desktop
- ✅ Auto-reconexão

## 🌐 API Local

O app expõe uma API REST em `http://localhost:5000`:

### Enviar Mensagem

```bash
curl -X POST http://localhost:5000/send \
  -H "Content-Type: application/json" \
  -d '{
    "to": "75999887766",
    "message": "Olá!"
  }'
```

### Ver Status

```bash
curl http://localhost:5000/status
```

Resposta:
```json
{
  "status": "connected",
  "numero": "75999887766",
  "qr": null,
  "pairingCode": null
}
```

### Health Check

```bash
curl http://localhost:5000/health
```

## 🔄 WebSocket

O app conecta automaticamente ao servidor Render via WebSocket.

**Eventos enviados PARA o servidor:**
- `bridge-status` - Status atual do WhatsApp
- `pairing-response` - Resposta de pairing
- `message-response` - Resultado de envio

**Eventos recebidos DO servidor:**
- `request-pairing` - Solicita geração de pairing code
- `send-message` - Solicita envio de mensagem
- `disconnect-whatsapp` - Solicita desconexão

## 📂 Estrutura

```
electron-whatsapp/
├── main.js              # Electron main process (tray, windows)
├── whatsapp-service.js  # WhatsApp + WebSocket + API REST
├── preload.js           # Security bridge
├── renderer.js          # Frontend logic
├── index.html           # UI
├── package.json         # Dependencies
└── assets/              # Icons
```

## 🐛 Troubleshooting

### App não conecta ao servidor
- Verifique o `SERVER_URL` no `.env`
- Certifique-se que o servidor Render está rodando
- Verifique o firewall/antivírus

### Pairing code não funciona
- Número deve ter 11 dígitos (DDD + número)
- Código do país 55 é adicionado automaticamente
- Código expira após ~1 minuto, gere outro

### Sessão perdida
- Delete a pasta `auth_info_baileys`
- Reinicie o app
- Gere novo pairing code

## 📝 Logs

Logs aparecem no console:
- **Windows:** `Ctrl+Shift+I` na janela do Electron
- **Ou veja:** Menu bandeja → Abrir DevTools

## 🔐 Segurança

- API Key valida todas as requisições
- WebSocket usa WSS (criptografado)
- Sessão WhatsApp salva localmente
- Nenhuma porta precisa ser aberta

## 💡 Dicas

- Feche a janela para minimizar (não sai do app)
- Duplo clique no ícone da bandeja para abrir
- Menu bandeja → Sair para fechar completamente
- Pode rodar em múltiplos PCs ao mesmo tempo
- Cada PC precisa gerar seu próprio pairing code
