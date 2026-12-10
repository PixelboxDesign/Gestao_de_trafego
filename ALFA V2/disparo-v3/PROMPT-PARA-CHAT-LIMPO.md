# 📋 Prompt para Chat Limpo - Sistema de Disparo WhatsApp v3.0

## 🎯 Contexto do Projeto

Você está trabalhando em um **Sistema de Disparo em Massa para WhatsApp** (versão 3.0) construído com **Node.js + Express + WhatsApp Web.js**.

### Arquitetura do Sistema

**Backend:**
- Node.js + Express rodando em `server.js`
- WhatsApp Web.js para integração com WhatsApp Web
- Puppeteer para automação do browser (Chrome headless)
- Multer para upload de arquivos
- LocalAuth para persistência de sessão

**Frontend:**
- HTML + CSS + JavaScript puro
- Interface SPA (Single Page Application)
- 7 páginas/abas: Conexão, Dashboard, Números, Mídia, Teste, Configurar, Logs

**Deployment:**
- Hospedado no Render.com (plano FREE)
- Repositório: GitHub
- Auto-deploy habilitado

### Estrutura de Pastas

```
disparo-v3/
├── server.js                 # Servidor principal
├── package.json              # Dependências
├── render.yaml              # Config Render
├── install-chrome.js        # Instala Chrome no Render
├── public/
│   ├── index.html           # UI principal
│   ├── app.js               # JavaScript frontend
│   └── style.css            # Estilos
├── data/
│   ├── config.json          # Configurações de campanha
│   ├── numeros.json         # Lista de números
│   └── disparados.json      # Histórico de envios
├── media/                   # Imagens/vídeos para envio
├── uploads/                 # Uploads temporários
└── .wwebjs_auth/            # Sessão WhatsApp (LocalAuth)
```

## 🎨 Funcionalidades do Sistema

### 1. Aba Conexão (primeira aba)
- **QR Code WhatsApp**: Exibe QR para conectar celular
- **4 Estados visuais**:
  - 🔴 Desconectado (vermelho)
  - 🟡 QR disponível (amarelo)
  - 🔵 Conectando (azul)
  - 🟢 Conectado (verde)
- **Logs em tempo real** de conexão
- **Instruções passo-a-passo** para usuário
- **Botões**: Desconectar e Tentar Novamente

### 2. Aba Dashboard
- **Gráfico de pizza** (Chart.js) com estatísticas
- **Contador de mensagens**: Enviadas, Pendentes, Erros
- **Status da campanha**: Ativa/Pausada
- **Controles**: Iniciar, Pausar, Retomar, Parar disparo

### 3. Aba Números
- **Upload de arquivos**:
  - CSV (um número por linha)
  - JSON (array de strings: `["5511999...", ...]`)
- **Tabela paginada** (50 por página)
- **Validação**: Remove duplicados
- **Ações**: Limpar lista

### 4. Aba Mídia
- **Upload de múltiplos arquivos** (até 10)
- **Formatos suportados**:
  - Imagens: JPG, PNG, GIF, WEBP
  - Vídeos: MP4, MOV, AVI, WEBM, MKV
- **Limite**: 16MB por arquivo
- **Preview visual**: Grid com miniaturas
- **Ações**: Remover individual ou limpar tudo

### 5. Aba Teste
- **Envio individual** para testar antes do disparo
- **Seleção de número**: Digite ou escolha da lista (datalist)
- **Editor de mensagem**: Textarea
- **Seleção de mídia**: Grid com checkboxes
- **Dois modos**:
  - Envio Rápido (imediato)
  - Envio Programado (futuro - não implementado ainda)

### 6. Aba Configurar
- **Mensagem**: Textarea para texto do disparo
- **Configurações de envio**:
  - Quantidade total de mensagens
  - Intervalo entre envios (fixo ou aleatório)
  - Duração da campanha (horas)
  - Horário de início/fim
  - Pausar fim de semana
- **Opção**: Enviar imagens/vídeos junto

### 7. Aba Logs
- **Timeline de disparos** em tempo real
- **Formato**: Timestamp + Status + Mensagem
- **Cores**:
  - Verde: Sucesso
  - Vermelho: Erro
  - Azul: Info
  - Amarelo: Warning
- **Botão**: Limpar logs

## 🔧 Backend - Pontos Importantes

### Estado Global (`state`)
```javascript
state = {
  whatsapp: {
    client: null,              // Cliente WhatsApp Web.js
    status: 'disconnected',    // Status atual
    qr: null,                  // QR Code em data URL
    numero: null               // Número conectado
  },
  campanha: {
    ativa: false,
    pausada: false,
    iniciada_em: null,
    index_atual: 0,
    timeout_id: null
  },
  logs: []                     // Últimos 1000 logs
}
```

### Inicialização do WhatsApp (`iniciarWhatsApp()`)

**Detecta sistema operacional:**
- Windows: Procura Chrome em 3 locais
- Linux (Render): Usa chrome-headless-shell do Puppeteer

**Configuração Puppeteer:**
```javascript
{
  headless: true,
  executablePath: '...',
  timeout: 60000,
  protocolTimeout: 180000,     // 3 minutos
  args: [
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    // ... mais args
  ]
}
```

**Eventos WhatsApp Web.js:**
- `qr` → Gera QR Code
- `loading_screen` → Mostra progresso
- `authenticated` → Autenticação OK
- `ready` → WhatsApp conectado
- `disconnected` → Desconectou
- `auth_failure` → Erro de autenticação

### Rotas da API

**Status e Conexão:**
- `GET /api/whatsapp/status` → `{status, numero}`
- `GET /api/whatsapp/qr` → `{disponivel, qr, status}`
- `POST /api/whatsapp/desconectar`
- `POST /api/whatsapp/reconectar` → Reinicia conexão

**Dados:**
- `GET /api/status` → Status geral (estatísticas + config)
- `GET /api/logs?limit=100` → Últimos logs

**Upload:**
- `POST /api/numeros/upload` → CSV ou JSON
- `POST /api/media/upload` → Imagens/vídeos

**Teste:**
- `POST /api/teste/enviar` → Envia mensagem teste

**Campanha:**
- `POST /api/campanha/iniciar`
- `POST /api/campanha/pausar`
- `POST /api/campanha/retomar`
- `POST /api/campanha/parar`

**Config:**
- `GET /api/config` → Configurações atuais
- `POST /api/config` → Salva configurações

**Debug:**
- `GET /api/debug/whatsapp` → Diagnóstico completo
- `GET /health` → Health check

## 🎨 Frontend - Pontos Importantes

### Navegação
- Sistema de tabs com `navegarPara(page)`
- Atualiza classes CSS `.active`
- Carrega dados específicos de cada página

### Conexão - Funções Principais
```javascript
verificarStatusWhatsApp()     // Chama /api/whatsapp/status
verificarQRCode()             // Chama /api/whatsapp/qr
atualizarUIStatus(status)     // Atualiza cards visuais
reconectarWhatsApp()          // Reinicia conexão
addConnectionLog(tipo, msg)   // Adiciona log visual
```

### Dashboard
- `carregarStatus()` → Atualiza estatísticas a cada 2s
- `atualizarChart()` → Atualiza gráfico Chart.js
- `iniciarCampanha()`, `pausarCampanha()`, etc.

### Números
- `uploadNumeros(files)` → Upload CSV/JSON
- `carregarNumeros()` → Carrega e pagina
- `renderizarNumeros()` → Renderiza tabela
- Detecta formato automaticamente (CSV vs JSON)

### Mídia
- `uploadMedia(files)` → Upload múltiplo
- `carregarMedia()` → Lista arquivos
- Preview com `<img>` ou `<video>`

### Teste
- `carregarNumerosParaTeste()` → Popula datalist
- `carregarMidiaParaTeste()` → Grid com checkboxes
- `enviarTeste()` → POST /api/teste/enviar

## 📦 Dependências (package.json)

```json
{
  "dependencies": {
    "express": "^4.18.2",
    "whatsapp-web.js": "^1.23.0",
    "qrcode": "^1.5.3",
    "puppeteer": "^22.6.2",
    "multer": "^1.4.5-lts.1",
    "csv-parse": "^5.5.5",
    "node-cron": "^3.0.3"
  }
}
```

## 🚀 Deploy no Render

**Build Command:**
```bash
npm install && node install-chrome.js
```

**Start Command:**
```bash
npm start
```

**Variáveis de Ambiente:**
- `PORT` → Porta do servidor (Render define automaticamente)
- `NODE_ENV` → production
- `RENDER_EXTERNAL_URL` → URL do serviço (para keep-alive)

## 🔍 Logs Detalhados

O sistema possui logs **ULTRA DETALHADOS** tanto no backend quanto no frontend para diagnóstico:

**Backend (console do Render):**
- Prefixos: `[WHATSAPP]`, `[API]`, `[INFO]`, `[ERROR]`
- Bordas visuais com `═══` e `╔╗╚╝`
- Mostra CADA passo da inicialização
- Stack traces completos em erros

**Frontend (console F12):**
- Prefixos: `[CONEXAO]`, `[RECONECTAR]`
- JSON completo de respostas da API
- Duração de requisições
- Estados intermediários

## 📋 Tarefa

Vou te enviar **logs do servidor Render** onde o sistema está rodando.

**Sua missão:**
1. **Leia o workspace** completo (`#Folder f:\Ferramenta disparo\ALFA V2\disparo-v3`) para entender o código
2. **Analise os logs** que vou enviar
3. **Identifique problemas** (se houver)
4. **Proponha soluções** com código completo
5. **Implemente as correções** nos arquivos necessários
6. **Faça commit e push** para o GitHub

**Importante:**
- Mantenha a arquitetura atual
- Preserve todos os logs detalhados
- Não remova funcionalidades existentes
- Teste mentalmente se a solução é viável no ambiente Render (512MB RAM, Linux)

---

## 📊 Logs do Servidor

[Cole os logs aqui]
