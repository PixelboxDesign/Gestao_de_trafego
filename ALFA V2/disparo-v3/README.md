# Sistema de Disparo WhatsApp v3.0

Sistema completo de disparo em massa de mensagens WhatsApp com interface web.

## 🚀 Características

- ✅ Interface web completa (dashboard, gestão de números/imagens, configuração, logs)
- ✅ Upload de números via CSV (soma aos existentes)
- ✅ Upload de até 5 imagens (substitui antigas)
- ✅ Disparo automatizado com intervalo configurável (aleatório ou fixo)
- ✅ Horário de operação (ex: 9h-18h)
- ✅ Pausa em finais de semana
- ✅ Logs em tempo real
- ✅ Gráfico de status (enviados/pendentes/erros)
- ✅ Keep-alive integrado (evita sleep do Render.com)
- ✅ Dados versionados no Git (números + imagens)

## 📦 Instalação Local

```bash
npm install
npm start
```

Acesse: http://localhost:3000

## 🌐 Deploy no Render.com

1. Faça push do código para o GitHub
2. Conecte o repositório no Render.com
3. Configure o serviço:
   - **Root Directory**: `ALFA V2/disparo-v3`
   - **Build Command**: `npm install`
   - **Start Command**: `node server.js`
4. Configure variáveis de ambiente (depois do primeiro deploy):
   - `RENDER_EXTERNAL_URL`: URL do seu serviço (ex: https://seu-app.onrender.com)
   - `PUPPETEER_SKIP_CHROMIUM_DOWNLOAD`: `false`
   - `PUPPETEER_CACHE_DIR`: `/opt/render/project/src/ALFA V2/disparo-v3/.cache/puppeteer`

### Variáveis de ambiente importantes

```env
RENDER_EXTERNAL_URL=https://seu-app.onrender.com
PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=false
PUPPETEER_CACHE_DIR=/opt/render/project/src/ALFA V2/disparo-v3/.cache/puppeteer
```

**Nota:** Se o build falhar na primeira vez com erro de Chrome corrupto, vá em **Manual Deploy** > **Clear build cache & deploy**.

## 📁 Estrutura

```
disparo-v3/
├── server.js           # Backend Node.js + WhatsApp Web.js
├── keepalive.js        # Script externo de keep-alive (opcional)
├── public/             # Frontend
│   ├── index.html
│   ├── style.css
│   └── app.js
├── data/               # Dados (versionados no Git)
│   ├── numeros.json
│   ├── disparados.json
│   └── config.json
├── media/              # Imagens (versionadas no Git)
└── uploads/            # Temporários (NÃO versionados)
```

## 🔧 Uso

### 1. Conectar WhatsApp

1. Acesse o sistema
2. Se aparecer "Desconectado", aguarde o QR Code
3. Escaneie com WhatsApp → Menu → Aparelhos Conectados

### 2. Adicionar Números

1. Vá em **Números** no menu
2. Clique em **📤 Adicionar CSV**
3. Selecione arquivo CSV com números (formato: um por linha)
4. Números são **somados** aos existentes (não substitui)

Formato CSV aceito:
```
75 97863-2771
75 99053-2781
75978632771
```

### 3. Adicionar Imagens (opcional)

1. Vá em **Imagens**
2. Clique em **🖼️ Escolher Imagens** ou arraste imagens
3. Máximo: 5 imagens, 5MB cada
4. Imagens antigas são **substituídas**

### 4. Configurar Disparo

1. Vá em **Configurar**
2. Preencha:
   - Mensagem
   - Quantidade de disparos
   - Intervalo (aleatório 30-60s ou fixo)
   - Duração da campanha
   - Horário de operação (ex: 9h-18h)
   - Pausar finais de semana (opcional)
3. Clique em **💾 Salvar Configuração**

### 5. Iniciar Disparo

1. Vá em **Dashboard**
2. Clique em **▶️ INICIAR DISPARO**
3. Acompanhe:
   - Gráfico atualiza em tempo real
   - Logs mostram cada envio
   - Use **⏸️ PAUSAR** para pausar temporariamente
   - Use **⏹️ PARAR** para cancelar (não pode retomar)

## ⚠️ Limitações do Render.com (Free Tier)

- **Sleep após 15min inatividade**
  - **Solução:** Keep-alive integrado pinga a cada 10min
- **Build demora ~5-10min**
  - WhatsApp pode demorar para conectar na primeira vez
- **Filesystem efêmero**
  - Sessão WhatsApp pode ser perdida ao redesployar
  - **Solução:** Re-escanear QR Code (aceitar como limitação)
  - **OU:** Usar Persistent Disk ($1/mês)

## 🔒 Segurança

- Sistema **SEM autenticação** por padrão
- Qualquer um com a URL pode acessar
- Para adicionar auth: configurar variável `ADMIN_PASSWORD` e implementar middleware

## 🛠️ Scripts Disponíveis

```bash
npm start          # Inicia servidor
npm run dev        # Inicia com nodemon (auto-reload)
npm run keepalive  # Inicia keep-alive externo (opcional)
```

## 📊 Monitoramento

- **Dashboard:** Gráfico + estatísticas em tempo real
- **Logs:** Timeline completa dos envios
- **Status WhatsApp:** Indicador visual de conexão

## 🐛 Troubleshooting

### WhatsApp não conecta

- Aguarde até 2 minutos após iniciar
- Verifique se o QR Code apareceu
- Re-escaneie o QR se necessário

### Render dorme mesmo com keep-alive

- Confirme que `RENDER_EXTERNAL_URL` está configurada
- Verifique logs do Render para confirmar pings

### Imagens não aparecem

- Verifique se o upload foi bem-sucedido
- Tamanho máximo: 5MB por imagem
- Formatos aceitos: JPG, PNG, WEBP

### Disparo não inicia

- Confirme WhatsApp conectado (bolinha verde)
- Verifique se há números cadastrados
- Verifique se a mensagem foi configurada
- Veja logs para detalhes do erro

## 📝 Notas de Desenvolvimento

- **WhatsApp Web.js:** Pode ser instável, monitorar logs
- **Intervalo recomendado:** 30-60 segundos (evita ban)
- **Horário de operação:** Respeitar para não incomodar destinatários
- **Commits Git:** Números e imagens são commitados automaticamente (implementar script se necessário)

## 📄 Licença

MIT

## 👨‍💻 Suporte

Para dúvidas ou problemas, consulte os logs do sistema ou do Render.
