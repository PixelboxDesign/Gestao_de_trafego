# ⚙️ Configurar Variáveis de Ambiente no Render

## Problema Identificado

O Render **NÃO persiste arquivos** entre deploys. Isso significa que toda vez que você faz deploy:
- A pasta `./data/` é recriada vazia
- O arquivo `config.json` é perdido
- Suas configurações voltam aos valores padrão

## Solução

Usar **variáveis de ambiente** no Render para definir os valores padrão.

## Como Configurar

1. Acesse: https://dashboard.render.com/
2. Clique no serviço **disparo-whatsapp-luna**
3. No menu lateral, clique em **Environment**
4. Adicione as seguintes variáveis:

```
CONFIG_HORARIO_INICIO=19:00
CONFIG_HORARIO_FIM=22:00
CONFIG_INTERVALO_MIN=5
CONFIG_INTERVALO_MAX=5
CONFIG_DURACAO_HORAS=24
CONFIG_PAUSAR_FIM_SEMANA=true
```

5. Clique em **Save Changes**
6. O Render vai fazer **redeploy automático**

## Resultado

Agora suas configurações vão persistir entre deploys! ✅

---

**NOTA:** Você ainda pode alterar as configurações pela interface web, mas se fizer um novo deploy, os valores das variáveis de ambiente serão restaurados.
