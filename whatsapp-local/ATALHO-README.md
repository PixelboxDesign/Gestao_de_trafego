# 🖥️ Atalho WhatsApp Local

## 📋 Criar o atalho

**Execute:**
```
CRIAR-ATALHO.bat
```

✅ Um atalho será criado na sua **Área de Trabalho** com o nome:
```
WhatsApp Local
```

---

## 🚀 Como usar

### 1️⃣ Clique duplo no atalho

O atalho faz automaticamente:
- ✅ Mata processos na porta 8080 (se houver)
- ✅ Inicia servidor Node.js
- ✅ Abre navegador em http://localhost:8080
- ✅ Exibe QR Code para conectar WhatsApp

### 2️⃣ Conecte seu WhatsApp

1. QR Code aparece no navegador
2. Abra WhatsApp no celular
3. Menu (⋮) → Aparelhos conectados
4. Conectar um aparelho
5. Escaneie o QR Code
6. ✅ WhatsApp conectado!

### 3️⃣ Fechar

Para fechar o servidor:
- Feche o terminal (janela preta)
- OU pressione `Ctrl+C` no terminal

---

## 📂 O que o atalho faz

```
Clique duplo
    ↓
Executa: INICIAR.bat
    ↓
Mata processos na porta 8080
    ↓
Inicia: npm start
    ↓
Servidor rodando na porta 8080
    ↓
Abre navegador automaticamente
    ↓
Exibe interface com QR Code
```

---

## ⚙️ Personalizar o atalho

Se quiser mudar ícone ou configurações:

1. Clique direito no atalho → Propriedades
2. Aba "Atalho"
3. "Alterar ícone..." → Escolha outro ícone

---

## 🗑️ Remover o atalho

Simplesmente:
1. Clique direito no atalho
2. "Excluir"
3. Confirme

Isso NÃO remove o sistema, apenas o atalho.

---

## 🆘 Problemas

### Atalho não funciona

**Solução 1:** Recrie o atalho
```
Execute CRIAR-ATALHO.bat novamente
```

**Solução 2:** Execute manualmente
```
Vá até: F:\Ferramenta disparo\whatsapp-local\
Execute: INICIAR.bat
```

### Porta 8080 já está em uso

O script INICIAR.bat já mata processos automaticamente.

Se ainda der problema:
```powershell
netstat -ano | findstr :8080
taskkill /F /PID [número_do_pid]
```

---

**Pronto! Agora você tem um atalho rápido para iniciar o WhatsApp! 🎉**
