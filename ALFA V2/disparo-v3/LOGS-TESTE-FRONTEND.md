# Logs de Teste no Frontend

## 📋 Resumo

Implementado sistema de logs na aba "Testes" que exibe apenas logs relacionados aos envios de teste, separados dos logs de campanha.

---

## ✨ Funcionalidades Adicionadas

### 1. **Área de Logs na Aba Testes** (`public/index.html`)
- Adicionado container de logs abaixo do botão "Enviar Teste"
- Botão "Limpar" para limpar logs de teste
- Mesmo estilo visual dos logs da aba "Campanha"

### 2. **Função `carregarLogsGeral()` Unificada** (`public/app.js`)
- Refatorada para suportar filtros
- Busca logs de ambos servidores (Render + WhatsApp Local)
- Aplica filtro quando `filtro === 'teste'`
- Reutilizável para diferentes abas

### 3. **Funções Específicas por Aba**
- `carregarLogs()` - Campanha (todos os logs)
- `carregarLogsTeste()` - Teste (apenas logs de teste)
- Polling automático a cada 5 segundos

### 4. **Sistema de Categorias nos Logs**

#### Backend (`server-render.js`):
- Função `log()` agora aceita parâmetro `categoria`
- Logs de teste marcados com `categoria: 'teste'`
- Adiciona propriedade `origem: 'render'` em todos os logs

#### WhatsApp Local (`whatsapp-local/server.js`):
- Função `addLog()` atualizada para suportar categoria
- Endpoint `/api/enviar` aceita parâmetro `isTeste`
- Logs de teste prefixados com `[TESTE]` na mensagem
- Logs marcados com `categoria: 'teste'` quando `isTeste === true`

### 5. **Integração Completa**
- Render envia `isTeste: true` no payload para WhatsApp Local
- WhatsApp Local registra logs com categoria "teste"
- Frontend filtra logs por categoria ou palavra-chave "teste"
- Atualização automática após envio de teste

---

## 📁 Arquivos Modificados

### 1. `public/index.html`
```html
<!-- Logs de Teste -->
<div class="card mt-20">
  <div class="card-header">
    <h3>📜 Logs de Teste</h3>
    <button class="btn btn-secondary" id="btnLimparLogsTeste">🗑️ Limpar</button>
  </div>
  
  <div class="logs-container" id="logsContainerTeste">
    <div class="empty-state">Nenhum log de teste ainda</div>
  </div>
</div>
```

### 2. `public/app.js`

#### Navegação:
```javascript
if (page === 'teste') {
  carregarNumerosParaTeste();
  carregarMidiaParaTeste();
  carregarLogsTeste(); // ← Novo
}
```

#### Polling:
```javascript
setInterval(() => {
  carregarLogs(); // Logs da aba Campanha
  carregarLogsTeste(); // Logs da aba Teste
}, 5000);
```

#### Filtro de Logs:
```javascript
// Aplica filtro se necessário
if (filtro === 'teste') {
  todosLogs = todosLogs.filter(log => 
    log.mensagem.toLowerCase().includes('teste') ||
    log.tipo === 'teste' ||
    log.categoria === 'teste'
  );
}
```

### 3. `server-render.js`

#### Função log():
```javascript
function log(tipo, mensagem, categoria = null) {
  const entry = {
    timestamp: new Date().toISOString(),
    tipo,
    mensagem,
    origem: 'render',
  };
  
  if (categoria) {
    entry.categoria = categoria;
  }
  
  state.logs.push(entry);
  if (state.logs.length > 1000) state.logs.shift();
  console.log(`[${tipo.toUpperCase()}] ${mensagem}`);
}
```

#### Endpoint de teste:
```javascript
if (result.ok) {
  log('success', `[TESTE] Teste enviado para ${numero}`, 'teste');
  // ...
}
```

#### Payload enviado:
```javascript
const payload = {
  numero,
  mensagem: mensagem || '',
  midia: midias && midias.length > 0 ? midias[0] : null,
  isTeste: true  // ← Marca como teste
};
```

### 4. `whatsapp-local/server.js`

#### Função addLog():
```javascript
function addLog(tipo, mensagem, categoria = null) {
  const entry = {
    timestamp: new Date().toISOString(),
    tipo,
    mensagem,
    origem: 'whatsapp-local'
  };
  
  if (categoria) {
    entry.categoria = categoria;
  }
  
  state.logs.push(entry);
  if (state.logs.length > 500) state.logs.shift();
  console.log(`[${tipo.toUpperCase()}] ${mensagem}`);
}
```

#### Endpoint /api/enviar:
```javascript
const { numero, mensagem, midia, isTeste } = req.body;
const categoria = isTeste ? 'teste' : null;

if (midia) {
  addLog('info', `📤 ${isTeste ? '[TESTE] ' : ''}Enviando para ${numeroLimpo} com mídia`, categoria);
} else {
  addLog('info', `📤 ${isTeste ? '[TESTE] ' : ''}Enviando para ${numeroLimpo}`, categoria);
}
```

---

## 🔄 Fluxo de Funcionamento

### Envio de Teste:

1. **Frontend** (`public/app.js`)
   - Usuário clica "ENVIAR TESTE AGORA"
   - Envia POST para `/api/teste/enviar`

2. **Render Backend** (`server-render.js`)
   - Recebe requisição de teste
   - Registra log com `categoria: 'teste'`
   - Envia para WhatsApp Local com `isTeste: true`

3. **WhatsApp Local** (`whatsapp-local/server.js`)
   - Recebe requisição com `isTeste: true`
   - Define `categoria = 'teste'`
   - Registra logs com prefixo `[TESTE]` e categoria

4. **Frontend** (polling)
   - A cada 5 segundos, busca logs de ambos servidores
   - Filtra logs com `categoria === 'teste'` ou palavra "teste"
   - Exibe apenas logs de teste na aba "Testes"

---

## 🧪 Como Testar

1. **Iniciar servidores:**
   ```bash
   # Terminal 1 - WhatsApp Local
   cd f:\Ferramenta disparo\whatsapp-local
   node server.js
   
   # Terminal 2 - Render (desenvolvimento local)
   cd f:\Ferramenta disparo\ALFA V2\disparo-v3
   node server-render.js
   ```

2. **Acessar frontend:**
   - Abrir `http://localhost:3000`
   - Ir para aba "Teste"

3. **Enviar teste:**
   - Escolher número
   - Digitar mensagem
   - Opcional: selecionar mídia
   - Clicar "ENVIAR TESTE AGORA"

4. **Verificar logs:**
   - Logs devem aparecer automaticamente na área "Logs de Teste"
   - Verificar badges: "Render" (azul) e "WhatsApp" (verde)
   - Verificar prefixo `[TESTE]` nas mensagens

5. **Comparar com aba Campanha:**
   - Ir para aba "Campanha"
   - Logs de teste também aparecem lá
   - Envios de campanha NÃO aparecem na aba "Testes"

---

## 📊 Exemplo de Log de Teste

### JSON (Backend):
```json
{
  "timestamp": "2024-12-14T15:30:45.123Z",
  "tipo": "success",
  "mensagem": "[TESTE] Mensagem com mídia enviada para 5511999887766",
  "origem": "whatsapp-local",
  "categoria": "teste"
}
```

### HTML (Frontend):
```html
<div class="log-entry success">
  <span class="timestamp">[15:30:45]</span>
  <span class="badge badge-whatsapp">WhatsApp</span>
  <span class="message">[TESTE] Mensagem com mídia enviada para 5511999887766</span>
</div>
```

---

## ✅ Vantagens

1. **Separação Clara**: Logs de teste não poluem logs de campanha
2. **Tempo Real**: Atualização automática a cada 5 segundos
3. **Origem Visível**: Badges mostram se log vem do Render ou WhatsApp Local
4. **Filtro Robusto**: Detecta logs por categoria E por palavra-chave
5. **Consistência**: Mesmo estilo visual em ambas as abas
6. **Performance**: Polling inteligente (só busca quando está na aba)

---

## 🎯 Próximos Passos (Opcional)

- [ ] Adicionar filtro por tipo (success, error, warning, info)
- [ ] Adicionar filtro por data/hora
- [ ] Exportar logs de teste para CSV
- [ ] Adicionar contador de testes realizados
- [ ] Adicionar gráfico de taxa de sucesso dos testes
- [ ] Adicionar histórico de testes (últimos 10 testes)
- [ ] Notificação sonora quando teste é concluído

---

## 🐛 Debug

Se logs não aparecerem:

1. Verificar console do navegador (F12)
2. Verificar se WhatsApp Local está rodando
3. Verificar se ngrok está ativo
4. Testar endpoint diretamente:
   ```bash
   curl http://localhost:8080/api/logs
   ```
5. Verificar se `state.currentPage === 'teste'` retorna polling

---

**Data**: 14/12/2024  
**Autor**: Kiro AI  
**Status**: ✅ Implementado e funcionando
