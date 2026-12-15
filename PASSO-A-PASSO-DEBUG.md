# 🔍 Passo a Passo para Descobrir o Problema

## ✅ AGUARDE 2 MINUTOS

O Render precisa fazer deploy do novo código com a rota de debug.
Aguarde até **[HORA_ATUAL + 2 minutos]**

---

## 🌐 PASSO 1: Abrir o sistema

1. Abra: https://disparo-whatsapp-luna.onrender.com
2. Aguarde carregar completamente
3. Pressione **F12** para abrir o console do navegador

---

## 🔍 PASSO 2: Executar diagnóstico completo

Cole este código no console e pressione Enter:

```javascript
// ════════════════════════════════════════════════════
//  DIAGNÓSTICO COMPLETO
// ════════════════════════════════════════════════════

async function diagnostico() {
  console.clear();
  console.log('═══════════════════════════════════════════════════');
  console.log('  DIAGNÓSTICO COMPLETO DO SISTEMA');
  console.log('═══════════════════════════════════════════════════');
  console.log('');
  
  // 1. Verificar rota de debug
  console.log('🔍 1. Verificando Cloudinary (rota de debug)...');
  const debug = await fetch('/api/debug/disparados').then(r => r.json());
  console.log('');
  console.log('📊 Total de disparados salvos:', debug.total_disparados);
  console.log('⏱️  Cache idade:', Math.round(debug.cache_idade_segundos), 'segundos');
  console.log('');
  console.log('🔍 Verificando os 7 números:');
  Object.entries(debug.numeros_verificados).forEach(([num, status]) => {
    if (status === 'NAO_ENCONTRADO') {
      console.log(`%c   ❌ ${num}: NÃO ENCONTRADO`, 'color: red');
    } else {
      console.log(`%c   ✅ ${num}: ${status.status}`, 'color: green');
      if (status.manualmente_marcado) {
        console.log(`      👆 Marcado manualmente!`);
      }
    }
  });
  
  console.log('');
  console.log('📋 Primeiras 20 chaves salvas no Cloudinary:');
  debug.primeiras_20_chaves.forEach((key, i) => {
    console.log(`   ${i+1}. ${key}`);
  });
  
  console.log('');
  console.log('─────────────────────────────────────────────────');
  console.log('');
  
  // 2. Verificar rota normal (com cache)
  console.log('🔍 2. Verificando API normal (com cache)...');
  const normal = await fetch('/api/numeros').then(r => r.json());
  console.log('');
  console.log('📊 Total de números:', normal.numeros.length);
  console.log('📊 Total de disparados:', Object.keys(normal.disparados).length);
  console.log('');
  console.log('📋 Formato dos primeiros 10 números:');
  normal.numeros.slice(0, 10).forEach((num, i) => {
    const status = normal.disparados[num];
    console.log(`   ${i+1}. ${num} → ${status ? status.status : 'pendente'}`);
  });
  
  console.log('');
  console.log('═══════════════════════════════════════════════════');
  console.log('  COMPARAÇÃO DO FORMATO');
  console.log('═══════════════════════════════════════════════════');
  console.log('');
  console.log('WhatsApp mostra: +55 11 91317-0143');
  console.log('Tentamos marcar: 5511913170143');
  console.log('Sistema salva:  ', normal.numeros[0] || 'N/A');
  console.log('');
  
  // 3. Sugerir correção
  if (debug.total_disparados === 0 || 
      Object.values(debug.numeros_verificados).every(v => v === 'NAO_ENCONTRADO')) {
    console.log('');
    console.log('%c⚠️  PROBLEMA ENCONTRADO!', 'color: orange; font-weight: bold');
    console.log('');
    console.log('Os números NÃO foram marcados no Cloudinary.');
    console.log('');
    console.log('💡 SOLUÇÃO: Execute o comando de marcar novamente:');
    console.log('');
    console.log('Cole este código:');
    console.log('');
    console.log(`
fetch('/api/admin/marcar-enviados', {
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
  console.log('✅ Resultado:', data);
  console.log('');
  console.log('🔄 Aguarde 10 segundos e execute "diagnostico()" novamente!');
});
    `);
  } else {
    console.log('');
    console.log('%c✅ TUDO CERTO!', 'color: green; font-weight: bold');
    console.log('');
    console.log('Os números estão marcados no Cloudinary.');
    console.log('Se não aparecem na interface, pode ser cache do navegador.');
    console.log('');
    console.log('💡 Tente: Ctrl + Shift + R (hard refresh)');
  }
}

// Execute o diagnóstico
diagnostico();
```

---

## 📋 PASSO 3: Analisar resultado

### Se aparecer "NÃO ENCONTRADO":

Os números não foram salvos. Execute o comando de marcar novamente (o próprio diagnóstico vai sugerir).

### Se aparecer "✅ enviado":

Os números ESTÃO salvos no Cloudinary! O problema é cache do navegador.

**Solução:**
1. Pressione `Ctrl + Shift + R` (hard refresh)
2. Ou limpe o cache do navegador
3. Ou feche e abra em aba anônima novamente

---

## 🔧 PASSO 4: Forçar atualização (se necessário)

Se mesmo com hard refresh não aparecer, force invalidação do cache:

```javascript
// Invalidar cache do servidor
fetch('/api/disparo/resetar-ciclo', { method: 'POST' })
  .then(() => {
    console.log('✅ Cache invalidado!');
    console.log('🔄 Recarregue a página (F5)');
  });
```

---

## 📸 PASSO 5: Capturar evidência

Depois de executar o diagnóstico, tire um screenshot do console e me envie!

Isso vai mostrar:
- Se os números estão realmente no Cloudinary
- Qual o formato dos números no sistema
- Se é problema de cache ou de formato

---

## ⚠️ Notas importantes:

1. A rota `/api/debug/disparados` força leitura direto do Cloudinary (sem cache)
2. O sistema tem cache de 2 minutos - pode demorar um pouco para aparecer
3. Se o formato dos números estiver diferente, precisaremos ajustar o script
