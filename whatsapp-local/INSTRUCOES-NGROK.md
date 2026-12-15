# ⚠️ Problema Identificado

O domínio fixo `whatsapp-disparo-lana.ngrok-free.app` **requer plano pago** do ngrok.

No plano gratuito, você recebe uma URL temporária que muda toda vez que reiniciar.

---

## ✅ Solução Rápida (Plano Gratuito)

### Passo 1: Baixar ngrok CLI
1. Acesse: https://ngrok.com/download
2. Baixe a versão para Windows
3. Extraia o arquivo `ngrok.exe` para: `f:\Ferramenta disparo\whatsapp-local\`

### Passo 2: Configurar authtoken
Abra o PowerShell e execute:
```powershell
cd "f:\Ferramenta disparo\whatsapp-local"
.\ngrok.exe config add-authtoken 3F3kLsVXOFXzqlOVJMgZkiLBgwG_2mdA4ir7gGBHGUpmnK2ei
```

### Passo 3: Criar script de inicialização
Já criei o arquivo `iniciar-whatsapp-completo.bat` que:
1. Inicia o servidor Node.js na porta 8080
2. Inicia o ngrok apontando para porta 8080
3. Mostra a URL pública no console

### Passo 4: Iniciar tudo
Clique duas vezes em: `iniciar-whatsapp-completo.bat`

No console vai aparecer:
```
🚀 Servidor WhatsApp rodando na porta 8080
🌐 URL pública: https://abc123def456.ngrok-free.app
```

### Passo 5: Atualizar Render
Copie a URL do console e atualize no Render:
```
WHATSAPP_API_URL=https://abc123def456.ngrok-free.app
```

---

## 💰 Solução Permanente (Plano Pago - $8/mês)

Se quiser ter um domínio fixo que nunca muda:

1. Acesse: https://dashboard.ngrok.com/billing/choose-a-plan
2. Faça upgrade para plano "Personal" ($8/mês)
3. O domínio `whatsapp-disparo-lana.ngrok-free.app` vai funcionar
4. Nunca mais precisará atualizar URL no Render

---

## 🤔 Qual Escolher?

**Gratuito:**
- ✅ Sem custo
- ❌ URL muda a cada restart
- ❌ Precisa atualizar Render manualmente

**Pago ($8/mês):**
- ✅ URL permanente
- ✅ Sem configuração manual
- ❌ Custo mensal
