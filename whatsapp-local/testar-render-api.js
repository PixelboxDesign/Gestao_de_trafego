const https = require('https');

const RENDER_API_KEY = 'rnd_itq7AzISfD2VJCdg8LyK4gWQfGRY';
const RENDER_SERVICE_ID = 'srv-dccvvnmtlv9c73cnv1p0';

console.log('🧪 Testando API do Render...\n');
console.log('API Key:', RENDER_API_KEY);
console.log('Service ID:', RENDER_SERVICE_ID);
console.log('\n📡 Fazendo requisição...\n');

// Primeiro, vamos buscar informações do serviço para validar
const options = {
  hostname: 'api.render.com',
  path: `/v1/services/${RENDER_SERVICE_ID}`,
  method: 'GET',
  headers: {
    'Authorization': `Bearer ${RENDER_API_KEY}`,
    'Content-Type': 'application/json'
  }
};

const req = https.request(options, (res) => {
  let data = '';

  res.on('data', (chunk) => {
    data += chunk;
  });

  res.on('end', () => {
    console.log('Status Code:', res.statusCode);
    console.log('\nResposta:\n');
    
    try {
      const json = JSON.parse(data);
      console.log(JSON.stringify(json, null, 2));
      
      if (res.statusCode === 200) {
        console.log('\n✅ API Key e Service ID estão corretos!');
        console.log('📝 Nome do serviço:', json.name);
        console.log('🔗 URL do serviço:', json.serviceDetails?.url);
      } else {
        console.log('\n❌ Erro na autenticação!');
        if (res.statusCode === 401) {
          console.log('🔑 API Key inválida ou expirada');
        } else if (res.statusCode === 404) {
          console.log('🔍 Service ID não encontrado');
        }
      }
    } catch (err) {
      console.log(data);
      console.log('\n❌ Erro ao parsear resposta:', err.message);
    }
  });
});

req.on('error', (error) => {
  console.error('❌ Erro na requisição:', error.message);
});

req.end();
