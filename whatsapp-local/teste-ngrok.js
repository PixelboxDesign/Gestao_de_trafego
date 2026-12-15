const ngrok = require('@ngrok/ngrok');

console.log('🌐 Testando ngrok...');

(async function() {
  try {
    const listener = await ngrok.connect({
      addr: 8080,
      authtoken: '3F3kLsVXOFXzqlOVJMgZkiLBgwG_2mdA4ir7gGBHGUpmnK2ei',
      domain: 'whatsapp-disparo-lana.ngrok-free.app'
    });
    
    console.log('✅ Ngrok conectado!');
    console.log('🌍 URL:', listener.url());
    
    // Mantém rodando
    await new Promise(() => {});
    
  } catch (erro) {
    console.error('❌ Erro:', erro.message);
    process.exit(1);
  }
})();
