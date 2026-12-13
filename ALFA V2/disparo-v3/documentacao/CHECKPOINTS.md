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
| [v2-correcao-fuso-horario](#checkpoint-v2-correcao-fuso-horario) | 12/12/2026 | 🕐 Correção Crítica: Fuso Horário UTC → Brasil | `942f211` | `942f211` | — |
| [v1-sistema-funcional](#checkpoint-v1-sistema-funcional) | 12/12/2026 | 🎉 Sistema Funcional - Frontend Render + API Local + WhatsApp | `54dedb2` | `54dedb2` | — |

> ⚠️ **Regra de restauração:** Sempre use o **Commit atual** para rollback. Quando há amends, o commit original deixa de existir no Git e é substituído pelo mais recente.

---

## 🕐 CHECKPOINT v2-correcao-fuso-horario

**Título:** Correção Crítica: Fuso Horário UTC → Brasil  
**Data:** 12/12/2026 | **Commit:** `942f211` | **Status:** ✅ ESTÁVEL | **Prioridade:** 🔴 CRÍTICO

### 🎯 RESUMO EXECUTIVO

Sistema estava travado mostrando "Fora do horário configurado" mesmo dentro da janela de operação (19:00-22:00). **Causa raiz identificada e corrigida:** Servidor Render usa horário UTC, mas código comparava como se fosse horário local do Brasil (UTC-3).

**Impacto antes da correção:**
- ❌ Campanha não iniciava dentro do horário configurado
- ❌ Logs mostravam horário UTC (23:24) mas interface mostrava config Brasil (19:00-22:00)
- ❌ Usuário configurava pela interface mas sistema ignorava

**Resultado após correção:**
- ✅ Sistema converte automaticamente UTC → horário do Brasil
- ✅ Campanha inicia corretamente dentro da janela de horário
- ✅ Logs detalhados mostram ambos os fusos para debug
- ✅ Configurações persistem no Cloudinary entre deploys

---

### 🐛 PROBLEMA DETALHADO

#### Sintoma
```
Interface: "Fora do horário configurado (19:05-24:05) - aguardando..."
Horário real (Brasil): 20:23
Config salva: 19:00 - 22:00
Sistema: NÃO DISPARA
```

#### Causa Raiz

**Código anterior (ERRADO):**
```javascript
// server-render.js - função executarProximoDisparo()
const agora = new Date();
const hora = agora.getHours();  // ❌ Retorna UTC no Render!
const minuto = agora.getMinutes();

// Comparação:
// Hora UTC: 23:24
// Config: 19:00 - 22:00
// Resultado: 23:24 > 22:00 → "Fora do horário" ❌
```

**Logs do erro:**
```
2026-12-12T23:24:52Z [HORÁRIO DEBUG] {
  agora: '23:24',           // ← UTC, não Brasil!
  horaAtual: 1404,          // ← 23*60 + 24
  config_inicio: '19:00',
  config_fim: '22:00',
  horaInicio: 1140,
  horaFim: 1320,
  dentroDaJanela: false     // ← ERRADO! Era 20:24 no Brasil
}
[INFO] Fora do horário configurado (19:00-22:00) - aguardando...
```

#### Por que aconteceu?

Servidores Render.com rodam em **UTC** (fuso 0). Quando o código faz:
```javascript
new Date().getHours()
```

Retorna a hora **UTC**, não a hora local do Brasil. No momento do bug:
- **UTC:** 23:24 (Render)
- **Brasil:** 20:24 (UTC-3)

O sistema comparava **23:24 > 22:00** → Fora do horário ❌

---

### ✅ SOLUÇÃO IMPLEMENTADA

#### 1. Conversão de Fuso Horário

**Código corrigido:**
```javascript
// server-render.js - função executarProximoDisparo()

// Verifica horário - CORRIGIDO PARA FUSO HORÁRIO DO BRASIL
const agora = new Date();

// Converte UTC para horário do Brasil (UTC-3)
const agoraBrasil = new Date(agora.toLocaleString('en-US', { 
  timeZone: 'America/Sao_Paulo' 
}));
const hora = agoraBrasil.getHours();      // ✅ Retorna hora do Brasil!
const minuto = agoraBrasil.getMinutes();
const horaAtual = hora * 60 + minuto;

// Comparação:
// Hora Brasil: 20:24
// Config: 19:00 - 22:00
// Resultado: 19:00 <= 20:24 < 22:00 → "Dentro do horário" ✅
```

#### 2. Logs Detalhados

```javascript
console.log('[HORÁRIO DEBUG]', {
  agoraUTC: agora.toISOString(),           // 2026-12-12T23:24:52.000Z
  agoraBrasil: agoraBrasil.toISOString(),  // 2026-12-12T20:24:52.000Z
  horaLocal: `${hora}:${String(minuto).padStart(2, '0')}`,  // 20:24
  horaAtual,                                // 1224 (20*60 + 24)
  config_inicio: config.horario_inicio,     // 19:00
  config_fim: config.horario_fim,           // 22:00
  horaInicio,                               // 1140 (19*60)
  horaFim,                                  // 1320 (22*60)
  dentroDaJanela: horaAtual >= horaInicio && horaAtual < horaFim  // true ✅
});
```

#### 3. Validação de Configuração

**Ao salvar (POST /api/disparo/config):**
```javascript
// Valida formato HH:MM
if (!config.horario_inicio || typeof config.horario_inicio !== 'string' || 
    !/^\d{2}:\d{2}$/.test(config.horario_inicio)) {
  return res.status(400).json({ 
    ok: false, 
    erro: 'horario_inicio inválido (formato esperado: HH:MM)' 
  });
}
```

**Na inicialização:**
```javascript
// Garante que horários são strings válidas
if (!configInicial.horario_inicio || typeof configInicial.horario_inicio !== 'string') {
  configInicial.horario_inicio = '09:00';
}
if (!configInicial.horario_fim || typeof configInicial.horario_fim !== 'string') {
  configInicial.horario_fim = '18:00';
}

console.log('🔍 Validação de Config:', {
  horario_inicio: configInicial.horario_inicio,
  horario_fim: configInicial.horario_fim,
  intervalo_min: configInicial.intervalo_min,
  intervalo_max: configInicial.intervalo_max
});
```

#### 4. Tratamento de Erros Cloudinary

```javascript
async function lerConfigCloudinary() {
  try {
    const result = await cloudinary.api.resource(CONFIG_CLOUDINARY_ID, {
      resource_type: 'raw'
    });
    const response = await axios.get(result.secure_url);
    console.log('✅ Config lido do Cloudinary');
    console.log('📄 Config carregado:', JSON.stringify(response.data));
    return response.data;
  } catch (err) {
    if (err.error && err.error.http_code === 404) {
      console.log('ℹ️  Config não existe no Cloudinary ainda');
      return null;
    }
    // Melhor tratamento de erros
    if (err.response) {
      console.error('❌ Erro HTTP:', err.response.status, err.response.statusText);
    } else if (err.error) {
      console.error('❌ Erro da API Cloudinary:', JSON.stringify(err.error));
    } else {
      console.error('❌ Erro:', err.message || 'Erro desconhecido');
    }
    return null;
  }
}
```

#### 5. Correção de Fim de Semana

```javascript
// Verifica fim de semana - CORRIGIDO PARA FUSO HORÁRIO DO BRASIL
const diaSemana = agoraBrasil.getDay();  // ← Usa hora do Brasil, não UTC
if (config.pausar_fim_semana && (diaSemana === 0 || diaSemana === 6)) {
  log('info', 'Fim de semana - campanha pausada');
  state.campanha.timeout_id = setTimeout(executarProximoDisparo, 3600000);
  return;
}
```

---

### 🔧 ALTERAÇÕES NO CÓDIGO

**Arquivo modificado:** `server-render.js`

**Funções alteradas:**
1. `executarProximoDisparo()` - Conversão de fuso horário
2. `lerConfigCloudinary()` - Melhor tratamento de erros
3. `iniciar()` - Validação de config na inicialização
4. `app.post('/api/disparo/config')` - Validação ao salvar

**Linhas adicionadas:** ~50 linhas
**Linhas modificadas:** ~20 linhas

---

### 🧪 TESTES REALIZADOS

#### Teste 1: Verificação de Horário
```
✅ Configurado: 19:00 - 22:00
✅ Horário real (Brasil): 20:24
✅ Sistema detecta: "Dentro do horário"
✅ Campanha inicia corretamente
```

#### Teste 2: Logs de Debug
```
[HORÁRIO DEBUG] {
  agoraUTC: '2026-12-12T23:24:52.000Z',      ✅
  agoraBrasil: '2026-12-12T20:24:52.000Z',   ✅
  horaLocal: '20:24',                         ✅
  dentroDaJanela: true                        ✅
}
```

#### Teste 3: Persistência de Config
```
✅ Config salva no Cloudinary
✅ Deploy no Render
✅ Config carregada: 19:00 - 22:00
✅ Horários permanecem corretos
```

---

### 📊 COMPARAÇÃO ANTES/DEPOIS

| Situação | Antes (Bug) | Depois (Corrigido) |
|----------|-------------|-------------------|
| **Horário Brasil:** 20:24 | ❌ Sistema vê: 23:24 UTC | ✅ Sistema vê: 20:24 Brasil |
| **Config:** 19:00-22:00 | ❌ 23:24 > 22:00 → Fora | ✅ 19:00 ≤ 20:24 < 22:00 → Dentro |
| **Resultado** | ❌ Campanha NÃO inicia | ✅ Campanha inicia |
| **Logs** | ❌ "Fora do horário" | ✅ "Enviado para..." |

---

### ⚠️ BUGS SECUNDÁRIOS CORRIGIDOS

#### Bug #2: Cloudinary Falhando Silenciosamente
- **Antes:** Erro retornava `undefined`
- **Depois:** Logs detalhados com tipo de erro (HTTP, API, desconhecido)

#### Bug #3: Falta de Validação
- **Antes:** Sistema aceitava horários inválidos/corrompidos
- **Depois:** Validação de formato `HH:MM` em regex + fallback para valores padrão

---

### 🚀 DEPLOY

**Método:** Git push + Auto-deploy Render
```bash
git add server-render.js
git commit -m "fix: corrige bug crítico de fuso horário UTC vs Brasil"
git push origin main
```

**Resultado:**
- ✅ Commit: `942f211`
- ✅ Deploy automático no Render: ~3 minutos
- ✅ Sistema funcionando corretamente

---

### ✅ CHECKLIST DE VALIDAÇÃO

```
# Funcionalidade
- [x] Sistema detecta horário correto do Brasil
- [x] Campanha inicia dentro da janela configurada
- [x] Logs mostram ambos os fusos (UTC e Brasil)
- [x] Config persiste no Cloudinary entre deploys
- [x] Validação de formato HH:MM funciona
- [x] Fim de semana usa fuso correto

# Logs esperados
- [x] [HORÁRIO DEBUG] com agoraUTC e agoraBrasil
- [x] ✅ Config carregado: 19:00 - 22:00
- [x] 🔍 Validação de Config: {...}
- [x] [SUCCESS] Enviado para 11999887766

# Testes de edge cases
- [x] Horário 23:59 → 00:00 (mudança de dia)
- [x] Sábado/Domingo pausar_fim_semana=true
- [x] Config inválida → fallback para padrão
```

---

### 📝 ARQUIVOS PRINCIPAIS MODIFICADOS

```
server-render.js              # +50 linhas, ~20 modificadas
  - executarProximoDisparo()  # Conversão UTC → Brasil
  - lerConfigCloudinary()     # Melhor tratamento de erros
  - iniciar()                 # Validação na inicialização
  - POST /api/disparo/config  # Validação ao salvar
```

---

### 🔄 COMANDOS DE ROLLBACK

Para voltar a este checkpoint:
```bash
git checkout 942f211
cd "ALFA V2/disparo-v3"
npm install
# Configurar .env com Cloudinary
npm start
```

---

### 💡 LIÇÕES APRENDIDAS

1. **Sempre considere o fuso horário do servidor em produção**
   - Render = UTC
   - Use `toLocaleString('en-US', { timeZone: ... })` para conversão

2. **Logs de debug são essenciais**
   - Mostre AMBOS os fusos (UTC e local)
   - Facilita identificar problemas de timezone

3. **Valide dados críticos**
   - Formato de horário (HH:MM)
   - Tipo de variável (string, não object)
   - Fallback para valores padrão seguros

4. **Cloudinary é confiável para persistência**
   - PostgreSQL estava falhando (conexões 3s)
   - JSON local some a cada deploy
   - Cloudinary persiste entre deploys ✅

---

### 📚 REFERÊNCIAS TÉCNICAS

**Fuso horário do Brasil:**
- `America/Sao_Paulo` = UTC-3 (horário padrão)
- Considera automaticamente horário de verão se houver

**API de conversão:**
```javascript
new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' })
```

**Regex de validação:**
```javascript
/^\d{2}:\d{2}$/  // Formato HH:MM
```

---

## 🎉 CHECKPOINT v1-sistema-funcional

**Título:** Sistema Funcional - Frontend Render + API Local + WhatsApp  
**Data:** 12/12/2026 | **Commit:** `54dedb2` | **Status:** ✅ ESTÁVEL | **Prioridade:** 🟢 FUNCIONAL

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
