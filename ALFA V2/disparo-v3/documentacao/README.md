# 📱 Sistema de Disparo WhatsApp - ALFA V2

> **Ferramenta de disparo em massa de mensagens via WhatsApp Web usando Baileys**

---

## 📋 ÍNDICE

1. [Visão Geral](#-visão-geral)
2. [Stack Tecnológica](#-stack-tecnológica)
3. [Arquitetura](#-arquitetura)
4. [Funcionalidades](#-funcionalidades)
5. [Instalação Local](#-instalação-local)
6. [Deploy no Render](#-deploy-no-render)
7. [Uso](#-uso)
8. [Troubleshooting](#-troubleshooting)
9. [Histórico de Versões](#-histórico-de-versões)

---

## 🎯 VISÃO GERAL

Sistema web para disparo em massa de mensagens pelo WhatsApp, desenvolvido para substituir a versão anterior que usava Puppeteer + whatsapp-web.js. Esta versão utiliza **@whiskeysockets/baileys**, uma biblioteca mais leve e confiável que não depende de Chrome/Puppeteer.

### Características Principais

- ✅ **Interface Web** moderna e responsiva
- ✅ **Conexão via QR Code** (sem necessidade de Chrome)
- ✅ **Sessão persistente** (reconecta automaticamente)
- ✅ **Upload de CSV** com lista de números
- ✅ **Upload de mídia** (imagens, vídeos, documentos)
- ✅ **Campanha de disparo** com pausar/retomar
- ✅ **Logs em tempo real** de envios
- ✅ **Status de conexão** visual na interface

---

## 🛠 STACK TECNOLÓGICA

### Backend
- **Node.js 20.x** (LTS)
- **Express.js** - Servidor web + API REST
- **@whiskeysockets/baileys** - Conexão WhatsApp (sem Puppeteer)
- **Pino** - Logger estruturado

### Frontend
- **HTML5 + CSS3** puro (sem frameworks)
- **JavaScript** vanilla (ES6+)
- **Chart.js** - Gráficos de estatísticas

### Storage
- **Arquivos JSON** para configuração e dados
- **Sistema de arquivos** para mídia e sessão WhatsApp

### Deploy
- **Render.com** - Hosting gratuito
- **GitHub** - Repositório e CI/CD automático

---

## 🏗 ARQUITETURA

```
disparo-v3/
├── server-simples.js          # Servidor principal (Express + Baileys)
├── public/                    # Frontend estático
│   ├── index.html            # Interface web única (SPA)
│   ├── app.js                # Lógica frontend
│   └── style.css             # Estilos
├── data/                      # Dados persistentes
│   ├── config.json           # Configurações de disparo
│   ├── numeros.json          # Lista de números
│   └── disparados.json       # Histórico de envios
├── uploads/                   # Mídia temporária (upload)
├── media/                     # Mídia processada
├── sessao-whatsapp/           # Sessão persistente Baileys
│   └── creds.json            # Credenciais da sessão
├── documentacao/              # Documentação do projeto
│   ├── README.md             # Este arquivo
│   └── CHECKPOINTS.md        # Histórico de versões
└── package.json              # Dependências

API Endpoints:
GET  /api/status               # Status geral do sistema
GET  /api/whatsapp/status      # Status da conexão WhatsApp
GET  /api/whatsapp/qr          # QR Code para conectar
POST /api/whatsapp/desconectar # Desconectar WhatsApp
POST /api/whatsapp/reconectar  # Reconectar WhatsApp
GET  /api/numeros              # Lista de números
POST /api/numeros/upload       # Upload de CSV
POST /api/disparo/iniciar      # Iniciar campanha
POST /api/disparo/pausar       # Pausar/retomar campanha
POST /api/disparo/parar        # Parar campanha
GET  /api/logs                 # Logs do sistema
```

---

## ✨ FUNCIONALIDADES

### 1. Conexão WhatsApp
- **QR Code na interface** - Aparece automaticamente quando desconectado
- **Sessão persistente** - Reconecta automaticamente após restart
- **Status em tempo real** - Indicador visual (desconectado/QR/conectando/conectado)
- **Número conectado** - Exibe qual número está ativo

### 2. Gestão de Números
- **Upload de CSV** - Importa lista com formatação automática
- **Visualização em tabela** - Com paginação e busca
- **Status de envio** - Indica quais já foram enviados
- **Limpar lista** - Remove todos os números

### 3. Mídia
- **Upload de arquivos** - Imagens (JPG, PNG, GIF, WebP), Vídeos (MP4), Documentos (PDF)
- **Preview** - Visualização antes do envio
- **Validação** - Tamanho máximo e tipos permitidos
- **Remoção** - Excluir mídia carregada

### 4. Configuração
- **Mensagem personalizada** - Editor de texto simples
- **Intervalo entre envios** - Delay configurável (segundos)
- **Salvar configurações** - Persiste no servidor

### 5. Campanha de Disparo
- **Iniciar** - Começa envio sequencial
- **Pausar/Retomar** - Interrompe e continua de onde parou
- **Parar** - Encerra campanha
- **Pular número** - Pula número atual se travar
- **Estatísticas** - Total, enviados, pendentes, erros
- **Gráfico** - Visualização em doughnut chart

### 6. Logs
- **Tempo real** - Atualiza automaticamente
- **Filtros** - Por tipo (info, sucesso, erro)
- **Paginação** - Últimos 100 registros
- **Limpar** - Remove histórico

---

## 💻 INSTALAÇÃO LOCAL

### Pré-requisitos
- Node.js 20.x ou superior
- Git

### Passos

1. **Clone o repositório**
```bash
git clone <url-do-repositorio>
cd "ALFA V2/disparo-v3"
```

2. **Instale as dependências**
```bash
npm install
```

3. **Execute o servidor**
```bash
npm start
# OU
node server-simples.js
```

4. **Acesse a interface**
```
http://localhost:3000
```

5. **Conecte seu WhatsApp**
- Abra a aba "Conexão"
- Escaneie o QR Code com seu celular
- Aguarde o status mudar para "Conectado"

---

## 🚀 DEPLOY NO RENDER

### Configuração

**render.yaml:**
```yaml
services:
  - type: web
    name: disparo-whatsapp
    env: node
    plan: free
    buildCommand: npm install
    startCommand: node server-simples.js
    envVars:
      - key: NODE_VERSION
        value: 20.18.0
```

### Deploy Automático

1. **Conecte o repositório ao Render**
2. **Crie novo Web Service**
3. **Configure:**
   - Build Command: `npm install`
   - Start Command: `node server-simples.js`
   - Environment: Node 20.x
4. **Deploy automático** a cada push na branch `main`

### Limitações do Render Free Tier

⚠️ **Plano gratuito hiberna após 15 minutos de inatividade**

**Soluções:**
- ✅ `keepalive.js` incluído (auto-ping a cada 10 min)
- ✅ Sessão WhatsApp persiste em disco
- ✅ Reconexão automática ao acordar

**Problemas conhecidos:**
- ❌ Primeira requisição após hibernação demora ~30s
- ❌ QR Code pode expirar se servidor hibernar durante leitura
- ✅ Solução: Recarregar página e escanear novo QR

---

## 📖 USO

### Fluxo Completo de Disparo

1. **Conectar WhatsApp**
   - Ir na aba "Conexão"
   - Escanear QR Code
   - Aguardar conexão

2. **Importar Números**
   - Ir na aba "Números"
   - Upload de CSV com coluna de telefones
   - Formato aceito: `5511999999999` (DDI + DDD + número)

3. **Adicionar Mídia (Opcional)**
   - Ir na aba "Mídia"
   - Upload de imagem/vídeo/documento
   - Preview aparece automaticamente

4. **Configurar Mensagem**
   - Ir na aba "Configurar"
   - Escrever mensagem (suporta quebra de linha)
   - Definir intervalo entre envios (recomendado: 10-15s)
   - Salvar

5. **Iniciar Campanha**
   - Ir na aba "Dashboard"
   - Clicar em "▶️ INICIAR DISPARO"
   - Acompanhar estatísticas e gráfico
   - Logs aparecem na aba "Logs"

6. **Gerenciar Campanha**
   - **Pausar**: Interrompe envio (pode retomar depois)
   - **Parar**: Encerra campanha (não pode retomar)
   - **Pular**: Pula número atual se travar

---

## 🐛 TROUBLESHOOTING

### Problema: QR Code não aparece na aba Conexão

**Sintomas:**
- Aba fica em "Verificando conexão..."
- QR Code só aparece no modal (pop-up)
- Status no header mostra "Conectado" mas aba não atualiza

**Causa:**
- JavaScript não inicializa verificação ao carregar página

**Solução:**
- ✅ Já corrigido no commit `3a67c55`
- Recarregar página (Ctrl + F5)

**Verificação:**
```javascript
// Console do navegador (F12) deve mostrar:
[INIT] 🚀 Inicializando aplicação...
[INIT] 📍 Página ativa no carregamento: conexao
[CONEXAO] Verificando status WhatsApp...
```

---

### Problema: WhatsApp desconecta sozinho

**Sintomas:**
- Status muda para "Desconectado" aleatoriamente
- Precisa escanear QR Code novamente

**Causas:**
1. Servidor hibernou (Render Free Tier)
2. WhatsApp no celular fechou/reiniciou
3. Internet instável
4. Sessão expirou (raro)

**Soluções:**
- ✅ Recarregar página e reconectar
- ✅ Manter WhatsApp aberto no celular
- ✅ `keepalive.js` previne hibernação (parcial)
- ✅ Sessão persiste em `sessao-whatsapp/`

---

### Problema: Envio falha com erro

**Sintomas:**
- Campanha para no meio
- Logs mostram erro vermelho
- Contador de erros aumenta

**Causas Comuns:**
1. **Número inválido** - Formato errado ou inexistente
2. **Bloqueio do WhatsApp** - Muitos envios rápidos
3. **Mídia muito grande** - Arquivo > 16MB
4. **Conexão perdida** - Internet caiu

**Soluções:**
- ✅ Clicar em "PULAR" para próximo número
- ✅ Aumentar intervalo entre envios (20s+)
- ✅ Verificar formato dos números (DDI + DDD)
- ✅ Reduzir tamanho da mídia
- ✅ Parar e retomar campanha

---

### Problema: Página não carrega após deploy

**Sintomas:**
- 404 Not Found
- Página em branco
- CSS não carrega

**Causas:**
- Build falhou no Render
- Arquivos não foram enviados ao Git

**Soluções:**
```bash
# 1. Verificar logs do Render
# No painel: Logs → Ver últimos logs

# 2. Verificar build local
npm install
node server-simples.js

# 3. Verificar arquivos commitados
git status
git add .
git commit -m "Fix: Adiciona arquivos faltando"
git push
```

---

## 📚 HISTÓRICO DE VERSÕES

Consulte **[CHECKPOINTS.md](./CHECKPOINTS.md)** para histórico completo de versões, commits e rollback.

### Versões Principais

- **v3 (Atual)** - Baileys sem Puppeteer, interface completa funcionando
- **v2** - whatsapp-web.js com Puppeteer (descontinuado por problemas de compatibilidade)
- **v1** - Protótipo inicial

---

## 📞 SUPORTE

### Logs do Backend

**Local:**
```bash
# Logs aparecem no console
node server-simples.js
```

**Render:**
```
Painel Render → Logs → View Logs
```

### Console do Frontend

Abrir DevTools (F12) → aba Console

Logs úteis:
```javascript
[INIT] ...      // Inicialização
[CONEXAO] ...   // Status WhatsApp
[NAV] ...       // Navegação entre abas
[DISPARO] ...   // Campanha de envio
```

---

## 🔐 SEGURANÇA

### Dados Sensíveis

⚠️ **Arquivos que NÃO devem ir para o Git:**
- `sessao-whatsapp/` - Contém credenciais da sessão
- `data/numeros.json` - Lista de telefones dos clientes
- `data/disparados.json` - Histórico de envios

✅ **Já incluídos no `.gitignore`**

### Boas Práticas

- 🔒 Nunca compartilhe QR Code
- 🔒 Não faça deploy com sessão ativa (delete `sessao-whatsapp/` antes)
- 🔒 Use intervalos longos entre envios (evita ban do WhatsApp)
- 🔒 Teste com números próprios primeiro

---

## 📄 LICENÇA

Uso interno. Todos os direitos reservados.

---

**Última atualização:** Dezembro 2026  
**Versão do documento:** 1.0  
**Mantido por:** Matheus Maia
