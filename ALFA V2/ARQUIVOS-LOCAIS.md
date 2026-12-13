# 📂 ARQUIVOS LOCAIS - NÃO VERSIONADOS

**Data:** 13 de Dezembro de 2026  
**Propósito:** Documentar arquivos locais importantes que não devem ser commitados

---

## 📋 LISTA DE ARQUIVOS LOCAIS

### 1. `arquivos/12000.json`
- **Tipo:** Dados de campanha
- **Tamanho:** ~12.000 registros
- **Propósito:** Base de contatos para disparos em massa
- **Formato:** JSON com array de objetos contendo telefone e dados
- ⚠️ **Não versionar:** Contém dados sensíveis (PII)

### 2. `arquivos/8000.json`
- **Tipo:** Dados de campanha
- **Tamanho:** ~8.000 registros
- **Propósito:** Base de contatos para disparos em massa
- **Formato:** JSON com array de objetos contendo telefone e dados
- ⚠️ **Não versionar:** Contém dados sensíveis (PII)

### 3. `arquivos/leo.json`
- **Tipo:** Dados de campanha personalizada
- **Propósito:** Base específica do usuário Leo
- **Formato:** JSON com array de objetos
- ⚠️ **Não versionar:** Contém dados sensíveis (PII)

---

## 🔒 PASTA DE SESSÃO WHATSAPP

### `whatsapp-local/.wwebjs_auth/`
- **Tipo:** Sessão autenticada do WhatsApp Web
- **Conteúdo:** 
  - Cookies de sessão
  - Certificados
  - Cache do navegador
  - Dados de autenticação
- **Importância:** 🔴 CRÍTICO - Mantém WhatsApp conectado sem re-escanear QR
- ⚠️ **Não versionar:** Dados sensíveis de autenticação
- 🔄 **Backup local:** Recomendado fazer backup periódico desta pasta

### `whatsapp-local/.wwebjs_cache/`
- **Tipo:** Cache do navegador Chromium
- **Propósito:** Acelerar carregamento do WhatsApp Web
- ⚠️ **Não versionar:** Arquivos temporários e cache

---

## 🎯 GITIGNORE CONFIGURADO

Verificar que `.gitignore` contém:

```gitignore
# Dados sensíveis - Campanhas
ALFA V2/arquivos/*.json
!ALFA V2/arquivos/.gitkeep

# Sessão WhatsApp
whatsapp-local/.wwebjs_auth/
whatsapp-local/.wwebjs_cache/

# Variáveis de ambiente
.env
*.env
!.env.example
```

---

## 💾 ESTRATÉGIA DE BACKUP

### Arquivos JSON (Campanhas):
- **Frequência:** Antes de cada disparo grande
- **Método:** Cópia manual para pasta segura fora do Git
- **Localização sugerida:** `C:\Backups\Ferramenta-Disparo\campanhas\`

### Sessão WhatsApp:
- **Frequência:** Semanal ou após nova autenticação
- **Método:** Copiar pasta `.wwebjs_auth` completa
- **Localização sugerida:** `C:\Backups\Ferramenta-Disparo\sessao-whatsapp\`
- **Importante:** Se WhatsApp desconectar, esta pasta pode ser restaurada

### Exemplo de script de backup:
```batch
@echo off
echo Fazendo backup de arquivos locais...

set DATA=%date:~-4%%date:~3,2%%date:~0,2%
set BACKUP_DIR=C:\Backups\Ferramenta-Disparo\%DATA%

mkdir "%BACKUP_DIR%\campanhas" 2>nul
mkdir "%BACKUP_DIR%\sessao-whatsapp" 2>nul

echo Copiando JSONs de campanhas...
xcopy "F:\Ferramenta disparo\ALFA V2\arquivos\*.json" "%BACKUP_DIR%\campanhas\" /Y

echo Copiando sessao WhatsApp...
xcopy "F:\Ferramenta disparo\whatsapp-local\.wwebjs_auth" "%BACKUP_DIR%\sessao-whatsapp\" /E /I /Y

echo.
echo ✅ Backup concluído em: %BACKUP_DIR%
pause
```

---

## 🔄 RESTAURAÇÃO

### Para restaurar sessão WhatsApp:
```batch
# 1. Parar servidor
LIMPAR-PROCESSOS.bat

# 2. Deletar sessão atual
rmdir /s /q ".wwebjs_auth"

# 3. Restaurar backup
xcopy "C:\Backups\Ferramenta-Disparo\[DATA]\sessao-whatsapp" ".wwebjs_auth" /E /I

# 4. Reiniciar
INICIAR.bat
```

### Para restaurar campanhas:
```batch
xcopy "C:\Backups\Ferramenta-Disparo\[DATA]\campanhas\*.json" "arquivos\" /Y
```

---

## 📊 MONITORAMENTO DE ESPAÇO

Essas pastas podem crescer significativamente:

| Pasta | Tamanho Esperado | Ação se Exceder |
|-------|------------------|-----------------|
| `.wwebjs_auth` | 100-500 MB | Normal, não excluir |
| `.wwebjs_cache` | 50-200 MB | Pode limpar com `LIMPAR-SESSAO.bat` |
| `arquivos/*.json` | 1-50 MB cada | Arquivar campanhas antigas |

---

## ⚠️ AVISOS IMPORTANTES

1. **NUNCA commitar** arquivos JSON com dados de clientes
2. **NUNCA commitar** pasta `.wwebjs_auth` (contém tokens de autenticação)
3. **Fazer backup** da sessão WhatsApp antes de limpezas
4. **Verificar .gitignore** antes de cada commit
5. **Dados sensíveis** = risco de vazamento = problemas legais (LGPD/GDPR)

---

## 🛡️ SEGURANÇA

### Dados Protegidos:
- ✅ Números de telefone de clientes
- ✅ Tokens de autenticação WhatsApp
- ✅ Cookies de sessão
- ✅ Variáveis de ambiente (.env)

### Dados Versionados:
- ✅ Código-fonte
- ✅ Documentação
- ✅ Scripts de automação
- ✅ Configurações de exemplo (.env.example)

---

**Última atualização:** 13/12/2026  
**Mantido por:** Sistema de Controle de Arquivos Locais  
**Importância:** 🔴 CRÍTICO - Seguir rigorosamente
