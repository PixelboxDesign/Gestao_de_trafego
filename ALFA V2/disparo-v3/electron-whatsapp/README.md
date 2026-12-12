# 🖥️ Electron WhatsApp - Cliente Desktop

## 📋 O que é?

Aplicação desktop (Electron) que se conecta ao servidor principal (`disparo-v3`) via HTTP REST.

**Arquitetura:**
```
Electron (UI Desktop) → HTTP REST → Servidor (porta 3000)
```

## ✨ Características

- ✅ **HTTP REST Puro** - Sem Socket.IO, sem complexidade
- ✅ **Sem conflitos de porta** - Não usa servidor local
- ✅ **Polling automático** - Status atualizado a cada 2 segundos
- ✅ **System Tray** - Fica na bandeja do sistema
- ✅ **Multiplataforma** - Windows, Mac, Linux

## 📦 Instalação

```bash
cd "ALFA V2/disparo-v3/electron-whatsapp"
npm install
```

## ⚙️ Configuração

Edite o arquivo `.env`:

```env
# Para teste local
SERVER_URL=http://localhost:3000

# Para produção
SERVER_URL=https://seu-site.onrender.com

# Chave de API (se necessário)
API_KEY=minha-chave-123
```

## 🚀 Como usar

### 1. Iniciar servidor principal

Em outro terminal:
```bash
cd "ALFA V2/disparo-v3"
npm start
```

O servidor deve estar rodando na porta 3000.

### 2. Iniciar Electron

```bash
cd "ALFA V2/disparo-v3/electron-whatsapp"
npm start
```

### 3. Usar o app

1. Janela abre automaticamente
2. Digite seu número ou aguarde QR Code aparecer
3. Escaneie com WhatsApp do celular
4. Pronto! WhatsApp conectado

## 📂 Estrutura de Arquivos

```
electron-whatsapp/
├── main.js                      # Processo principal Electron
├── preload.cjs                  # Bridge de segurança
├── renderer.js                  # Lógica do frontend
├── index.html                   # Interface gráfica
├── whatsapp-service-remote.js   # Cliente HTTP REST
├── .env                         # Configurações
├── package.json                 # Dependências
└── assets/                      # Ícones
    └── icon.png
```

## 🔧 Arquitetura Simplificada

**Antes (complexo, com conflitos):**
```
Electron → Socket.IO → Servidor
   ↓
Baileys local (porta 5000) → CONFLITO!
```

**Agora (simples, sem conflitos):**
```
Electron → HTTP REST (fetch) → Servidor (porta 3000)
                                    ↓
                                 Baileys
```

## 🛠️ Build para Distribuição

### Windows (.exe)
```bash
npm run build:win
```

O instalador ficará em `dist/WhatsApp Disparo Setup.exe`

### Todas as plataformas
```bash
npm run build
```

## 🐛 Troubleshooting

**Erro: "Servidor não disponível"**
- Verifique se o servidor está rodando: `http://localhost:3000`
- Confirme a URL no `.env`
- Teste o endpoint: abra `http://localhost:3000/api/status` no navegador

**Erro: "Cannot find module"**
- Delete `node_modules`
- Rode `npm install` novamente

**App não abre**
- Feche outros Electrons que possam estar rodando
- Verifique antivírus/firewall

## 📝 API Endpoints Usados

| Endpoint | Método | Descrição |
|----------|--------|-----------|
| `/api/status` | GET | Status do WhatsApp |
| `/api/whatsapp/solicitar-pairing-code` | POST | Gerar código de pareamento |
| `/api/whatsapp/desconectar` | POST | Desconectar WhatsApp |
| `/api/whatsapp/reiniciar` | POST | Reiniciar conexão |
| `/api/enviar` | POST | Enviar mensagem |

## ✅ Vantagens desta Arquitetura

1. **Sem conflitos** - Não usa porta local
2. **Simples** - Apenas HTTP, nada de WebSocket
3. **Funciona offline e online** - Localhost ou Render
4. **Leve** - Poucas dependências
5. **Fácil debug** - Requests HTTP visíveis no DevTools

## 🎯 Próximos Passos

1. Testar localmente
2. Fazer deploy do servidor no Render.com
3. Atualizar `.env` com URL do Render
4. Gerar `.exe` para distribuir
5. Usar em múltiplos computadores!

---

**Desenvolvido com ❤️ para simplificar automação de WhatsApp**
