/**
 * Frontend - Sistema de Disparo WhatsApp v3.0
 */

// ─── Estado Global ───────────────────────────────────────────────────────────

const state = {
  currentPage: 'dashboard',
  chart: null,
  numeros: [],
  disparados: {},
  config: {},
  paginaAtual: 1,
  itensPorPagina: 50,
};

// ─── Inicialização ───────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  inicializarNavegacao();
  inicializarChart();
  inicializarEventos();
  carregarStatus();
  
  // Atualizar status a cada 2 segundos
  setInterval(carregarStatus, 2000);
  
  // Atualizar logs a cada 3 segundos
  setInterval(carregarLogs, 3000);
});

// ─── Navegação Entre Páginas ────────────────────────────────────────────────

function inicializarNavegacao() {
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const page = item.dataset.page;
      navegarPara(page);
    });
  });
}

function navegarPara(page) {
  // Atualizar nav
  document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
  document.querySelector(`[data-page="${page}"]`).classList.add('active');
  
  // Atualizar páginas
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById(`page-${page}`).classList.add('active');
  
  state.currentPage = page;
  
  // Carregar dados da página
  if (page === 'numeros') carregarNumeros();
  if (page === 'media') carregarMedia();
  if (page === 'config') carregarConfig();
  if (page === 'logs') carregarLogs();
}

// ─── Chart.js ────────────────────────────────────────────────────────────────

function inicializarChart() {
  const ctx = document.getElementById('chartDisparos').getContext('2d');
  state.chart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: ['Enviados', 'Pendentes', 'Erros'],
      datasets: [{
        data: [0, 0, 0],
        backgroundColor: ['#00C851', '#FFB300', '#FF4444'],
        borderWidth: 0,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'bottom' }
      }
    }
  });
}

function atualizarChart(enviados, pendentes, erros) {
  state.chart.data.datasets[0].data = [enviados, pendentes, erros];
  state.chart.update();
}

// ─── Status Geral ────────────────────────────────────────────────────────────

async function carregarStatus() {
  try {
    const res = await fetch('/api/status');
    const data = await res.json();
    
    // Atualizar status WhatsApp
    const dot = document.getElementById('statusDot');
    const text = document.getElementById('statusText');
    dot.className = `status-dot ${data.whatsapp.status}`;
    
    if (data.whatsapp.status === 'connected') {
      text.textContent = `Conectado: ${data.whatsapp.numero || 'N/A'}`;
    } else if (data.whatsapp.status === 'qr') {
      text.textContent = 'Escaneie QR Code';
      mostrarQR();
    } else {
      text.textContent = 'Desconectado';
    }
    
    // Atualizar estatísticas
    document.getElementById('statTotal').textContent = data.estatisticas.total;
    document.getElementById('statEnviados').textContent = data.estatisticas.enviados;
    document.getElementById('statPendentes').textContent = data.estatisticas.pendentes;
    document.getElementById('statErros').textContent = data.estatisticas.erros;
    
    // Atualizar chart
    atualizarChart(
      data.estatisticas.enviados,
      data.estatisticas.pendentes,
      data.estatisticas.erros
    );
    
    // Atualizar botões de campanha
    const btnIniciar = document.getElementById('btnIniciar');
    const btnPausar = document.getElementById('btnPausar');
    const btnParar = document.getElementById('btnParar');
    const btnPular = document.getElementById('btnPular');
    const statusCampanha = document.getElementById('campaignStatus');
    
    if (data.campanha.ativa) {
      btnIniciar.disabled = true;
      btnPausar.disabled = false;
      btnParar.disabled = false;
      btnPular.disabled = false;
      
      if (data.campanha.pausada) {
        btnPausar.textContent = '▶️ RETOMAR';
        statusCampanha.innerHTML = '<strong>⏸️ Campanha PAUSADA</strong>';
      } else {
        btnPausar.textContent = '⏸️ PAUSAR';
        statusCampanha.innerHTML = `<strong>🚀 Campanha ATIVA</strong><br>Iniciada em: ${new Date(data.campanha.iniciada_em).toLocaleString()}`;
      }
    } else {
      btnIniciar.disabled = false;
      btnPausar.disabled = true;
      btnParar.disabled = true;
      btnPular.disabled = true;
      statusCampanha.innerHTML = '<em>Nenhuma campanha ativa</em>';
    }
    
  } catch (err) {
    console.error('Erro ao carregar status:', err);
  }
}

// ─── Modal QR Code ───────────────────────────────────────────────────────────

async function mostrarQR() {
  try {
    const res = await fetch('/api/whatsapp/qr');
    const data = await res.json();
    
    if (data.disponivel && data.qr) {
      document.getElementById('qrImage').src = data.qr;
      document.getElementById('modalQR').classList.add('active');
    }
  } catch (err) {
    console.error('Erro ao carregar QR:', err);
  }
}

function closeModal() {
  document.getElementById('modalQR').classList.remove('active');
}

// ─── Eventos ─────────────────────────────────────────────────────────────────

function inicializarEventos() {
  // WhatsApp
  document.getElementById('btnDesconectar').addEventListener('click', desconectarWhatsApp);
  
  // Campanha
  document.getElementById('btnIniciar').addEventListener('click', iniciarCampanha);
  document.getElementById('btnPausar').addEventListener('click', pausarCampanha);
  document.getElementById('btnParar').addEventListener('click', pararCampanha);
  document.getElementById('btnPular').addEventListener('click', pularNumero);
  
  // Números
  document.getElementById('uploadCSV').addEventListener('change', uploadCSV);
  document.getElementById('searchNumeros').addEventListener('input', filtrarNumeros);
  document.getElementById('btnLimparNumeros').addEventListener('click', limparNumeros);
  
  // Mídia
  document.getElementById('uploadMedia').addEventListener('change', uploadMedia);
  inicializarDropzone();
  
  // Config
  document.getElementById('btnSalvarConfig').addEventListener('click', salvarConfig);
  
  // Logs
  document.getElementById('btnLimparLogs').addEventListener('click', limparLogs);
}

// ─── WhatsApp ────────────────────────────────────────────────────────────────

async function desconectarWhatsApp() {
  if (!confirm('Desconectar WhatsApp?')) return;
  
  try {
    const res = await fetch('/api/whatsapp/desconectar', { method: 'POST' });
    const data = await res.json();
    
    if (data.ok) {
      alert('✅ WhatsApp desconectado');
    } else {
      alert('❌ Erro: ' + data.erro);
    }
  } catch (err) {
    alert('❌ Erro: ' + err.message);
  }
}

// ─── Campanha ────────────────────────────────────────────────────────────────

async function iniciarCampanha() {
  if (!confirm('Iniciar campanha de disparo?')) return;
  
  try {
    const res = await fetch('/api/disparo/iniciar', { method: 'POST' });
    const data = await res.json();
    
    if (data.ok) {
      alert('✅ Campanha iniciada!');
    } else {
      alert('❌ Erro: ' + data.erro);
    }
  } catch (err) {
    alert('❌ Erro: ' + err.message);
  }
}

async function pausarCampanha() {
  try {
    const res = await fetch('/api/disparo/pausar', { method: 'POST' });
    const data = await res.json();
    
    if (data.ok) {
      alert(data.pausada ? '⏸️ Campanha pausada' : '▶️ Campanha retomada');
    }
  } catch (err) {
    alert('❌ Erro: ' + err.message);
  }
}

async function pararCampanha() {
  if (!confirm('Parar campanha? Não poderá ser retomada.')) return;
  
  try {
    const res = await fetch('/api/disparo/parar', { method: 'POST' });
    const data = await res.json();
    
    if (data.ok) {
      alert('⏹️ Campanha parada');
    }
  } catch (err) {
    alert('❌ Erro: ' + err.message);
  }
}

async function pularNumero() {
  try {
    const res = await fetch('/api/disparo/pular', { method: 'POST' });
    const data = await res.json();
    
    if (data.ok) {
      console.log('⏭️ Número pulado');
    }
  } catch (err) {
    console.error('Erro ao pular:', err);
  }
}

// ─── Logs ────────────────────────────────────────────────────────────────────

async function carregarLogs() {
  if (state.currentPage !== 'logs') return;
  
  try {
    const res = await fetch('/api/logs?limit=100');
    const logs = await res.json();
    
    const container = document.getElementById('logsContainer');
    
    if (logs.length === 0) {
      container.innerHTML = '<div class="empty-state">Nenhum log ainda</div>';
      return;
    }
    
    container.innerHTML = logs.map(log => `
      <div class="log-entry ${log.tipo}">
        <span class="timestamp">[${new Date(log.timestamp).toLocaleTimeString()}]</span>
        <span class="message">${log.mensagem}</span>
      </div>
    `).join('');
    
  } catch (err) {
    console.error('Erro ao carregar logs:', err);
  }
}

function limparLogs() {
  document.getElementById('logsContainer').innerHTML = '<div class="empty-state">Logs limpos</div>';
}

// ─── CONTINUAÇÃO NO PRÓXIMO ARQUIVO (parte 2) ────────────────────────────────
// (Funções de números, mídia e config)

// ─── Gestão de Números ───────────────────────────────────────────────────────

async function carregarNumeros() {
  try {
    const res = await fetch('/api/numeros');
    const data = await res.json();
    state.numeros = data.numeros || [];
    state.disparados = data.disparados || {};
    renderizarTabelaNumeros();
  } catch (err) {
    console.error('Erro ao carregar números:', err);
  }
}

function renderizarTabelaNumeros() {
  const tbody = document.getElementById('numerosTable');
  const inicio = (state.paginaAtual - 1) * state.itensPorPagina;
  const fim = inicio + state.itensPorPagina;
  const numerosPagina = state.numeros.slice(inicio, fim);
  
  if (numerosPagina.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" class="empty-state">Nenhum número cadastrado</td></tr>';
    return;
  }
  
  tbody.innerHTML = numerosPagina.map((num, idx) => {
    const disp = state.disparados[num];
    const status = disp ? (disp.status === 'enviado' ? '✅ Enviado' : '❌ Erro') : '⏳ Pendente';
    const data = disp ? new Date(disp.timestamp).toLocaleString() : '-';
    
    return `
      <tr>
        <td>${inicio + idx + 1}</td>
        <td>${num}</td>
        <td>${status}</td>
        <td>${data}</td>
      </tr>
    `;
  }).join('');
  
  renderizarPaginacao();
}

function renderizarPaginacao() {
  const totalPaginas = Math.ceil(state.numeros.length / state.itensPorPagina);
  const container = document.getElementById('numerosPagination');
  
  if (totalPaginas <= 1) {
    container.innerHTML = '';
    return;
  }
  
  let html = '';
  
  if (state.paginaAtual > 1) {
    html += `<button onclick="mudarPagina(${state.paginaAtual - 1})">‹ Anterior</button>`;
  }
  
  for (let i = 1; i <= Math.min(totalPaginas, 5); i++) {
    const active = i === state.paginaAtual ? 'active' : '';
    html += `<button class="${active}" onclick="mudarPagina(${i})">${i}</button>`;
  }
  
  if (state.paginaAtual < totalPaginas) {
    html += `<button onclick="mudarPagina(${state.paginaAtual + 1})">Próxima ›</button>`;
  }
  
  container.innerHTML = html;
}

function mudarPagina(pagina) {
  state.paginaAtual = pagina;
  renderizarTabelaNumeros();
}

function filtrarNumeros() {
  const busca = document.getElementById('searchNumeros').value.toLowerCase();
  if (!busca) {
    carregarNumeros();
    return;
  }
  
  state.numeros = state.numeros.filter(n => n.includes(busca));
  state.paginaAtual = 1;
  renderizarTabelaNumeros();
}

async function uploadCSV(e) {
  const file = e.target.files[0];
  if (!file) return;
  
  const formData = new FormData();
  formData.append('csv', file);
  
  try {
    const res = await fetch('/api/numeros/upload', {
      method: 'POST',
      body: formData
    });
    
    const data = await res.json();
    
    if (data.ok) {
      alert(`✅ ${data.adicionados} números adicionados!`);
      carregarNumeros();
    } else {
      alert('❌ Erro: ' + data.erro);
    }
  } catch (err) {
    alert('❌ Erro: ' + err.message);
  }
  
  e.target.value = '';
}

async function limparNumeros() {
  if (!confirm('Excluir TODOS os números? Esta ação não pode ser desfeita!')) return;
  
  try {
    const res = await fetch('/api/numeros/limpar', { method: 'DELETE' });
    const data = await res.json();
    
    if (data.ok) {
      alert('✅ Números excluídos');
      carregarNumeros();
    }
  } catch (err) {
    alert('❌ Erro: ' + err.message);
  }
}

// ─── Gestão de Mídia ─────────────────────────────────────────────────────────

async function carregarMedia() {
  try {
    const res = await fetch('/api/media');
    const data = await res.json();
    
    const grid = document.getElementById('mediaGrid');
    
    const totalArquivos = (data.imagens?.length || 0) + (data.videos?.length || 0);
    
    if (totalArquivos === 0) {
      grid.innerHTML = '<div class="empty-state">Nenhuma mídia carregada</div>';
      return;
    }
    
    let html = '';
    
    // Renderiza imagens
    if (data.imagens && data.imagens.length > 0) {
      html += data.imagens.map((img, idx) => `
        <div class="media-item">
          <img src="/media/${img}" alt="Imagem ${idx + 1}">
          <div class="media-label">🖼️ ${img}</div>
          <button class="delete-btn" onclick="deletarImagem('${img}')">×</button>
        </div>
      `).join('');
    }
    
    // Renderiza vídeos
    if (data.videos && data.videos.length > 0) {
      html += data.videos.map((video, idx) => `
        <div class="media-item">
          <video src="/media/${video}" controls style="max-width: 100%; height: auto;"></video>
          <div class="media-label">🎥 ${video}</div>
          <button class="delete-btn" onclick="deletarImagem('${video}')">×</button>
        </div>
      `).join('');
    }
    
    grid.innerHTML = html;
    
  } catch (err) {
    console.error('Erro ao carregar mídia:', err);
  }
}

async function uploadMedia(e) {
  const files = Array.from(e.target.files);
  
  if (files.length > 10) {
    alert('❌ Máximo de 10 arquivos (imagens + vídeos)');
    return;
  }
  
  // Validação de tamanho (16MB por arquivo)
  const maxSize = 16 * 1024 * 1024;
  for (const file of files) {
    if (file.size > maxSize) {
      alert(`❌ Arquivo "${file.name}" excede 16MB`);
      return;
    }
  }
  
  const formData = new FormData();
  files.forEach(file => formData.append('imagens', file));
  
  try {
    const res = await fetch('/api/media/upload', {
      method: 'POST',
      body: formData
    });
    
    const data = await res.json();
    
    if (data.ok) {
      alert(`✅ ${data.imagens} imagens e ${data.videos} vídeos enviados!`);
      carregarMedia();
    } else {
      alert('❌ Erro: ' + data.erro);
    }
  } catch (err) {
    alert('❌ Erro: ' + err.message);
  }
  
  e.target.value = '';
}

async function deletarImagem(nome) {
  if (!confirm('Excluir esta imagem?')) return;
  
  try {
    const res = await fetch(`/api/media/${nome}`, { method: 'DELETE' });
    const data = await res.json();
    
    if (data.ok) {
      carregarMedia();
    }
  } catch (err) {
    alert('❌ Erro: ' + err.message);
  }
}

function inicializarDropzone() {
  const dropzone = document.getElementById('dropzone');
  
  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('dragover');
  });
  
  dropzone.addEventListener('dragleave', () => {
    dropzone.classList.remove('dragover');
  });
  
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    
    const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith('image/'));
    
    if (files.length > 5) {
      alert('❌ Máximo de 5 imagens');
      return;
    }
    
    const input = document.getElementById('uploadMedia');
    const dataTransfer = new DataTransfer();
    files.forEach(file => dataTransfer.items.add(file));
    input.files = dataTransfer.files;
    
    uploadMedia({ target: input });
  });
}

// ─── Configuração ────────────────────────────────────────────────────────────

async function carregarConfig() {
  try {
    const res = await fetch('/api/disparo/config');
    const data = await res.json();
    
    if (data.ok && data.config) {
      const cfg = data.config;
      document.getElementById('configMensagem').value = cfg.mensagem || '';
      document.getElementById('configEnviarImagens').checked = cfg.enviar_imagens !== false;
      document.getElementById('configQuantidade').value = cfg.quantidade_total || 1000;
      document.getElementById('configIntervaloFixo').value = cfg.intervalo_min || 45;
      document.getElementById('configDuracao').value = cfg.duracao_horas || 8;
      document.getElementById('configHoraInicio').value = cfg.horario_inicio || '09:00';
      document.getElementById('configHoraFim').value = cfg.horario_fim || '18:00';
      document.getElementById('configPausarFimSemana').checked = cfg.pausar_fim_semana !== false;
      
      if (cfg.intervalo_tipo === 'fixo') {
        document.querySelector('input[name="intervalo"][value="fixo"]').checked = true;
      }
    }
  } catch (err) {
    console.error('Erro ao carregar config:', err);
  }
}

async function salvarConfig() {
  const config = {
    mensagem: document.getElementById('configMensagem').value,
    enviar_imagens: document.getElementById('configEnviarImagens').checked,
    quantidade_total: parseInt(document.getElementById('configQuantidade').value),
    intervalo_tipo: document.querySelector('input[name="intervalo"]:checked').value,
    intervalo_min: 30,
    intervalo_max: 60,
    duracao_horas: parseInt(document.getElementById('configDuracao').value),
    horario_inicio: document.getElementById('configHoraInicio').value,
    horario_fim: document.getElementById('configHoraFim').value,
    pausar_fim_semana: document.getElementById('configPausarFimSemana').checked,
  };
  
  if (config.intervalo_tipo === 'fixo') {
    const fixo = parseInt(document.getElementById('configIntervaloFixo').value);
    config.intervalo_min = fixo;
    config.intervalo_max = fixo;
  }
  
  try {
    const res = await fetch('/api/disparo/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(config)
    });
    
    const data = await res.json();
    
    if (data.ok) {
      alert('✅ Configuração salva!');
    } else {
      alert('❌ Erro: ' + data.erro);
    }
  } catch (err) {
    alert('❌ Erro: ' + err.message);
  }
}
