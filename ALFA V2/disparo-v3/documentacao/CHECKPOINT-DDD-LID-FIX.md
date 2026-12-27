# CHECKPOINT — Filtro por DDD + Fix LID WhatsApp
**Data:** 27/12/2026  
**Status:** ✅ Deployado no Render | ✅ whatsapp-local precisa ser reiniciado

---

## 📦 Commits desta sessão

| Hash | Descrição |
|------|-----------|
| `753dd48` | feat: filtro por DDD na aba Campanha |
| `c9a6b11` | fix: resolver JID via getNumberId para evitar erro No LID for user |

---

## 🆕 Funcionalidade — Filtro por DDD (aba Campanha)

### O que foi adicionado
Na aba **Campanha**, acima dos botões de controle, existe agora um campo:

> 📞 **Filtrar por DDD (opcional)**  
> Digite os DDDs (2 dígitos) separados por vírgula. Ex.: `11, 21, 75`  
> A campanha enviará apenas para os números cujos DDDs estiverem aqui.  
> **Deixe vazio para enviar para todos** (comportamento original preservado).

### Como funciona
1. O usuário digita os DDDs desejados no campo (ex.: `75` ou `11, 21, 75`)
2. Em tempo real aparece a contagem: *"A campanha enviará apenas para X de Y números (75: 86979)"*
3. Ao clicar em **INICIAR DISPARO EM MASSA**, o frontend envia `{ ddds: ["75"] }` para o backend
4. O backend valida, persiste o filtro na config (Cloudinary + PostgreSQL + JSON local) e responde com `ddd_filtro` e `numeros_no_filtro`
5. O loop de disparo (`executarProximoDisparo`) só seleciona números pendentes cujo DDD esteja na lista — incluindo ao reiniciar ciclo
6. Campo vazio = `ddd_filtro: []` = envia para todos (zero impacto no comportamento existente)

### Arquivos alterados
| Arquivo | Mudança |
|---------|---------|
| `ALFA V2/disparo-v3/public/index.html` | Campo DDD + hint + div de info em tempo real |
| `ALFA V2/disparo-v3/public/app.js` | `lerDDDsDoInput`, `atualizarInfoDDD`, `extrairDDDNumero`, novo `iniciarCampanha` com `ddds[]`, `carregarConfig` restaura filtro salvo, `salvarConfig` inclui `ddd_filtro` |
| `ALFA V2/disparo-v3/server-render.js` | `extrairDDD`, `numeroAtendeFiltroDDD`, rota `/api/disparo/iniciar` aceita `ddds[]`, loop respeita filtro em todo o ciclo |
| `ALFA V2/disparo-v3/documentacao/README.md` | Linha sobre filtro de DDD adicionada |

### Formato de número suportado pelo extrator de DDD
| Formato armazenado | DDD extraído |
|-------------------|-------------|
| `11987654321` | `11` |
| `5511987654321` | `11` |
| `1138765432` | `11` |

---

## 🐛 Fix — Erro "No LID for user" (whatsapp-local)

### Problema
Ao disparar para números com DDD 75 (e outros), o log mostrava:

```
Erro ao enviar para 7588631755 via sessao-principal: No LID for user s (...)
```

O erro acontece porque o WhatsApp adotou um novo sistema de identificação interno (LID) para contas mais novas. O `whatsapp-web.js` não consegue montar o JID automaticamente nesses casos quando se usa o formato `numero@c.us` direto.

**Importante:** o erro já existia antes desta sessão — os primeiros logs de erro são de `15:25:23`, antes do deploy (`15:28:39`). Minha alteração de DDD não causou o problema.

### Solução implementada
Em `whatsapp-local/server.js`, antes de cada `sendMessage`, agora:

```
1. Chama getNumberId(numero) → retorna o JID real (_serialized)
2. Se null → tenta sem o dígito 9 (fixos de 8 dígitos: 55 + DDD + numero)
3. Se ainda null → usa chatId padrão (numero@c.us) como fallback
```

```javascript
const numberId = await sessao.client.getNumberId(numeroLimpo);
if (numberId && numberId._serialized) {
  chatId = numberId._serialized; // ex: 557588631755@c.us ou LID real
}
```

### Arquivo alterado
| Arquivo | Mudança |
|---------|---------|
| `whatsapp-local/server.js` | Bloco de resolução de JID via `getNumberId` antes do `sendMessage` |

### ⚠️ Ação necessária
O `whatsapp-local` roda **localmente na sua máquina** (não no Render).  
Para a correção entrar em efeito, **reinicie o whatsapp-local** com o bat de inicialização.

---

## 📊 Validações realizadas

- `node --check` passou em `server-render.js`, `app.js` e `whatsapp-local/server.js`
- Extração de DDD testada contra a base real (`data/numeros.json`):
  - **92.602 números**, **71 DDDs distintos**, **0 inválidos**
  - DDD 75: 87.016 números | DDD 11: 346 | DDD 21: 143
  - Filtro `11, 21` → 489 números elegíveis
- Push confirmado no GitHub: `PixelboxDesign/Gestao_de_trafego` branch `main`
- Render fez redeploy automático após cada push

---

## 🔄 Estado do sistema após esta sessão

| Componente | Status |
|-----------|--------|
| Render (server-render.js) | ✅ Deployado — filtro DDD ativo |
| Frontend (app.js + index.html) | ✅ Deployado |
| whatsapp-local/server.js | ⚠️ Código atualizado no GitHub — reiniciar local |
