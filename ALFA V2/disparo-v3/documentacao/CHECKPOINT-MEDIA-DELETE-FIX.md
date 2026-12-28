# CHECKPOINT — Fix Exclusão de Mídia
**Data:** 27/12/2026  
**Status:** ✅ Funcionando em produção

---

## 📦 Commits desta sessão

| Hash | Descrição |
|------|-----------|
| `994f506` | fix: corrigir exclusao e exibicao de midia (URL completa como identificador) |
| `8e621f7` | fix: exclusao de midia instantanea via cache em memoria |
| `6f366ec` | fix: exclusao de midia via POST com URL no body (sem encoding) ✅ |

---

## 🐛 Problema

O botão `×` na aba Mídia não excluía as imagens. Tentativas anteriores falhavam silenciosamente — o log do Render mostrava "Mídia removida" mas as imagens continuavam aparecendo.

### Causa raiz (identificada na tentativa 3)

O problema tinha **duas camadas**:

**Camada 1 — Mismatch de URL no backend:**  
A URL do Cloudinary contém caracteres especiais com encoding duplo (ex: `%C3%83%C2%A7` para `ç`). Ao passar a URL como parâmetro de rota (`DELETE /api/media/:nome`), o Express faz decode automático + código fazia decode manual = URL resultante diferente da armazenada. O filtro `img !== url` nunca batia.

**Camada 2 — CDN stale do Cloudinary:**  
Mesmo quando o JSON era salvo no Cloudinary, o `GET /api/media` lia via URL CDN que tem cache de minutos. O frontend recarregava e via as imagens antigas.

---

## ✅ Solução Final

### Frontend (`public/app.js`)
- Ao renderizar a grade de mídia, salva todas as URLs em `window._mediaUrls`
- Botão `×` chama `deletarImagem('imagem', 0)` — apenas **tipo + índice**, zero encoding
- `deletarImagem` lê `window._mediaUrls.imagens[idx]` — URL exata sem transformação
- Envia `POST /api/media/deletar` com `{ url }` no **body JSON** — sem URL-encoding

### Backend (`server-render.js`)
- Nova rota `POST /api/media/deletar` recebe `{ url }` no body
- Compara por igualdade exata (`img !== url`) — impossível de falhar
- Atualiza `state.cache.media` **imediatamente** antes de responder
- Salva JSON local síncrono
- Persiste no Cloudinary em **background** (não bloqueia resposta)
- `GET /api/media` usa `lerMediaComCache()` em vez de ir direto ao CDN

### Resultado
- Clique no `×` → imagem some imediatamente da tela
- Sem problemas de encoding
- Sem dependência do cache CDN do Cloudinary

---

## 📁 Arquivos alterados

| Arquivo | Mudança |
|---------|---------|
| `public/app.js` | `window._mediaUrls`, `deletarImagem(tipo, idx)`, `POST /api/media/deletar` |
| `server-render.js` | Nova rota `POST /api/media/deletar`, `GET /api/media` usa cache em memória |
| `public/index.html` | Bump cache-buster `v20261227-ddd-4` |
