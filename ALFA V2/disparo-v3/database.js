/**
 * Gerenciador de Banco de Dados PostgreSQL
 * Sistema simples usando pg (node-postgres)
 */

const { Pool } = require('pg');

// Configuração de conexão com retry
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
  connectionTimeoutMillis: 10000,
  idleTimeoutMillis: 30000,
  max: 10
});

// Testa conexão com retry
async function testarConexao(tentativas = 5) {
  for (let i = 1; i <= tentativas; i++) {
    try {
      const client = await pool.connect();
      console.log(`✅ Banco conectado! (tentativa ${i}/${tentativas})`);
      client.release();
      return true;
    } catch (err) {
      console.error(`❌ Tentativa ${i}/${tentativas} falhou:`, err.message);
      if (i < tentativas) {
        console.log(`⏳ Aguardando 2s antes de tentar novamente...`);
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    }
  }
  throw new Error('Não foi possível conectar ao banco após múltiplas tentativas');
}

// Inicializa as tabelas
async function inicializarDB() {
  console.log('📦 Inicializando banco de dados...');
  
  // Testa conexão primeiro
  await testarConexao();
  
  const client = await pool.connect();
  
  try {
    console.log('📦 Inicializando banco de dados...');
    
    // Tabela de números
    await client.query(`
      CREATE TABLE IF NOT EXISTS numeros (
        id SERIAL PRIMARY KEY,
        numero VARCHAR(20) UNIQUE NOT NULL,
        criado_em TIMESTAMP DEFAULT NOW()
      )
    `);
    
    // Tabela de disparados
    await client.query(`
      CREATE TABLE IF NOT EXISTS disparados (
        id SERIAL PRIMARY KEY,
        numero VARCHAR(20) NOT NULL,
        status VARCHAR(20) NOT NULL,
        erro TEXT,
        timestamp TIMESTAMP DEFAULT NOW()
      )
    `);
    
    // Tabela de configuração (1 linha só)
    await client.query(`
      CREATE TABLE IF NOT EXISTS config (
        id INTEGER PRIMARY KEY DEFAULT 1,
        mensagem TEXT,
        enviar_imagens BOOLEAN DEFAULT true,
        quantidade_total INTEGER DEFAULT 1000,
        intervalo_tipo VARCHAR(20) DEFAULT 'aleatorio',
        intervalo_min INTEGER DEFAULT 30,
        intervalo_max INTEGER DEFAULT 60,
        duracao_horas INTEGER DEFAULT 8,
        horario_inicio VARCHAR(5) DEFAULT '09:00',
        horario_fim VARCHAR(5) DEFAULT '18:00',
        pausar_fim_semana BOOLEAN DEFAULT true,
        atualizado_em TIMESTAMP DEFAULT NOW()
      )
    `);
    
    // Insere config padrão se não existir
    await client.query(`
      INSERT INTO config (id) 
      VALUES (1) 
      ON CONFLICT (id) DO NOTHING
    `);
    
    // Tabela de mídia (URLs do Cloudinary)
    await client.query(`
      CREATE TABLE IF NOT EXISTS media (
        id SERIAL PRIMARY KEY,
        url TEXT NOT NULL,
        tipo VARCHAR(10) NOT NULL,
        criado_em TIMESTAMP DEFAULT NOW()
      )
    `);
    
    console.log('✅ Banco de dados inicializado!');
    
  } catch (err) {
    console.error('❌ Erro ao inicializar DB:', err);
    throw err;
  } finally {
    client.release();
  }
}

// NÚMEROS
async function getNumeros() {
  const result = await pool.query('SELECT numero FROM numeros ORDER BY id');
  return result.rows.map(r => r.numero);
}

async function addNumeros(numeros) {
  const client = await pool.connect();
  let adicionados = 0;
  
  try {
    for (const numero of numeros) {
      try {
        await client.query('INSERT INTO numeros (numero) VALUES ($1) ON CONFLICT DO NOTHING', [numero]);
        adicionados++;
      } catch {}
    }
  } finally {
    client.release();
  }
  
  return adicionados;
}

async function limparNumeros() {
  await pool.query('DELETE FROM numeros');
  await pool.query('DELETE FROM disparados');
}

// DISPARADOS
async function getDisparados() {
  const result = await pool.query('SELECT numero, status, erro, timestamp FROM disparados ORDER BY id DESC');
  const obj = {};
  result.rows.forEach(row => {
    obj[row.numero] = {
      status: row.status,
      erro: row.erro,
      timestamp: row.timestamp
    };
  });
  return obj;
}

async function addDisparado(numero, status, erro = null) {
  await pool.query(
    'INSERT INTO disparados (numero, status, erro) VALUES ($1, $2, $3)',
    [numero, status, erro]
  );
}

// CONFIG
async function getConfig() {
  const result = await pool.query('SELECT * FROM config WHERE id = 1');
  return result.rows[0] || {};
}

async function setConfig(config) {
  await pool.query(`
    UPDATE config SET
      mensagem = $1,
      enviar_imagens = $2,
      quantidade_total = $3,
      intervalo_tipo = $4,
      intervalo_min = $5,
      intervalo_max = $6,
      duracao_horas = $7,
      horario_inicio = $8,
      horario_fim = $9,
      pausar_fim_semana = $10,
      atualizado_em = NOW()
    WHERE id = 1
  `, [
    config.mensagem,
    config.enviar_imagens,
    config.quantidade_total,
    config.intervalo_tipo,
    config.intervalo_min,
    config.intervalo_max,
    config.duracao_horas,
    config.horario_inicio,
    config.horario_fim,
    config.pausar_fim_semana
  ]);
}

// MÍDIA
async function getMedia() {
  const result = await pool.query('SELECT url, tipo FROM media ORDER BY id');
  const imagens = result.rows.filter(r => r.tipo === 'imagem').map(r => r.url);
  const videos = result.rows.filter(r => r.tipo === 'video').map(r => r.url);
  return { imagens, videos };
}

async function addMedia(urls, tipo) {
  const client = await pool.connect();
  try {
    for (const url of urls) {
      await client.query('INSERT INTO media (url, tipo) VALUES ($1, $2)', [url, tipo]);
    }
  } finally {
    client.release();
  }
}

async function deleteMedia(url) {
  await pool.query('DELETE FROM media WHERE url LIKE $1', [`%${url}%`]);
}

module.exports = {
  inicializarDB,
  getNumeros,
  addNumeros,
  limparNumeros,
  getDisparados,
  addDisparado,
  getConfig,
  setConfig,
  getMedia,
  addMedia,
  deleteMedia,
  pool
};
