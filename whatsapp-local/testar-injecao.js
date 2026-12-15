const https = require('https');

const RENDER_API_KEY = 'rnd_itq7AzISfD2VJCdg8LyK4gWQfGRY';
const RENDER_SERVICE_ID = 'srv-dccvvnmtlv9c73cnv1p0';
const TESTE_URL = 'https://teste-ngrok-url.ngrok-free.app';

console.log('🧪 Testando injeção de variável no Render...\n');
console.log('🔗 URL de teste:', TESTE_URL);
console.log('\n📡 Atualizando WHATSAPP_API_URL...\n');

const data = JSON.stringify({
  value: TESTE_URL
});

const options = {
  hostname: 'api.render.com',
  path: `/v1/services/${RENDER_SERVICE_ID}/env-vars/WHATSAPP_API_URL`,
  method: 'PUT',
  headers: {
    'Authorization': `Bearer ${RENDER_API_KEY}`,
    'Content-Type': 'application/json',
    'Content-Length': data.length
  }
};

const req = https.request(options, (res) => {
  let responseData = '';

  res.on('data', (chunk) => {
    responseData += chunk;
  });

  res.on('end', () => {
    console.log('Status Code:', res.statusCode);
    console.log('\nResposta:\n');
    
    try {
      const json = JSON.parse(responseData);
      console.log(JSON.stringify(json, null, 2));
      
      if (res.statusCode === 200 || res.statusCode === 201) {
        console.log('\n✅ Variável atualizada com sucesso!');
      } else {
        console.log('\n❌ Erro ao atualizar variável!');
      }
    } catch (err) {
      console.log(responseData);
      console.log('\n❌ Erro ao parsear resposta:', err.message);
    }
  });
});

req.on('error', (error) => {
  console.error('❌ Erro na requisição:', error.message);
});

req.write(data);
req.end();
