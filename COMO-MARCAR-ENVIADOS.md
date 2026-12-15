# Como Marcar Números como Enviados

## ✅ Números para marcar (do print do WhatsApp):

1. 5511913170143
2. 5511911894023
3. 5511911384251
4. 5511911054021
5. 5511910906427
6. 5511910093995
7. 5511948981802

---

## 🚀 OPÇÃO 1: Executar o BAT (Recomendado)

1. Dê duplo-clique em: `EXECUTAR-MARCAR-ENVIADOS.bat`
2. Aguarde 2 minutos (tempo para o Render acordar)
3. O script vai marcar automaticamente os 7 números

---

## 🌐 OPÇÃO 2: Usar navegador/Postman

**URL:** `https://disparo-whatsapp-luna.onrender.com/api/admin/marcar-enviados`

**Método:** `POST`

**Headers:**
```
Content-Type: application/json
```

**Body (JSON):**
```json
{
  "numeros": [
    "5511913170143",
    "5511911894023",
    "5511911384251",
    "5511911054021",
    "5511910906427",
    "5511910093995",
    "5511948981802"
  ]
}
```

### Como usar no navegador:

1. Abra o console do navegador (F12)
2. Cole este código:

```javascript
fetch('https://disparo-whatsapp-luna.onrender.com/api/admin/marcar-enviados', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    numeros: [
      '5511913170143',
      '5511911894023',
      '5511911384251',
      '5511911054021',
      '5511910906427',
      '5511910093995',
      '5511948981802'
    ]
  })
})
.then(r => r.json())
.then(data => {
  console.log('✅ SUCESSO!');
  console.log('Marcados:', data.marcados, 'números');
  console.log('Lista:', data.numeros);
})
.catch(err => console.error('❌ Erro:', err));
```

---

## 💻 OPÇÃO 3: PowerShell direto

```powershell
$body = '{"numeros":["5511913170143","5511911894023","5511911384251","5511911054021","5511910906427","5511910093995","5511948981802"]}'

Invoke-RestMethod -Uri 'https://disparo-whatsapp-luna.onrender.com/api/admin/marcar-enviados' -Method Post -Body $body -ContentType 'application/json'
```

---

## ✅ Resultado esperado:

```json
{
  "ok": true,
  "marcados": 7,
  "numeros": [
    "5511913170143",
    "5511911894023",
    "5511911384251",
    "5511911054021",
    "5511910906427",
    "5511910093995",
    "5511948981802"
  ]
}
```

Depois disso, esses 7 números vão aparecer como **"enviado"** no sistema! ✨
