# Sistema de Disparo WhatsApp

> Sistema de disparo em massa de mensagens WhatsApp com interface web e API local.

---

## 🎯 Visão Geral

Este sistema permite o envio automatizado de mensagens WhatsApp para múltiplos contatos, com suporte a:
- 📋 Upload de listas de números (CSV, TXT, JSON)
- 🖼️ Envio de mídias (imagens armazenadas no Cloudinary)
- ⚙️ Configuração de campanhas com intervalos personalizados
- 📞 Filtro de disparo por DDD (campo na aba Campanha; vazio = envia para todos)
- 📊 Dashboard com estatísticas em tempo real
- 🧪 Envio de mensagens teste

---

## 🏗️ Arquitetura

### Componentes

**Frontend (Render.com)**
- Interface web hospedada na nuvem
- Gerenciamento de números, mídias e campanhas
- Proxy para API local via ngrok

**API Local (Windows)**
- Servidor Node.js com whatsapp-web.js
- Conexão direta com WhatsApp Web
- Rodando em localhost:8080

**Túnel ngrok**
- Expõe API local publicamente
- Permite comunicação Frontend ↔ API Local

---

## 🚀 Como Usar

### Acesso
https://disparo-whatsapp-luna.onrender.com

### Fluxo Básico
1. **Conectar WhatsApp:** Acesse o app local e escaneie o QR Code
2. **Upload de Números:** Vá na aba "Números" e faça upload da lista
3. **Adicionar Mídias:** (Opcional) Na aba "Mídia", faça upload de imagens
4. **Teste:** Use a aba "Teste" para enviar mensagens individuais
5. **Campanha:** Configure e inicie o disparo em massa

---

## 📁 Estrutura

```
disparo-v3/           # Frontend (Render)
whatsapp-local/      # API Local (Windows)
documentacao/        # Esta documentação
```

---

## 🔗 Links Importantes

- **Frontend:** https://disparo-whatsapp-luna.onrender.com
- **GitHub:** https://github.com/PixelboxDesign/Gestao_de_trafego
- **Cloudinary:** Dashboard em cloudinary.com/console

---

## 📚 Documentação Adicional

- `CHECKPOINTS.md` → Histórico de versões e rollback
- `CHECKPOINT-V4.md` → Sistema de marcação manual de status (atual)
- `ARQUITETURA.md` → Detalhes técnicos completos

---
