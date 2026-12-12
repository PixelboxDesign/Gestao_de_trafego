# SISTEMA DE DISPARO WHATSAPP — CHECKPOINTS PERMANENTES

> **Este arquivo é o registro oficial de todos os marcos de estabilidade do sistema.**

---

## ⚠️ REGRA PERMANENTE DE DOCUMENTAÇÃO

**ARQUIVOS DE DOCUMENTAÇÃO OFICIAIS (OS ÚNICOS PERMITIDOS):**
1. `documentacao/CHECKPOINTS.md` (este arquivo)
2. `documentacao/README.md`
3. `documentacao/ARQUITETURA.md`

**REGRAS ABSOLUTAS:**
- ❌ **NUNCA crie novos arquivos de documentação** sem autorização explícita do usuário
- ✅ **SEMPRE edite/adicione/corrija DENTRO desses 3 arquivos existentes**
- ✅ Adicione seções, atualize conteúdo, mas NÃO crie novos arquivos .md
- ✅ Se precisar documentar algo novo, escolha o arquivo mais apropriado dos 3 acima

---

> **Regras de Checkpoints:**
> - ❌ **NUNCA remova um checkpoint** — eles são o histórico de versões estáveis
> - ✅ Cada checkpoint possui commit de referência para rollback seguro
> - ✅ Novos checkpoints são adicionados no topo (mais recente primeiro)
> - ✅ Consulte `ARQUITETURA.md` para detalhes técnicos de cada feature
> - ✅ Consulte `README.md` para visão geral do sistema

---

## ÍNDICE DE CHECKPOINTS

| Versão | Data | Título | Commit original | Commit atual | Amends |
|---|---|---|---|---|---|
| [v1-sistema-funcional](#checkpoint-v1-sistema-funcional) | 12/12/2026 | 🎉 Sistema Funcional - Frontend Render + API Local + WhatsApp | `pendente` | `pendente` | — |

> ⚠️ **Regra de restauração:** Sempre use o **Commit atual** para rollback. Quando há amends, o commit original deixa de existir no Git e é substituído pelo mais recente.

---

## 🎉 CHECKPOINT v1-sistema-funcional

**Título:** Sistema Funcional - Frontend Render + API Local + WhatsApp  
**Data:** 12/12/2026 | **Commit:** `pendente` | **Status:** ✅ ESTÁVEL | **Prioridade:** 🟢 FUNCIONAL

### 🎯 RESUMO EXECUTIVO

Sistema de disparo de mensagens WhatsApp em massa totalmente funcional com arquitetura split:
- **Frontend:** Hospedado no Render.com (Node.js + Express)
- **API Local:** Rodando no Windows com whatsapp-web.js (porta 8080)
- **Túnel:** ngrok para expor API local publicamente
- **Funcionalidades:** Upload de números, gerenciamento de mídia (Cloudinary), envio de mensagens teste

---

### 🏗️ ARQUITETURA

#### Componentes

**1. Frontend (Render.com)**
- **URL:** https://disparo-whatsapp-luna.onrender.com
- **Stack:** Node.js, Express, axios, multer, Cloudinary
- **Arquivo principal:** `server-render.js`
- **Funcionalidades:**
  - Upload de números (CSV/TXT/JSON)
  - Upload de mídias (Cloudinary)
  - Configuração de campanhas
  - Envio de mensagens teste
  - Dashboard com estatísticas

**2. API Local (Windows)**
- **Pasta:** `F:\Ferramenta disparo\whatsapp-local\`
- **Stack:** Node.js, whatsapp-web.js, Express
- **Arquivo principal:** `server.js`
- **Porta:** 8080
- **Funcionalidades:**
  - Conexão com WhatsApp Web
  - Envio de mensagens
  - QR Code para autenticação
  - API REST para controle

**3. Túnel ngrok**
- **URL:** https://repackage-backstage-snowcap.ngrok-free.dev
- **Função:** Expõe localhost:8080 publicamente
- **Autenticação:** Auth token configurado

**4. Armazenamento**
- **Dados temporários:** JSON files (`./data/*.json`)
- **Mídias:** Cloudinary (`cloud_name=x4bqwelm`)
- **Sessão WhatsApp:** `sessao-whatsapp/` (persistente)

---

### 🔧 FLUXOS PRINCIPAIS

#### Envio de Mensagem Teste

```
1. Usuário acessa https://disparo-whatsapp-luna.onrender.com/teste
2. Preenche número (ex: 7599878260), mensagem, seleciona mídia (opcional)
3. Clica "ENVIAR TESTE AGORA"
   ↓
4. Frontend (server-render.js):
   - Sanitiza número (remove caracteres não-numéricos)
   - Monta payload: { numero, mensagem, midia }
   - POST /api/teste/enviar
   ↓
5. server-render.js faz proxy:
   - POST https://repackage-backstage-snowcap.ngrok-free.dev/api/enviar
   - Headers: User-Agent, ngrok-skip-browser-warning
   ↓
6. ngrok encaminha para localhost:8080
   ↓
7. API Local (server.js):
   - Adiciona código do país se ausente (55)
   - Formato final: 557599878260@c.us
   - await client.sendMessage(chatId, mensagem)
   ↓
8. WhatsApp envia mensagem
   ↓
9. Resposta retorna: { ok: true }
   ↓
10. Frontend mostra toast de sucesso
```

---

### 🐛 PROBLEMAS RESOLVIDOS

#### 1. Erro "No LID for user"

**Causa:** Número sem código do país ou formato incorreto  
**Solução:** Adicionar código 55 automaticamente no server.js:
```javascript
let numeroLimpo = numero.replace(/\D/g, '');
if (!numeroLimpo.startsWith('55')) {
  numeroLimpo = '55' + numeroLimpo;
}
```

#### 2. node_modules corrompido

**Causa:** Múltiplos processos Node.js rodando simultaneamente  
**Solução:** 
- Matar todos os processos Node
- Deletar node_modules
- npm install --no-audit

#### 3. ngrok desconectando

**Causa:** Múltiplas instâncias tentando usar mesma URL  
**Solução:** 
- Matar todos os processos ngrok
- Iniciar apenas um: `ngrok http 8080`

#### 4. Servidor crashando por erro de variável

**Causa:** Variável `numeroLimpo` declarada dentro do try, inacessível no catch  
**Solução:** Declarar `let numeroLimpo;` fora do try/catch

---

### 📁 ESTRUTURA DE ARQUIVOS

```
ALFA V2/disparo-v3/
├── server-render.js          # Servidor principal Render
├── database.js               # Funções DB (não usado)
├── package.json
├── .env                      # Variáveis de ambiente
├── public/
│   ├── index.html           # Interface principal
│   ├── app.js               # Lógica frontend
│   ├── style.css
│   └── logs.md              # Logs do Render (gerado)
├── data/                    # Dados temporários JSON
│   ├── numeros.json
│   ├── disparados.json
│   ├── config.json
│   └── media.json
└── documentacao/            # Esta documentação
    ├── CHECKPOINTS.md
    ├── README.md
    └── ARQUITETURA.md

whatsapp-local/
├── server.js                # API local WhatsApp
├── bandeja.py              # App bandeja do sistema
├── INICIAR.vbs             # Launcher oculto
├── package.json
├── CONSERTAR-DEPENDENCIAS.bat
└── sessao-whatsapp/        # Sessão WhatsApp persistente
    └── creds.json

.git/                       # Repositório Git
```

---

### ⚙️ VARIÁVEIS DE AMBIENTE

**`.env` (Render):**
```env
WHATSAPP_API_URL=https://repackage-backstage-snowcap.ngrok-free.dev
PORT=10000
CLOUDINARY_CLOUD_NAME=x4bqwelm
CLOUDINARY_API_KEY=596105792981766
CLOUDINARY_API_SECRET=hTkGSwtRmvSSUQyNs2sXikRs5D0s
NODE_ENV=production
```

---

### 🚀 DEPLOY

#### Render.com
- **Repositório:** https://github.com/PixelboxDesign/Gestao_de_trafego
- **Branch:** main
- **Build Command:** `npm install`
- **Start Command:** `npm start` → `node server-render.js`
- **Auto-deploy:** Ativado (push para main)

#### Local
1. Iniciar app local: `F:\Ferramenta disparo\whatsapp-local\INICIAR.vbs`
2. Iniciar ngrok: `C:\ngrok\ngrok http 8080`
3. Verificar conexão: Ícone verde na bandeja do sistema

---

### ✅ CHECKLIST DE VALIDAÇÃO

```
# Frontend
- [ ] Site acessível: https://disparo-whatsapp-luna.onrender.com
- [ ] Aba Números: Upload CSV/TXT/JSON funciona
- [ ] Aba Mídia: Upload de imagens no Cloudinary
- [ ] Aba Teste: Envio de mensagem teste funciona
- [ ] Dashboard: Estatísticas aparecem

# Backend Local
- [ ] WhatsApp conectado (ícone verde na bandeja)
- [ ] ngrok rodando (URL válida)
- [ ] GET http://localhost:8080/api/status → 200 OK
- [ ] POST http://localhost:8080/api/enviar → 200 OK

# Integração
- [ ] Frontend → ngrok → API local funciona
- [ ] Mensagem teste chega no WhatsApp
- [ ] Logs do Render não mostram erros 500/502
```

---

### 📝 ARQUIVOS PRINCIPAIS MODIFICADOS

```
server-render.js              # Headers ngrok + logs detalhados
F:\Ferramenta disparo\whatsapp-local\server.js  # Código do país automático
```

---

### 🔄 COMANDOS DE ROLLBACK

Para voltar a este checkpoint:
```bash
git checkout <commit-hash>
cd "ALFA V2/disparo-v3"
npm install
# Configurar .env com as variáveis acima
npm start
```

---
