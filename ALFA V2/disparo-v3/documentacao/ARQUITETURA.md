# Arquitetura Técnica - Sistema de Disparo WhatsApp

---

## 🏗️ Visão Geral da Arquitetura

```
┌─────────────────────────────────────────────────────────────┐
│                     USUÁRIO (Browser)                        │
└──────────────────────┬──────────────────────────────────────┘
                       │ HTTPS
                       ↓
┌─────────────────────────────────────────────────────────────┐
│          FRONTEND (Render.com - Node.js/Express)             │
│  • Interface web (HTML/CSS/JS)                              │
│  • Upload de números/mídias                                 │
│  • Proxy para API local                                     │
│  • Cloudinary integration                                   │
└──────────────────────┬──────────────────────────────────────┘
                       │ HTTPS (via ngrok)
                       ↓
┌─────────────────────────────────────────────────────────────┐
│              NGROK TUNNEL (Public → Local)                   │
│  • URL: https://repackage-backstage...ngrok-free.dev        │
│  • Encaminha para localhost:8080                            │
└──────────────────────┬──────────────────────────────────────┘
                       │ HTTP (localhost)
                       ↓
┌─────────────────────────────────────────────────────────────┐
│           API LOCAL (Windows - Node.js/Express)              │
│  • whatsapp-web.js                                          │
│  • Conexão com WhatsApp Web                                 │
│  • Envio de mensagens                                       │
│  • Porta: 8080                                              │
└──────────────────────┬──────────────────────────────────────┘
                       │ WebSocket
                       ↓
┌─────────────────────────────────────────────────────────────┐
│                     WHATSAPP WEB                             │
└─────────────────────────────────────────────────────────────┘
```

---

## 🔧 Stack Tecnológico

### Frontend (Render.com)
- **Runtime:** Node.js v20+
- **Framework:** Express.js
- **Libs principais:**
  - `axios` - HTTP client para proxy
  - `multer` - Upload de arquivos
  - `cloudinary` - Armazenamento de mídias
  - `csv-parse` - Parse de CSV
  - `dotenv` - Variáveis de ambiente

### API Local (Windows)
- **Runtime:** Node.js v20+
- **Framework:** Express.js
- **Libs principais:**
  - `whatsapp-web.js` - Conexão com WhatsApp
  - `qrcode` - Geração de QR Code
  - `cors` - CORS para API

### Infraestrutura
- **Frontend host:** Render.com (Free tier)
- **Storage:** Cloudinary (imagens)
- **Túnel:** ngrok (Free tier)
- **Dados:** JSON files (temporário)

---

## 📡 API Endpoints

### Frontend (Render)

#### Status
- `GET /api/whatsapp/status` → Proxy para API local

#### Números
- `POST /api/numeros` → Upload de lista de números
- `GET /api/numeros` → Listar números carregados
- `DELETE /api/numeros` → Limpar lista

#### Mídias
- `POST /api/midias` → Upload de imagem (Cloudinary)
- `GET /api/midias` → Listar mídias
- `DELETE /api/midias/:id` → Deletar mídia

#### Teste
- `POST /api/teste/enviar` → Enviar mensagem teste

#### Campanha
- `POST /api/campanha/iniciar` → Iniciar disparo
- `POST /api/campanha/pausar` → Pausar disparo
- `POST /api/campanha/parar` → Parar disparo
- `GET /api/logs` → Logs do sistema

---

### API Local

#### Status
- `GET /api/status` → Status da conexão WhatsApp
  ```json
  {
    "status": "connected",
    "numero": "557599878260",
    "nome": "Matheus Maia",
    "qr": null
  }
  ```

#### Envio
- `POST /api/enviar` → Enviar mensagem
  ```json
  {
    "numero": "75999878260",
    "mensagem": "Olá, tudo bem?"
  }
  ```

#### Controle
- `POST /api/desconectar` → Desconectar WhatsApp
- `POST /api/reconectar` → Reconectar WhatsApp

---

## 🔐 Segurança

### Headers ngrok
```javascript
{
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
  'ngrok-skip-browser-warning': 'true'
}
```

### Validações
- Números: Remove caracteres não-numéricos, adiciona código do país
- Mídias: Validação de tipo (image/*) e tamanho (max 5MB)
- Arquivos: Sanitização de nomes de arquivo

---

## 📊 Fluxo de Dados

### Upload de Números
```
1. Usuário faz upload → Frontend valida formato
2. Parse do arquivo (CSV/TXT/JSON)
3. Salva em data/numeros.json
4. Retorna contagem para o usuário
```

### Envio de Mensagem
```
1. Frontend monta payload { numero, mensagem, midia }
2. POST /api/teste/enviar
3. server-render.js sanitiza número
4. Proxy via axios → ngrok → API local
5. API local adiciona código do país
6. whatsapp-web.js envia mensagem
7. Resposta retorna pela cadeia inversa
```

---

## 🗄️ Armazenamento

### Dados Temporários (JSON)
```
data/
├── numeros.json        # Lista de números
├── disparados.json     # Histórico de envios
├── config.json         # Configurações de campanha
└── media.json          # Referências de mídias
```

### Mídias (Cloudinary)
- **Cloud name:** x4bqwelm
- **Formato:** Otimizado automaticamente
- **URL:** https://res.cloudinary.com/x4bqwelm/...

### Sessão WhatsApp (Local)
```
sessao-whatsapp/
├── creds.json
├── app-state-sync-key-*.json
└── pre-key-*.json
```

---

## ⚙️ Configuração

### Variáveis de Ambiente (.env)
```env
# API Local
WHATSAPP_API_URL=https://repackage-backstage-snowcap.ngrok-free.dev

# Servidor
PORT=10000
NODE_ENV=production

# Cloudinary
CLOUDINARY_CLOUD_NAME=x4bqwelm
CLOUDINARY_API_KEY=596105792981766
CLOUDINARY_API_SECRET=hTkGSwtRmvSSUQyNs2sXikRs5D0s
```

---

## 🚀 Deploy

### Render.com
1. Push para GitHub (branch main)
2. Render detecta mudanças automaticamente
3. Build: `npm install`
4. Start: `node server-render.js`
5. Deploy em ~2-3 minutos

### Local
1. Executar `INICIAR.vbs` (inicia server.js + bandeja.py)
2. Executar `ngrok http 8080`
3. Verificar conexão no dashboard

---

## 🐛 Troubleshooting

### Erro "No LID for user"
- **Causa:** Número sem código do país ou formato incorreto
- **Solução:** Verificar que número está no formato 557599878260

### Erro 502 do ngrok
- **Causa:** Servidor local não está respondendo
- **Solução:** Reiniciar servidor local e verificar porta 8080

### node_modules corrompido
- **Solução:** Executar `CONSERTAR-DEPENDENCIAS.bat`

---

## 📝 Logs

### Frontend (Render)
- Salvos em `public/logs.md` (auto-gerado)
- Visualizar no dashboard do Render

### Local
- Console do terminal onde o servidor roda
- Logs do WhatsApp: `📤 Enviando para: ...`

---
