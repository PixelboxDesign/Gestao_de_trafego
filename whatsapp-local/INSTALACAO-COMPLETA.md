# 🚀 Instalação Completa - WhatsApp Local + Ngrok

## 📋 Passo a Passo

### 1️⃣ Baixar Ngrok (MANUAL)

O site de download deve ter aberto no navegador.

**Se não abriu, acesse:** https://ngrok.com/download

1. Clique em **"Download for Windows"**
2. Salve o arquivo `ngrok-v3-stable-windows-amd64.zip`
3. Extraia o ZIP
4. **Copie o arquivo `ngrok.exe`** para:
   ```
   f:\Ferramenta disparo\whatsapp-local\
   ```

---

### 2️⃣ Configurar Authtoken

Abra o **PowerShell** nesta pasta e execute:

```powershell
cd "f:\Ferramenta disparo\whatsapp-local"
.\ngrok.exe config add-authtoken 3F3kLsVXOFXzqlOVJMgZkiLBgwG_2mdA4ir7gGBHGUpmnK2ei
```

Deve aparecer:
```
Authtoken saved to configuration file: ...
```

---

### 3️⃣ Iniciar WhatsApp Local

**Opção A - Clique duplo:**
```
iniciar-whatsapp-completo.bat
```

**Opção B - PowerShell:**
```powershell
node server.js
```

---

### 4️⃣ Verificar Status

1. Um navegador vai abrir automaticamente em: `http://localhost:8080`
2. Você verá:
   - Status do WhatsApp
   - **Status do Ngrok** (deve mostrar "✅ Online")
   - **URL pública do ngrok** (tipo: `https://abc123.ngrok-free.app`)

---

### 5️⃣ Injetar URL no Render

**Quando o WhatsApp estiver conectado:**

1. Na interface web (`http://localhost:8080`)
2. Clique no botão **"☁️ Injetar no Render"**
3. Aguarde a mensagem de sucesso
4. **Pronto!** O Render foi atualizado automaticamente

---

## ✅ Checklist

- [ ] `ngrok.exe` está em `f:\Ferramenta disparo\whatsapp-local\`
- [ ] Authtoken configurado
- [ ] Servidor rodando (`node server.js`)
- [ ] Navegador aberto em `http://localhost:8080`
- [ ] WhatsApp conectado (QR Code escaneado)
- [ ] Ngrok status: **✅ Online**
- [ ] Botão "Injetar no Render" clicado
- [ ] Mensagem de sucesso recebida

---

## 🔧 Troubleshooting

### "ngrok.exe não reconhecido"
- ✅ Certifique-se que o arquivo `ngrok.exe` está na pasta correta
- ✅ Execute: `dir ngrok.exe` para verificar

### "Ngrok status: ❌ Erro"
- ✅ Configure o authtoken novamente
- ✅ Reinicie o servidor

### "Botão Injetar está desabilitado"
- ✅ Aguarde o WhatsApp conectar
- ✅ Aguarde o ngrok ficar online

---

## 📞 Depois de Configurado

**Sempre que quiser usar o disparo:**

1. Clique no shortcut da área de trabalho: **"WhatsApp Local"**
   - OU execute: `iniciar-whatsapp-completo.bat`
2. Aguarde abrir o navegador
3. Se a URL do ngrok mudou, clique em **"Injetar no Render"**
4. **Pronto para disparar!**

---

## 💡 Dica: URL Permanente ($8/mês)

Para nunca mais precisar atualizar o Render:

1. Acesse: https://dashboard.ngrok.com/billing/choose-a-plan
2. Faça upgrade para "Personal"
3. Use o domínio: `whatsapp-disparo-lana.ngrok-free.app`
4. Configure uma vez e esqueça!
