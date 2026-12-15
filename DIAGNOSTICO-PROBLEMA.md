# 🔍 Diagnóstico: Números não aparecem como "enviado"

## ⚠️ Problema
Você executou a rota `/api/admin/marcar-enviados` e recebeu sucesso, mas os 7 números não aparecem como "enviado" na interface.

## 🕵️ Possíveis causas:

### 1. Cache do navegador
O navegador pode estar fazendo cache da resposta da API.

**Solução:** 
- Abrir em aba anônima (já testou ✅)
- Limpar cache do navegador
- Hard refresh: `Ctrl + Shift + R`

### 2. Frontend não está recarregando os dados
A interface pode não estar fazendo refresh dos dados após marcar.

**Verificar:** Olhar na aba "Campanha" se os logs mostram os números como enviados

### 3. Números estão em formato diferente
Os números do print do WhatsApp podem estar em formato diferente dos números salvos no sistema.

**Exemplo:**
- WhatsApp mostra: `+55 11 91317-0143`
- Sistema salva: `5511913170143` (sem espaços, sem hífen)

### 4. Sistema de cache do servidor (2 minutos)
O sistema tem cache de 2 minutos. Pode levar até 2 minutos para aparecer.

### 5. Disparados.json não está sincronizado
O Cloudinary pode não ter recebido a atualização corretamente.

---

## ✅ TESTE DEFINITIVO

### Passo 1: Verificar os números salvos no sistema

Abra o console (F12) em https://disparo-whatsapp-luna.onrender.com e execute:

```javascript
fetch('/api/numeros')
  .then(r => r.json())
  .then(data => {
    console.log('📋 Primeiros 10 números no sistema:');
    data.numeros.slice(0, 10).forEach((n, i) => {
      console.log(`${i+1}. ${n}`);
    });
  });
```

### Passo 2: Comparar formato

**Números do WhatsApp (do print):**
- +55 11 91317-0143
- +55 11 91189-4023
- +55 11 91138-4251
- +55 11 91105-4021
- +55 11 91090-6427
- +55 11 91009-3995
- +55 11 94898-1802

**Números que tentamos marcar:**
- 5511913170143
- 5511911894023
- 5511911384251
- 5511911054021
- 5511910906427
- 5511910093995
- 5511948981802

### Passo 3: Verificar disparados

```javascript
fetch('/api/numeros')
  .then(r => r.json())
  .then(data => {
    // Procurar variações do primeiro número
    const testar = [
      '5511913170143',
      '551191317014',  // 8 dígitos
      '+5511913170143',  // com +
      '11913170143',  // sem código do país
    ];
    
    console.log('🔍 Testando variações:');
    testar.forEach(num => {
      if (data.disparados[num]) {
        console.log(`✅ ENCONTRADO: ${num} = ${data.disparados[num].status}`);
      } else {
        console.log(`❌ NÃO ENCONTRADO: ${num}`);
      }
    });
    
    console.log('');
    console.log('📋 Chaves em disparados (primeiras 20):');
    Object.keys(data.disparados).slice(0, 20).forEach(key => {
      console.log(`   ${key}: ${data.disparados[key].status}`);
    });
  });
```

---

## 🔧 SOLUÇÃO: Marcar com formato correto

Depois de descobrir o formato correto dos números no sistema, use:

```javascript
// Substitua pelos números NO FORMATO CORRETO do sistema
fetch('/api/admin/marcar-enviados', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    numeros: [
      'COLE_AQUI_O_FORMATO_CORRETO_1',
      'COLE_AQUI_O_FORMATO_CORRETO_2',
      // ... etc
    ]
  })
})
.then(r => r.json())
.then(data => console.log('✅ Marcados:', data));
```

---

## 📊 Verificar logs do servidor

Cole no console para ver os últimos logs:

```javascript
fetch('/api/logs?limit=50')
  .then(r => r.json())
  .then(logs => {
    console.log('📋 Últimos logs:');
    logs.forEach(log => {
      if (log.mensagem.includes('marcado')) {
        console.log(`${log.timestamp}: ${log.mensagem}`);
      }
    });
  });
```

---

## 🚨 Se nada funcionar

Execute este script para forçar atualização:

```javascript
// 1. Buscar dados atuais
const response = await fetch('/api/numeros');
const data = await response.json();

// 2. Mostrar todos os números e seus status
console.table(
  data.numeros.slice(0, 20).map(num => ({
    numero: num,
    status: data.disparados[num]?.status || 'pendente'
  }))
);

// 3. Invalidar cache manualmente (adicionar esta rota se necessário)
await fetch('/api/cache/invalidar', { method: 'POST' });
```
