# ⚡ ADICIONAR VARIÁVEIS DE AMBIENTE NO RENDER

## 🎯 PROBLEMA

O Render não lê o arquivo `.env` local! Ele precisa que você configure as variáveis diretamente no dashboard.

## ✅ SOLUÇÃO

Acesse: https://dashboard.render.com/web/srv-dce8bfkl6cac73fcuee0

### PASSO A PASSO:

1. Clique em **"Environment"** no menu lateral
2. Role até "Environment Variables"
3. Clique em **"Add Environment Variable"** para cada uma:

```
CONFIG_HORARIO_INICIO
19:00

CONFIG_HORARIO_FIM
22:00

CONFIG_INTERVALO_MIN
5

CONFIG_INTERVALO_MAX
5

CONFIG_DURACAO_HORAS
24

CONFIG_PAUSAR_FIM_SEMANA
true
```

4. Clique em **"Save Changes"**
5. Render vai fazer **redeploy automático** (~2min)

## 🚀 DEPOIS DO DEPLOY

Você vai ver nos logs:
```
✅ Config JSON garantido: 19:00 - 22:00
```

E o disparo vai funcionar corretamente!

---

**ALTERNATIVA RÁPIDA:** Use a linha de comando do Render CLI, mas o dashboard é mais fácil.
