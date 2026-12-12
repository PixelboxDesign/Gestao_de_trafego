# Sistema de Disparo WhatsApp v3.0 - Arquitetura Split

## 📐 Arquitetura

Este sistema é dividido em **duas partes**:

### 1. **WhatsApp Local** (Seu PC)
- Localização: `F:\Ferramenta disparo\whatsapp-local\`
- Função: Conecta com WhatsApp via QR Code e expõe API REST na porta 8080
- Roda em: Windows (seu computador)
- Como iniciar: Clique no atalho "WhatsApp Local" na área de trabalho
- Fica: Oculto na bandeja do sistema (ícone verde)

### 2. **Frontend** (Render.com)
- Localização: `F:\Ferramenta disparo\ALFA V2\disparo-v3\`
- Função: Interface web para gerenciar números, mídia, configurações e disparos
- Roda em: Render.com (cloud)
- Chama: API local do WhatsApp para enviar mensagens

## 🚀 Deploy no Render.com

### 1. Criar Variáveis de Ambiente

No painel do Render, adicione estas variáveis:

```
WHATSAPP_API_URL=http://SEU_IP_PUBLICO:8080
PORT=10000
CLOUDINARY_CLOUD_NAME=seu-cloud-name
CLOUDINARY_API_KEY=sua-api-key
CLOUDINARY_API_SECRET=sua-api-secret
NODE_ENV=production
```

**IMPORTANTE:** Substitua `SEU_IP_PUBLICO` pelo seu IP público real.

### 2. Obter seu IP Público

Visite: https://www.whatismyip.com/ ou execute no cmd:
```
curl ifconfig.me
```

### 3. Configurar Porta no Roteador

Para que o Render consiga acessar sua API local:

1. Acesse as configurações do seu roteador (geralmente 192.168.1.1)
2. Procure por "Port Forwarding" ou "Encaminhamento de Porta"
3. Crie uma regra:
   - **Porta Externa:** 8080
   - **Porta Interna:** 8080
   - **IP Local:** (IP do seu PC na rede local, ex: 192.168.1.100)
   - **Protocolo:** TCP

**Como descobrir IP local do seu PC:**
```cmd
ipconfig
```
Procure por "Endereço IPv4" na sua conexão ativa.

### 4. Build Command no Render

```
npm install
```

### 5. Start Command no Render

```
npm start
```

### 6. Instância Render

- **Region:** Escolha mais próxima (US East para menor latência com Brasil)
- **Plan:** Free tier funciona (mas pode dormir após 15min sem uso)
- **Plan:** Starter ($7/mês) recomendado para produção

## 📱 Cloudinary (Upload de Mídia)

### Como Obter Credenciais

1. Crie conta grátis em: https://cloudinary.com/
2. No Dashboard, copie:
   - **Cloud Name**
   - **API Key**
   - **API Secret**
3. Cole nas variáveis de ambiente do Render

### Plano Grátis

- 25 GB de armazenamento
- 25 GB de bandwidth/mês
- Suficiente para ~5000 imagens

## 🔒 Segurança

### IP Dinâmico

Se seu IP muda frequentemente:

**Opção 1: DynDNS**
- Use serviços como No-IP ou DuckDNS
- Crie um domínio gratuito
- Configure `WHATSAPP_API_URL=http://seudominio.ddns.net:8080`

**Opção 2: Cloudflare Tunnel (Recomendado)**
- Gratuito
- Não precisa abrir portas no roteador
- Mais seguro
- Tutorial: https://developers.cloudflare.com/cloudflare-one/connections/connect-apps/

**Opção 3: ngrok**
- Rápido para testes
- Versão gratuita tem limitações
```cmd
ngrok http 8080
```
Use a URL fornecida (ex: `https://abc123.ngrok.io`) no `WHATSAPP_API_URL`

### Firewall do Windows

Certifique-se que a porta 8080 está liberada:

1. Windows Defender Firewall → Configurações Avançadas
2. Regras de Entrada → Nova Regra
3. Porta → TCP → 8080 → Permitir

## 🧪 Testar Conexão

### 1. Testar Localmente

```cmd
curl http://localhost:8080/api/status
```

Deve retornar JSON com status da conexão WhatsApp.

### 2. Testar Externamente

```cmd
curl http://SEU_IP_PUBLICO:8080/api/status
```

Se retornar erro, verifique:
- Port forwarding no roteador está correto
- Firewall do Windows permite porta 8080
- App local está rodando (ícone verde na bandeja)

### 3. Testar do Render

No Render, vá em Shell e execute:
```bash
curl $WHATSAPP_API_URL/api/status
```

## 📋 Checklist de Deploy

- [ ] WhatsApp Local rodando (ícone verde na bandeja)
- [ ] WhatsApp conectado via QR Code
- [ ] IP público obtido
- [ ] Port forwarding configurado no roteador
- [ ] Firewall do Windows permite porta 8080
- [ ] Conta Cloudinary criada
- [ ] Variáveis de ambiente configuradas no Render
- [ ] Deploy realizado no Render
- [ ] Teste de conexão bem-sucedido

## 🛠️ Troubleshooting

### Erro: "ECONNREFUSED"

- WhatsApp Local não está rodando
- Porta 8080 bloqueada por firewall
- Port forwarding não configurado

### Erro: "Timeout"

- IP público incorreto
- Roteador não está encaminhando porta 8080
- ISP pode estar bloqueando porta (tente outra, ex: 8090)

### Erro: "Cloudinary upload failed"

- Credenciais incorretas
- Formato de arquivo não suportado
- Limite de armazenamento atingido

### App Local não abre

- Python não instalado (necessário para bandeja)
- Porta 8080 já em uso por outro app
- Verifique logs em `whatsapp-local\logs.txt`

## 📂 Estrutura de Arquivos

```
disparo-v3/
├── server-render.js       # Servidor principal (usar no Render)
├── server.js              # [IGNORAR] Versão antiga com WhatsApp Web.js
├── package.json           # Dependências
├── .env.example           # Template de variáveis
├── .env                   # Suas variáveis (NÃO commitar!)
├── public/                # Frontend
│   ├── index.html         # Interface (sem aba Conexão)
│   ├── app.js             # JavaScript
│   └── style.css          # Estilos
├── data/                  # JSONs (números, config, disparados)
└── uploads/               # Upload temporário de CSV
```

## 🔄 Atualizações

Para atualizar o código no Render:

1. Faça commit das mudanças no GitHub
2. No Render: Manual Deploy → Clear build cache & deploy

Ou configure auto-deploy:
- Settings → Build & Deploy → Auto-Deploy: Yes

## 💡 Dicas

- **Produção:** Use IP estático do ISP ou Cloudflare Tunnel
- **Backup:** Faça backup regular da pasta `whatsapp-local/sessao-whatsapp/`
- **Logs:** Monitore logs do Render e do app local
- **Performance:** Render Free dorme após 15min inativo (considere upgrade)

## 📞 Fluxo de Envio

```
[Render Frontend] 
    ↓ POST /api/enviar
[Render Backend]
    ↓ HTTP Request
[Seu PC - API Local]
    ↓ WhatsApp Web.js
[WhatsApp Servers]
    ↓
[Destinatário]
```

## ⚠️ Limitações

- **Render Free:** Dorme após 15min inativo
- **WhatsApp:** Rate limits não oficiais (~500 msgs/dia recomendado)
- **IP Dinâmico:** Requer atualização manual ou DynDNS
- **Uptime:** Depende do seu PC estar ligado

## 🎯 Próximos Passos

1. ✅ Deploy no Render
2. ✅ Configurar variáveis de ambiente
3. ⬜ Testar envio de mensagem
4. ⬜ Configurar DynDNS ou Cloudflare Tunnel (opcional)
5. ⬜ Upgrade para Render Starter (produção)
