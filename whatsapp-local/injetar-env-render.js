const https = require('https');

// Configurações do Render
const RENDER_API_KEY = 'rnd_itq7AzISfD2VJCdg8LyK4gWQfGRY';
const RENDER_SERVICE_ID = 'srv-dccvvnmtlv9c73cnv1p0';

async function injetarNoRender(ngrokUrl) {
  if (!RENDER_API_KEY || RENDER_API_KEY === 'SEU_RENDER_API_KEY_AQUI') {
    console.error('❌ RENDER_API_KEY não configurado!');
    console.log('📝 Configure em: injetar-env-render.js');
    return false;
  }

  if (!RENDER_SERVICE_ID || RENDER_SERVICE_ID === 'SEU_SERVICE_ID_AQUI') {
    console.error('❌ RENDER_SERVICE_ID não configurado!');
    console.log('📝 Configure em: injetar-env-render.js');
    return false;
  }

  return new Promise((resolve) => {
    const data = JSON.stringify({
      envVars: [
        {
          key: 'WHATSAPP_API_URL',
          value: ngrokUrl
        }
      ]
    });

    const options = {
      hostname: 'api.render.com',
      path: `/v1/services/${RENDER_SERVICE_ID}/env-vars`,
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
        if (res.statusCode === 200 || res.statusCode === 201) {
          console.log('✅ Variáveis atualizadas no Render!');
          
          // Trigger deploy
          triggerDeploy(RENDER_SERVICE_ID, RENDER_API_KEY).then(() => {
            resolve(true);
          });
        } else {
          console.error(`❌ Erro ${res.statusCode}:`, responseData);
          resolve(false);
        }
      });
    });

    req.on('error', (error) => {
      console.error('❌ Erro na requisição:', error.message);
      resolve(false);
    });

    req.write(data);
    req.end();
  });
}

async function triggerDeploy(serviceId, apiKey) {
  return new Promise((resolve) => {
    const data = JSON.stringify({
      clearCache: 'do_not_clear'
    });

    const options = {
      hostname: 'api.render.com',
      path: `/v1/services/${serviceId}/deploys`,
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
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
        if (res.statusCode === 200 || res.statusCode === 201) {
          console.log('✅ Deploy iniciado no Render!');
          resolve(true);
        } else {
          console.error(`⚠️ Deploy não iniciado (${res.statusCode})`);
          resolve(false);
        }
      });
    });

    req.on('error', (error) => {
      console.error('❌ Erro ao iniciar deploy:', error.message);
      resolve(false);
    });

    req.write(data);
    req.end();
  });
}

module.exports = { injetarNoRender };
