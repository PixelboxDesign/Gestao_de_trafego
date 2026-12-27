/**
 * Frontend - Sistema de Disparo WhatsApp v3.0
 */

// ─── Estado Global ───────────────────────────────────────────────────────────

const state = {
  currentPage: 'dashboard', // Página inicial
  chart: null,
  numeros: [],
  disparados: {},
  config: {},
  paginaAtual: 1,
  itensPorPagina: 50,
};

// ─── Inicialização ───────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  console.log('[INIT] ═══════════════════════════════════════════');
  console.log('[INIT] 🚀 Inicializando aplicação...');
  console.log('[INIT] ═══════════════════════════════════════════');
  
  inicializarNavegacao();
  inicializarChart();
  inicializarEventos();
  carregarStatus();
  carregarConfig(); // Carrega config (inclusive filtro de DDD da aba Campanha)

  // Detecta qual página está ativa no carregamento
  const paginaAtiva = document.querySelector('.page.active');
  if (paginaAtiva) {
    const pageId = paginaAtiva.id.replace('page-', '');
    console.log('[INIT] 📍 Página ativa no carregamento:', pageId);
    state.currentPage = pageId;
    
    // Se for a página de conexão, inicializa ela
    if (pageId === 'conexao') {
      console.log('[INIT] 🔄 Inicializando página de Conexão...');
      addConnectionLog('info', '🔍 Sistema iniciado - Verificando status...');
      setTimeout(() => verificarStatusWhatsApp(), 500);
    }
  }
  
  // ═════════════════════════════════════════════════════════════
  // ⚡ POLLING GLOBAL - Configurado para evitar múltiplos loops
  // ═════════════════════════════════════════════════════════════
  
  // Atualizar status do header a cada 5 segundos (reduzido de 2s)
  setInterval(carregarStatus, 5000);
  
  // Atualizar logs a cada 5 segundos (reduzido de 3s)
  setInterval(() => {
    carregarLogs(); // Logs da aba Campanha
    carregarLogsTeste(); // Logs da aba Teste
  }, 5000);
  
  console.log('[INIT] ✅ Inicialização completa');
  console.log('[INIT] ⚡ Polling configurado: carregarStatus (5s), carregarLogs + carregarLogsTeste (5s)');
  console.log('[INIT] ⚡ Polling da aba Conexão é gerenciado pela função navegarPara()');
});

// ─── Navegação Entre Páginas ────────────────────────────────────────────────

function inicializarNavegacao() {
  document.querySelectorAll('.nav-item:not(.btn-dashboard)').forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const page = item.dataset.page;
      navegarPara(page);
    });
  });
  
  // Botão Dashboard
  const btnDashboard = document.getElementById('btnAbrirDashboard');
  if (btnDashboard) {
    btnDashboard.addEventListener('click', () => {
      navegarPara('dashboard');
    });
  }
}

function navegarPara(page) {
  // Atualizar nav
  document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
  const navItem = document.querySelector(`[data-page="${page}"]`);
  if (navItem) navItem.classList.add('active');
  
  // Atualizar páginas
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById(`page-${page}`).classList.add('active');
  
  state.currentPage = page;
  
  // Carregar dados da página
  if (page === 'dashboard') carregarDashboard(); // Adiciona dashboard
  if (page === 'numeros') carregarNumeros();
  if (page === 'media') carregarMedia();
  if (page === 'config') carregarConfig();
  if (page === 'logs') carregarLogs();
  if (page === 'teste') {
    carregarNumerosParaTeste();
    carregarMidiaParaTeste();
    carregarLogsTeste(); // Nova função
  }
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
      maintainAspectRatio: true,
      aspectRatio: 2,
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
      // NÃO chama mostrarQR() - isso abre o modal!
      // O QR deve aparecer na aba Conexão através do verificarStatusWhatsApp()
    } else {
      text.textContent = 'Desconectado';
    }
    
    // ═══ ATUALIZAR ESTATÍSTICAS COMPLETAS ═══
    const stats = data.estatisticas;
    const campanha = data.campanha;
    
    // Cards principais com percentuais
    document.getElementById('statTotal').textContent = stats.total;
    document.getElementById('statEnviados').textContent = stats.enviados;
    document.getElementById('statPendentes').textContent = stats.pendentes;
    document.getElementById('statErros').textContent = stats.erros;
    
    // Calcular percentuais
    const percEnviados = stats.total > 0 ? ((stats.enviados / stats.total) * 100).toFixed(1) : 0;
    const percPendentes = stats.total > 0 ? ((stats.pendentes / stats.total) * 100).toFixed(1) : 0;
    const percErros = stats.total > 0 ? ((stats.erros / stats.total) * 100).toFixed(1) : 0;
    
    document.getElementById('statEnviadosPercent').textContent = `${percEnviados}%`;
    document.getElementById('statPendentesPercent').textContent = `${percPendentes}%`;
    document.getElementById('statErrosPercent').textContent = `${percErros}%`;
    
    // Badges de status
    document.getElementById('badgeCampanha').textContent = campanha.ativa ? (campanha.pausada ? 'Pausada' : 'Ativa') : 'Inativa';
    document.getElementById('badgeSucesso').textContent = `${percEnviados}%`;
    document.getElementById('badgeErro').textContent = `${percErros}%`;
    
    // Tempo decorrido
    if (campanha.ativa && campanha.iniciada_em) {
      const inicio = new Date(campanha.iniciada_em);
      const agora = new Date();
      const diff = Math.floor((agora - inicio) / 1000); // segundos
      
      const horas = Math.floor(diff / 3600);
      const minutos = Math.floor((diff % 3600) / 60);
      const segundos = diff % 60;
      
      document.getElementById('badgeTempo').textContent = 
        `${String(horas).padStart(2, '0')}:${String(minutos).padStart(2, '0')}:${String(segundos).padStart(2, '0')}`;
      
      // ═══ CÁLCULOS DE VELOCIDADE ═══
      if (stats.enviados > 0 && diff > 0) {
        // Mensagens por hora
        const msgPorHora = Math.round((stats.enviados / diff) * 3600);
        document.getElementById('velocityHora').textContent = msgPorHora;
        
        // Mensagens por minuto
        const msgPorMinuto = ((stats.enviados / diff) * 60).toFixed(1);
        document.getElementById('velocityMinuto').textContent = msgPorMinuto;
        
        // Mensagens por segundo
        const msgPorSegundo = (stats.enviados / diff).toFixed(2);
        document.getElementById('velocitySegundo').textContent = msgPorSegundo;
        
        // Tempo médio por mensagem
        const tempoMedio = Math.round(diff / stats.enviados);
        if (tempoMedio >= 60) {
          const min = Math.floor(tempoMedio / 60);
          const seg = tempoMedio % 60;
          document.getElementById('velocityMedia').textContent = `${min}m ${seg}s`;
        } else {
          document.getElementById('velocityMedia').textContent = `${tempoMedio}s`;
        }
      } else {
        // Sem dados ainda
        document.getElementById('velocityHora').textContent = '0';
        document.getElementById('velocityMinuto').textContent = '0';
        document.getElementById('velocitySegundo').textContent = '0.0';
        document.getElementById('velocityMedia').textContent = '0s';
      }
    } else {
      // Campanha inativa
      document.getElementById('badgeTempo').textContent = '00:00:00';
      document.getElementById('velocityHora').textContent = '0';
      document.getElementById('velocityMinuto').textContent = '0';
      document.getElementById('velocitySegundo').textContent = '0.0';
      document.getElementById('velocityMedia').textContent = '0s';
    }
    
    // Atualizar chart
    atualizarChart(
      data.estatisticas.enviados,
      data.estatisticas.pendentes,
      data.estatisticas.erros
    );
    
    // 🔄 NOVO: Atualizar informações de sessões no dashboard
    if (data.sessoes) {
      const sessoesInfo = data.sessoes;
      
      // Atualiza badge de campanha para incluir info de sessões se houver múltiplas
      if (sessoesInfo.total > 1) {
        const badgeCampanha = document.getElementById('badgeCampanha');
        const statusAtual = campanha.ativa ? (campanha.pausada ? 'Pausada' : 'Ativa') : 'Inativa';
        badgeCampanha.textContent = `${statusAtual} (${sessoesInfo.conectadas}/${sessoesInfo.total} 📱)`;
      }
      
      // Carrega cards de sessões no dashboard
      carregarSessoesDashboard();
    }
    
    // Atualizar botões de campanha (Dashboard)
    const btnIniciar = document.getElementById('btnIniciar');
    const btnPausar = document.getElementById('btnPausar');
    const btnParar = document.getElementById('btnParar');
    const btnPular = document.getElementById('btnPular');
    const statusCampanha = document.getElementById('campaignStatus');
    
    // Atualizar botões de campanha (Aba Logs)
    const btnIniciarLogs = document.getElementById('btnIniciarLogs');
    const btnPausarLogs = document.getElementById('btnPausarLogs');
    const btnPararLogs = document.getElementById('btnPararLogs');
    const statusCampanhaLogs = document.getElementById('campaignStatusLogs');
    
    if (data.campanha.ativa) {
      // Dashboard
      btnIniciar.disabled = true;
      btnPausar.disabled = false;
      btnParar.disabled = false;
      btnPular.disabled = false;
      
      // Logs
      btnIniciarLogs.disabled = true;
      btnPausarLogs.disabled = false;
      btnPararLogs.disabled = false;
      
      if (data.campanha.pausada) {
        btnPausar.textContent = '▶️ RETOMAR';
        btnPausarLogs.textContent = '▶️ RETOMAR';
        statusCampanha.innerHTML = '<strong>⏸️ Campanha PAUSADA</strong>';
        statusCampanhaLogs.innerHTML = '<strong>⏸️ Campanha PAUSADA</strong>';
      } else {
        btnPausar.textContent = '⏸️ PAUSAR';
        btnPausarLogs.textContent = '⏸️ PAUSAR';
        const statusHTML = `<strong>🚀 Campanha ATIVA</strong><br>Iniciada em: ${new Date(data.campanha.iniciada_em).toLocaleString()}`;
        statusCampanha.innerHTML = statusHTML;
        statusCampanhaLogs.innerHTML = statusHTML;
      }
    } else {
      // Dashboard
      btnIniciar.disabled = false;
      btnPausar.disabled = true;
      btnParar.disabled = true;
      btnPular.disabled = true;
      statusCampanha.innerHTML = '<em>Nenhuma campanha ativa</em>';
      
      // Logs
      btnIniciarLogs.disabled = false;
      btnPausarLogs.disabled = true;
      btnPararLogs.disabled = true;
      statusCampanhaLogs.innerHTML = '<em>Nenhuma campanha ativa. Configure os parâmetros na aba "Configurar" antes de iniciar.</em>';
    }
    
  } catch (err) {
    console.error('Erro ao carregar status:', err);
  }
}

// ─── Modal QR Code (DESABILITADO - QR deve aparecer na aba Conexão) ────────

// FUNÇÃO REMOVIDA: mostrarQR() abria modal, agora QR aparece direto na aba Conexão
// Se precisar voltar o modal, descomente o código abaixo

// async function mostrarQR() {
//   try {
//     const res = await fetch('/api/whatsapp/qr');
//     const data = await res.json();
//     
//     if (data.disponivel && data.qr) {
//       document.getElementById('qrImage').src = data.qr;
//       document.getElementById('modalQR').classList.add('active');
//     }
//   } catch (err) {
//     console.error('Erro ao carregar QR:', err);
//   }
// }

function closeModal() {
  document.getElementById('modalQR').classList.remove('active');
}

// ─── Eventos ─────────────────────────────────────────────────────────────────

function inicializarEventos() {
  // WhatsApp
  document.getElementById('btnDesconectar').addEventListener('click', desconectarWhatsApp);
  
  // Conexão Page - Event Listeners
  const btnReconectar = document.getElementById('btnReconectar');
  const btnDesconectarPagina = document.getElementById('btnDesconectarPagina');
  const btnTentarNovamente = document.getElementById('btnTentarNovamente');
  const btnLimparSessao = document.getElementById('btnLimparSessao');
  const btnQRTeste = document.getElementById('btnQRTeste');
  
  if (btnReconectar) btnReconectar.addEventListener('click', reconectarWhatsApp);
  if (btnDesconectarPagina) btnDesconectarPagina.addEventListener('click', desconectarWhatsAppPagina);
  if (btnTentarNovamente) btnTentarNovamente.addEventListener('click', reconectarWhatsApp);
  if (btnLimparSessao) btnLimparSessao.addEventListener('click', limparSessaoWhatsApp);
  if (btnQRTeste) btnQRTeste.addEventListener('click', mostrarQRTeste);
  
  // Campanha
  document.getElementById('btnIniciar').addEventListener('click', iniciarCampanha);
  document.getElementById('btnPausar').addEventListener('click', pausarCampanha);
  document.getElementById('btnParar').addEventListener('click', pararCampanha);
  document.getElementById('btnPular').addEventListener('click', pularNumero);
  
  // Botão de resetar ciclo (se existir)
  const btnResetarCiclo = document.getElementById('btnResetarCiclo');
  if (btnResetarCiclo) {
    btnResetarCiclo.addEventListener('click', resetarCiclo);
  }
  
  // Campanha (botões da aba Logs)
  document.getElementById('btnIniciarLogs').addEventListener('click', iniciarCampanha);
  document.getElementById('btnPausarLogs').addEventListener('click', pausarCampanha);
  document.getElementById('btnPararLogs').addEventListener('click', pararCampanha);
  
  // Números
  document.getElementById('uploadCSV').addEventListener('change', uploadCSV);
  document.getElementById('searchNumeros').addEventListener('input', filtrarNumeros);
  document.getElementById('btnLimparNumeros').addEventListener('click', limparNumeros);
  document.getElementById('btnBaixarNumeros').addEventListener('click', baixarNumerosJSON);
  
  // Mídia
  document.getElementById('uploadMedia').addEventListener('change', uploadMedia);
  inicializarDropzone();
  
  // Config
  document.getElementById('btnSalvarConfig').addEventListener('click', salvarConfig);
  document.getElementById('btnConfigRecomendadas').addEventListener('click', aplicarConfigRecomendadas);
  document.getElementById('btnResetarConfig').addEventListener('click', resetarConfig);
  
  // Toggle pausas automáticas
  document.getElementById('configUsarPausas').addEventListener('change', togglePausasAutomaticas);
  
  // Logs
  document.getElementById('btnLimparLogs').addEventListener('click', limparLogs);
  document.getElementById('btnLimparLogsTeste')?.addEventListener('click', limparLogsTeste);
  
  // Filtro por DDD (aba Campanha)
  const inputDDDFiltro = document.getElementById('dddFiltro');
  if (inputDDDFiltro) {
    inputDDDFiltro.addEventListener('input', agendarAtualizacaoDDD);
  }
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

// ─── Filtro por DDD (aba Campanha) ───────────────────────────────────────────

let dddNumerosCache = null; // Cache da lista de números para contar os DDDs
let dddInfoTimer = null;

// Extrai o DDD de um número (aceita 11987654321, 5511987654321, 1138765432)
function extrairDDDNumero(numero) {
  let digitos = String(numero || '').replace(/\D/g, '');
  if (digitos.length >= 12 && digitos.startsWith('55')) {
    digitos = digitos.slice(2);
  }
  return digitos.length >= 10 ? digitos.slice(0, 2) : null;
}

// Lê os DDDs digitados no campo da aba Campanha ("11, 21, 85")
function lerDDDsDoInput() {
  const input = document.getElementById('dddFiltro');
  if (!input) return [];
  
  const vistos = new Set();
  String(input.value).split(/[,;\s]+/).forEach(parte => {
    const ddd = String(parte || '').replace(/\D/g, '');
    if (ddd.length === 2) vistos.add(ddd);
  });
  return Array.from(vistos);
}

function agendarAtualizacaoDDD() {
  clearTimeout(dddInfoTimer);
  dddInfoTimer = setTimeout(atualizarInfoDDD, 400);
}

// Mostra quantos números da base pertencem aos DDDs digitados
async function atualizarInfoDDD() {
  const info = document.getElementById('dddFiltroInfo');
  if (!info) return;
  
  const ddds = lerDDDsDoInput();
  if (ddds.length === 0) {
    info.style.display = 'none';
    info.textContent = '';
    return;
  }
  
  try {
    if (!dddNumerosCache) {
      const res = await fetch('/api/numeros');
      const data = await res.json();
      dddNumerosCache = Array.isArray(data.numeros) ? data.numeros : [];
    }
    
    const contagemPorDDD = {};
    let compativeis = 0;
    dddNumerosCache.forEach(num => {
      const ddd = extrairDDDNumero(num);
      if (ddd && ddds.includes(ddd)) {
        compativeis++;
        contagemPorDDD[ddd] = (contagemPorDDD[ddd] || 0) + 1;
      }
    });
    
    const resumo = ddds.map(d => `${d}: ${contagemPorDDD[d] || 0}`).join(' | ');
    info.textContent = `A campanha enviará apenas para ${compativeis} de ${dddNumerosCache.length} números (${resumo})`;
    info.style.display = 'block';
  } catch (err) {
    console.warn('Não foi possível calcular os números por DDD:', err.message);
  }
}

// ─── Campanha ────────────────────────────────────────────────────────────────

async function iniciarCampanha() {
  const ddds = lerDDDsDoInput();
  const aviso = ddds.length > 0
    ? `\n\n📞 Filtro de DDD ativo: ${ddds.join(', ')}`
    : '\n\n📞 Sem filtro de DDD: a campanha enviará para todos os números.';
  
  if (!confirm('Iniciar campanha de disparo?' + aviso)) return;
  
  try {
    const res = await fetch('/api/disparo/iniciar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ddds })
    });
    const data = await res.json();
    
    if (data.ok) {
      let msg = '✅ Campanha iniciada!';
      if (Array.isArray(data.ddd_filtro) && data.ddd_filtro.length > 0) {
        msg += `\n\n📞 Filtro por DDD: ${data.ddd_filtro.join(', ')} (${data.numeros_no_filtro} números elegíveis)`;
      } else {
        msg += '\n\n📞 Sem filtro de DDD: todos os números serão usados';
      }
      alert(msg);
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

async function resetarCiclo() {
  if (!confirm('⚠️ RESETAR CICLO?\n\nTodos os números serão marcados como PENDENTE e o ciclo recomeçará do zero.\n\nContinuar?')) return;
  
  try {
    const res = await fetch('/api/disparo/resetar-ciclo', { method: 'POST' });
    const data = await res.json();
    
    if (data.ok) {
      alert(`✅ Ciclo resetado - ${data.resetados} números marcados como pendente`);
      await carregarDashboard();
      await carregarNumeros(); // Atualiza tabela
    } else {
      alert('❌ Erro: ' + data.erro);
    }
  } catch (err) {
    alert('❌ Erro: ' + err.message);
  }
}

// ─── Logs ────────────────────────────────────────────────────────────────────

async function carregarLogs() {
  if (state.currentPage !== 'logs') return;
  await carregarLogsGeral('logsContainer', null); // Sem filtro, todos os logs
}

async function carregarLogsTeste() {
  if (state.currentPage !== 'teste') return;
  await carregarLogsGeral('logsContainerTeste', 'teste'); // Filtro: apenas logs de teste
}

async function carregarLogsGeral(containerId, filtro = null) {
  try {
    // Busca logs do Render (backend)
    const resRender = await fetch('/api/logs?limit=100');
    const logsRender = await resRender.json();
    
    // Busca logs do WhatsApp Local (via ngrok)
    let logsWhatsApp = [];
    try {
      const statusRes = await fetch('/api/status');
      const statusData = await statusRes.json();
      
      if (statusData.whatsappApiUrl) {
        const resWhatsApp = await fetch(`${statusData.whatsappApiUrl}/api/logs?limit=100`);
        logsWhatsApp = await resWhatsApp.json();
      }
    } catch (errWhatsApp) {
      console.warn('Não foi possível buscar logs do WhatsApp Local:', errWhatsApp.message);
    }
    
    // Combina logs
    let todosLogs = [...logsRender, ...logsWhatsApp];
    
    // Aplica filtro se necessário
    if (filtro === 'teste') {
      todosLogs = todosLogs.filter(log => 
        log.mensagem.toLowerCase().includes('teste') ||
        log.tipo === 'teste' ||
        log.categoria === 'teste'
      );
    }
    
    // Ordena por timestamp (mais recente primeiro)
    todosLogs = todosLogs
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, 100);
    
    const container = document.getElementById(containerId);
    
    if (!container) {
      console.warn(`Container ${containerId} não encontrado`);
      return;
    }
    
    if (todosLogs.length === 0) {
      const mensagemVazia = filtro === 'teste' 
        ? 'Nenhum log de teste ainda' 
        : 'Nenhum log ainda';
      container.innerHTML = `<div class="empty-state">${mensagemVazia}</div>`;
      return;
    }
    
    container.innerHTML = todosLogs.map(log => {
      const origem = log.origem === 'whatsapp-local' 
        ? '<span class="badge badge-whatsapp">WhatsApp</span>' 
        : '<span class="badge badge-render">Render</span>';
      
      return `
        <div class="log-entry ${log.tipo}">
          <span class="timestamp">[${new Date(log.timestamp).toLocaleTimeString()}]</span>
          ${origem}
          <span class="message">${log.mensagem}</span>
        </div>
      `;
    }).join('');
    
  } catch (err) {
    console.error('Erro ao carregar logs:', err);
  }
}

function limparLogs() {
  document.getElementById('logsContainer').innerHTML = '<div class="empty-state">Logs limpos</div>';
}

function limparLogsTeste() {
  document.getElementById('logsContainerTeste').innerHTML = '<div class="empty-state">Nenhum log de teste ainda</div>';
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
      dddNumerosCache = null; // Base mudou: recalcula contagem por DDD
      carregarNumeros();
      atualizarInfoDDD();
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
      dddNumerosCache = null; // Base mudou: recalcula contagem por DDD
      carregarNumeros();
      atualizarInfoDDD();
    }
  } catch (err) {
    alert('❌ Erro: ' + err.message);
  }
}

async function baixarNumerosJSON() {
  try {
    const res = await fetch('/api/numeros');
    const data = await res.json();
    
    if (!data.numeros || data.numeros.length === 0) {
      alert('⚠️ Nenhum número para baixar');
      return;
    }
    
    // Cria objeto JSON com números e status
    const exportData = {
      total: data.numeros.length,
      data_exportacao: new Date().toISOString(),
      numeros: data.numeros.map(numero => ({
        numero: numero,
        status: data.disparados[numero]?.status || 'pendente',
        data_envio: data.disparados[numero]?.timestamp || null,
        manualmente_marcado: data.disparados[numero]?.manualmente_marcado || false
      }))
    };
    
    // Cria blob e download
    const json = JSON.stringify(exportData, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    // Cria link temporário e clica
    const a = document.createElement('a');
    a.href = url;
    a.download = `numeros-whatsapp-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    
    // Limpa
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    console.log('✅ JSON baixado:', exportData.total, 'números');
  } catch (err) {
    console.error('❌ Erro ao baixar JSON:', err);
    alert('❌ Erro ao baixar: ' + err.message);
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
    
    // Mantém mapa global de URLs para o delete usar índice (evita problemas de encoding)
    window._mediaUrls = { imagens: data.imagens || [], videos: data.videos || [] };
    
    // Renderiza imagens
    if (data.imagens && data.imagens.length > 0) {
      html += data.imagens.map((img, idx) => {
        const fileName = img.split('/').pop().split('?')[0];
        const displayName = decodeURIComponent(fileName).replace(/%[0-9A-F]{2}/gi, '').substring(0, 30) || fileName.substring(0, 30);
        return `
        <div class="media-item">
          <img src="${img}" alt="Imagem ${idx + 1}" onerror="this.style.display='none'">
          <div class="media-label">🖼️ ${displayName}</div>
          <button class="delete-btn" onclick="deletarImagem('imagem',${idx})">×</button>
        </div>
      `}).join('');
    }
    
    // Renderiza vídeos
    if (data.videos && data.videos.length > 0) {
      html += data.videos.map((video, idx) => {
        const fileName = video.split('/').pop().split('?')[0];
        const displayName = decodeURIComponent(fileName).replace(/%[0-9A-F]{2}/gi, '').substring(0, 30) || fileName.substring(0, 30);
        return `
        <div class="media-item">
          <video src="${video}" controls style="max-width: 100%; height: auto;"></video>
          <div class="media-label">🎥 ${displayName}</div>
          <button class="delete-btn" onclick="deletarImagem('video',${idx})">×</button>
        </div>
      `}).join('');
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

async function deletarImagem(tipo, idx) {
  if (!confirm('Excluir esta mídia?')) return;
  
  try {
    // Pega a URL exata do mapa global montado ao renderizar
    const urls = window._mediaUrls || { imagens: [], videos: [] };
    const url = tipo === 'imagem' ? urls.imagens[idx] : urls.videos[idx];
    
    if (!url) {
      alert('❌ Mídia não encontrada. Recarregue a página e tente novamente.');
      return;
    }
    
    // Envia a URL como JSON no body — sem encoding problemático na URL
    const res = await fetch('/api/media/deletar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url })
    });
    const data = await res.json();
    
    if (data.ok) {
      carregarMedia();
    } else {
      alert('❌ Erro ao excluir: ' + (data.erro || 'Erro desconhecido'));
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
      
      // Enviar imagens
      document.getElementById('configEnviarImagens').checked = cfg.enviar_imagens !== false;
      
      // ═══ PROGRAMAÇÃO E HORÁRIOS ═══
      const rodar24h = cfg.rodar_24h || false;
      document.getElementById('configRodar24h').checked = rodar24h;
      document.getElementById('configHoraInicio').value = cfg.horario_inicio || '09:00';
      document.getElementById('configHoraFim').value = cfg.horario_fim || '18:00';
      document.getElementById('configPausarFimSemana').checked = cfg.pausar_fim_semana !== false;
      document.getElementById('configDuracao').value = cfg.duracao_horas || 8;
      
      // ═══ INTERVALOS E VELOCIDADE ═══
      // Tipo de intervalo (aleatório ou fixo)
      if (cfg.intervalo_tipo === 'fixo') {
        document.querySelector('input[name="intervalo"][value="fixo"]').checked = true;
      } else {
        document.querySelector('input[name="intervalo"][value="aleatorio"]').checked = true;
      }
      
      document.getElementById('configIntervaloMin').value = cfg.intervalo_min || 30;
      document.getElementById('configIntervaloMax').value = cfg.intervalo_max || 60;
      document.getElementById('configMensagensPorHora').value = cfg.mensagens_por_hora || 60;
      
      // ═══ COMPORTAMENTO HUMANO ═══
      document.getElementById('configUsarPausas').checked = cfg.usar_pausas || false;
      document.getElementById('configPausarACada').value = cfg.pausar_a_cada || 10;
      document.getElementById('configDuracaoPausa').value = cfg.duracao_pausa || 20;
      document.getElementById('configVariacaoPausa').value = cfg.variacao_pausa || 5;
      document.getElementById('configQuantidade').value = cfg.quantidade_total || 100;
      
      // ═══ FILTRO POR DDD (aba Campanha) ═══
      const inputDDDFiltro = document.getElementById('dddFiltro');
      if (inputDDDFiltro) {
        inputDDDFiltro.value = Array.isArray(cfg.ddd_filtro) ? cfg.ddd_filtro.join(', ') : '';
      }
      
      // Atualiza UI (mostra/esconde campos condicionais)
      toggleHorarioContainer();
      togglePausasAutomaticas();
      atualizarInfoDDD();
      
      console.log('✅ Configurações carregadas:', cfg);
    }
  } catch (err) {
    console.error('❌ Erro ao carregar config:', err);
  }
}

async function salvarConfig() {
  // Valida se tem pelo menos uma mensagem
  const mensagensValidas = mensagensState.filter(m => m.texto.trim().length > 0);
  
  if (mensagensValidas.length === 0) {
    alert('⚠️ Adicione pelo menos uma mensagem antes de salvar!');
    return;
  }
  
  const config = {
    mensagens: mensagensState.map(m => m.texto), // Array de mensagens
    enviar_imagens: document.getElementById('configEnviarImagens').checked,
    quantidade_total: parseInt(document.getElementById('configQuantidade').value),
    intervalo_tipo: document.querySelector('input[name="intervalo"]:checked').value,
    intervalo_min: parseInt(document.getElementById('configIntervaloMin').value),
    intervalo_max: parseInt(document.getElementById('configIntervaloMax').value),
    duracao_horas: parseInt(document.getElementById('configDuracao').value),
    horario_inicio: document.getElementById('configHoraInicio').value,
    horario_fim: document.getElementById('configHoraFim').value,
    pausar_fim_semana: document.getElementById('configPausarFimSemana').checked,
    rodar_24h: document.getElementById('configRodar24h').checked,
    mensagens_por_hora: parseInt(document.getElementById('configMensagensPorHora').value),
    usar_pausas: document.getElementById('configUsarPausas').checked,
    pausar_a_cada: parseInt(document.getElementById('configPausarACada').value),
    duracao_pausa: parseInt(document.getElementById('configDuracaoPausa').value),
    variacao_pausa: parseInt(document.getElementById('configVariacaoPausa').value),
    ddd_filtro: lerDDDsDoInput(), // Filtro por DDD definido na aba Campanha
  };
  
  // Se rodar 24h, força horário 00:00 - 23:59
  if (config.rodar_24h) {
    config.horario_inicio = '00:00';
    config.horario_fim = '23:59';
  }
  
  try {
    const res = await fetch('/api/disparo/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(config)
    });
    
    const data = await res.json();
    
    if (data.ok) {
      alert(`✅ Configuração salva!\n\n📝 ${mensagensValidas.length} mensagem(ns) configurada(s)\n🎲 Envio aleatório ativado`);
    } else {
      alert('❌ Erro: ' + data.erro);
    }
  } catch (err) {
    alert('❌ Erro: ' + err.message);
  }
}


// ═══════════════════════════════════════════════════════════════════════════
// PÁGINA DE TESTE
// ═══════════════════════════════════════════════════════════════════════════

// Carrega números disponíveis no datalist
async function carregarNumerosParaTeste() {
  try {
    const res = await fetch('/api/numeros');
    const data = await res.json();
    
    const datalist = document.getElementById('numerosDisponiveis');
    datalist.innerHTML = data.numeros.map(num => `<option value="${num}">`).join('');
    
  } catch (err) {
    console.error('Erro ao carregar números:', err);
  }
}

// Carrega mídia disponível com checkboxes
async function carregarMidiaParaTeste() {
  try {
    const res = await fetch('/api/media');
    const data = await res.json();
    
    const container = document.getElementById('testeMidiaContainer');
    
    const totalArquivos = (data.imagens?.length || 0) + (data.videos?.length || 0);
    
    if (totalArquivos === 0) {
      container.innerHTML = '<div class="empty-state">Nenhuma mídia disponível. Faça upload na aba Mídia.</div>';
      return;
    }
    
    let html = '';
    
    // Renderiza imagens
    if (data.imagens && data.imagens.length > 0) {
      data.imagens.forEach(img => {
        html += `
          <div class="media-checkbox-item" data-arquivo="${img}">
            <input type="checkbox" name="testeMidia" value="${img}">
            <img src="/media/${img}" alt="${img}">
            <div class="media-name">🖼️ ${img}</div>
          </div>
        `;
      });
    }
    
    // Renderiza vídeos
    if (data.videos && data.videos.length > 0) {
      data.videos.forEach(video => {
        html += `
          <div class="media-checkbox-item" data-arquivo="${video}">
            <input type="checkbox" name="testeMidia" value="${video}">
            <video src="/media/${video}"></video>
            <div class="media-name">🎥 ${video}</div>
          </div>
        `;
      });
    }
    
    container.innerHTML = html;
    
    // Event listeners para os checkboxes
    document.querySelectorAll('.media-checkbox-item').forEach(item => {
      const checkbox = item.querySelector('input[type="checkbox"]');
      
      item.addEventListener('click', (e) => {
        if (e.target.tagName !== 'INPUT') {
          checkbox.checked = !checkbox.checked;
        }
        item.classList.toggle('selected', checkbox.checked);
      });
      
      checkbox.addEventListener('change', () => {
        item.classList.toggle('selected', checkbox.checked);
      });
    });
    
  } catch (err) {
    console.error('Erro ao carregar mídia:', err);
  }
}

// Modal para listar números
document.getElementById('btnListarNumeros')?.addEventListener('click', async () => {
  try {
    const res = await fetch('/api/numeros');
    const data = await res.json();
    
    if (data.numeros.length === 0) {
      alert('Nenhum número cadastrado. Adicione números na aba Números.');
      return;
    }
    
    const numero = prompt(`${data.numeros.length} números disponíveis.\n\nDigite ou cole um número da lista:\n\n${data.numeros.slice(0, 20).join('\n')}${data.numeros.length > 20 ? '\n...' : ''}`);
    
    if (numero) {
      document.getElementById('testeNumero').value = numero.replace(/\D/g, '');
    }
    
  } catch (err) {
    alert('Erro ao listar números: ' + err.message);
  }
});

// Toggle de configuração programada
document.querySelectorAll('input[name="modoTeste"]').forEach(radio => {
  radio.addEventListener('change', () => {
    const configDiv = document.getElementById('testeConfigProgramado');
    configDiv.style.display = radio.value === 'programado' ? 'block' : 'none';
  });
});

// Selecionar/desselecionar todos
document.getElementById('testeSelecionarTodos')?.addEventListener('change', (e) => {
  const checkboxes = document.querySelectorAll('input[name="testeMidia"]');
  checkboxes.forEach(cb => {
    cb.checked = e.target.checked;
    cb.closest('.media-checkbox-item').classList.toggle('selected', e.target.checked);
  });
});

// Enviar teste
document.getElementById('btnEnviarTeste')?.addEventListener('click', async () => {
  const btn = document.getElementById('btnEnviarTeste');
  const statusDiv = document.getElementById('testeStatus');
  
  try {
    // Validações
    const numero = document.getElementById('testeNumero').value.trim();
    const mensagem = document.getElementById('testeMensagem').value.trim();
    const midiasSelecionadas = Array.from(document.querySelectorAll('input[name="testeMidia"]:checked')).map(cb => cb.value);
    const modo = document.querySelector('input[name="modoTeste"]:checked').value;
    
    if (!numero) {
      alert('❌ Digite ou selecione um número');
      return;
    }
    
    if (!mensagem && midiasSelecionadas.length === 0) {
      alert('❌ Digite uma mensagem ou selecione pelo menos uma mídia');
      return;
    }
    
    // Confirma envio
    const confirmacao = confirm(
      `Enviar teste para: ${numero}\n\n` +
      `Mensagem: ${mensagem ? 'Sim' : 'Não'}\n` +
      `Mídias: ${midiasSelecionadas.length} arquivo(s)\n` +
      `Modo: ${modo === 'rapido' ? 'Envio Rápido' : 'Programado'}\n\n` +
      `Confirma?`
    );
    
    if (!confirmacao) return;
    
    // Desabilita botão
    btn.disabled = true;
    btn.textContent = '⏳ Enviando...';
    
    // Monta configuração
    const configuracao = modo === 'programado' ? {
      intervalo: parseInt(document.getElementById('testeIntervalo').value),
      horaInicio: document.getElementById('testeHoraInicio').value,
      horaFim: document.getElementById('testeHoraFim').value,
      pausarFimSemana: document.getElementById('testePausarFimSemana').checked
    } : null;
    
    // Envia requisição
    const res = await fetch('/api/teste/enviar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        numero,
        mensagem,
        midias: midiasSelecionadas,
        modo,
        configuracao
      })
    });
    
    const data = await res.json();
    
    // Mostra resultado
    statusDiv.style.display = 'block';
    
    if (data.ok) {
      statusDiv.className = 'success';
      statusDiv.innerHTML = `
        <strong>✅ Teste enviado com sucesso!</strong><br>
        <small>Número: ${data.detalhes.numero}</small><br>
        <small>Mensagem: ${data.detalhes.mensagem ? 'Sim' : 'Não'}</small><br>
        <small>Mídias: ${data.detalhes.midias} arquivo(s)</small>
      `;
      
      // Atualiza logs de teste imediatamente
      setTimeout(() => carregarLogsTeste(), 500);
      
      // Limpa formulário após 3 segundos
      setTimeout(() => {
        document.getElementById('testeMensagem').value = '';
        document.querySelectorAll('input[name="testeMidia"]').forEach(cb => {
          cb.checked = false;
          cb.closest('.media-checkbox-item').classList.remove('selected');
        });
        document.getElementById('testeSelecionarTodos').checked = false;
      }, 3000);
      
    } else {
      statusDiv.className = 'error';
      statusDiv.innerHTML = `<strong>❌ Erro:</strong> ${data.erro}`;
    }
    
  } catch (err) {
    statusDiv.style.display = 'block';
    statusDiv.className = 'error';
    statusDiv.innerHTML = `<strong>❌ Erro:</strong> ${err.message}`;
  } finally {
    btn.disabled = false;
    btn.textContent = '🚀 ENVIAR TESTE AGORA';
  }
});


// ═══════════════════════════════════════════════════════════════════════════
// PÁGINA DE CONEXÃO
// ═══════════════════════════════════════════════════════════════════════════

let connectionLogsArray = [];

function addConnectionLog(tipo, mensagem) {
  const agora = new Date();
  const hora = agora.toLocaleTimeString('pt-BR');
  
  connectionLogsArray.push({ tipo, mensagem, hora });
  
  // Mantém apenas últimos 50 logs
  if (connectionLogsArray.length > 50) {
    connectionLogsArray.shift();
  }
  
  renderizarConnectionLogs();
}

function renderizarConnectionLogs() {
  const container = document.getElementById('connectionLogs');
  if (!container) return;
  
  container.innerHTML = connectionLogsArray.map(log => `
    <div class="log-item ${log.tipo}">
      <span class="log-time">${log.hora}</span>
      <span class="log-message">${log.mensagem}</span>
    </div>
  `).reverse().join('');
}

async function verificarStatusWhatsApp() {
  try {
    console.log('[CONEXAO] Verificando status WhatsApp...');
    const res = await fetch('/api/whatsapp/status');
    
    if (!res.ok) {
      console.error('[CONEXAO] Resposta HTTP não-OK:', res.status, res.statusText);
      addConnectionLog('error', `Erro HTTP ${res.status}: ${res.statusText}`);
      atualizarUIStatus('error', null);
      return;
    }
    
    const data = await res.json();
    
    console.log('[CONEXAO] Status recebido (RAW):', JSON.stringify(data, null, 2));
    console.log('[CONEXAO] Status:', data.status);
    console.log('[CONEXAO] Numero:', data.numero);
    
    if (!data.status) {
      console.error('[CONEXAO] ERRO: Status vazio ou undefined!');
      addConnectionLog('error', 'API retornou status vazio');
      atualizarUIStatus('error', null);
      return;
    }
    
    atualizarUIStatus(data.status, data.numero);
    
    // SEMPRE tenta buscar QR se não estiver conectado
    if (data.status !== 'connected') {
      console.log('[CONEXAO] Não conectado - buscando QR Code...');
      verificarQRCode();
    }
    
  } catch (err) {
    console.error('[CONEXAO] Erro ao verificar status:', err);
    console.error('[CONEXAO] Stack:', err.stack);
    addConnectionLog('error', `Exceção: ${err.message}`);
    atualizarUIStatus('error', null);
  }
}

function atualizarUIStatus(status, numero) {
  console.log('[CONEXAO] ═══════════════════════════════════════════');
  console.log('[CONEXAO] 🎨 ATUALIZANDO UI - Status:', status, 'Numero:', numero);
  console.log('[CONEXAO] ═══════════════════════════════════════════');
  
  const statusIcon = document.getElementById('conexaoStatusIcon');
  const statusTitle = document.getElementById('conexaoStatusTitle');
  const statusDesc = document.getElementById('conexaoStatusDesc');
  const qrcodeCard = document.getElementById('qrcodeCard');
  const conectadoCard = document.getElementById('whatsappConectadoCard');
  const erroCard = document.getElementById('erroConexaoCard');
  const statusDot = statusIcon ? statusIcon.querySelector('.status-dot') : null;
  
  console.log('[CONEXAO] 🔍 Elementos encontrados:', {
    statusIcon: !!statusIcon,
    statusTitle: !!statusTitle,
    statusDesc: !!statusDesc,
    qrcodeCard: !!qrcodeCard,
    conectadoCard: !!conectadoCard,
    erroCard: !!erroCard,
    statusDot: !!statusDot
  });
  
  // Verifica se os elementos existem
  if (!statusTitle || !statusDesc || !qrcodeCard || !conectadoCard || !erroCard) {
    console.error('[CONEXAO] ❌ ERRO: Elementos da UI não encontrados!');
    return;
  }
  
  // Reseta todos os cards
  qrcodeCard.style.display = 'none';
  conectadoCard.style.display = 'none';
  erroCard.style.display = 'none';
  
  // Remove classes antigas
  if (statusDot) {
    statusDot.className = 'status-dot';
  }
  
  // Timeout aumentado para 90s e não força erro, apenas mostra aviso
  if (status === 'disconnected') {
    clearTimeout(window.connectionTimeout);
    window.connectionTimeout = setTimeout(() => {
      console.warn('[CONEXAO] Aviso: 90s em disconnected sem mudança');
      addConnectionLog('warning', '⚠️ Inicialização lenta - Aguarde mais 60s ou clique em Reconectar');
    }, 90000); // 90 segundos
  } else {
    clearTimeout(window.connectionTimeout);
  }
  
  switch (status) {
    case 'disconnected':
      console.log('[CONEXAO] 📍 Caso: DISCONNECTED');
      if (statusDot) statusDot.classList.add('disconnected');
      statusTitle.textContent = '🔄 Inicializando WhatsApp...';
      statusDesc.textContent = 'Aguardando QR Code...';
      addConnectionLog('info', 'WhatsApp inicializando... Aguardando QR Code');
      
      // NÃO mostra formulário de pairing - estamos usando whatsapp-web.js com QR Code
      /*setTimeout(() => {
        if (state.currentPage === 'conexao') {
          mostrarFormularioPairing();
        }
      }, 2000);*/
      break;
      
    case 'pairing':
      console.log('[CONEXAO] 📍 Caso: PAIRING - MOSTRANDO CÓDIGO');
      if (statusDot) statusDot.classList.add('qr');
      statusTitle.textContent = '🔑 Código Disponível';
      statusDesc.textContent = 'Digite o código no seu WhatsApp';
      addConnectionLog('info', '🔑 Código gerado - aguardando entrada no WhatsApp');
      
      // Verifica pairing code
      verificarPairingCode();
      break;
      
    case 'qr':
      console.log('[CONEXAO] 📍 Caso: QR - MOSTRANDO CARD DO QR');
      if (statusDot) statusDot.classList.add('qr');
      statusTitle.textContent = '📱 QR Code Disponível';
      statusDesc.textContent = 'Escaneie o QR Code com seu WhatsApp';
      qrcodeCard.style.display = 'block';
      console.log('[CONEXAO] ✅ qrcodeCard.style.display =', qrcodeCard.style.display);
      addConnectionLog('info', '📱 QR Code gerado - aguardando leitura');
      
      // Busca o QR Code da API
      verificarQRCode();
      break;
      
    case 'connecting':
      console.log('[CONEXAO] 📍 Caso: CONNECTING');
      if (statusDot) statusDot.classList.add('connecting');
      statusTitle.textContent = '🔄 Conectando...';
      statusDesc.textContent = 'Autenticando com WhatsApp Web';
      addConnectionLog('info', '🔄 Conectando ao WhatsApp... Aguarde...');
      
      // IMPORTANTE: NÃO esconde o pairing code!
      // Mantém visível para usuário conseguir digitar
      const pairingCodeCard = document.getElementById('pairingCodeCard');
      if (pairingCodeCard && pairingCodeCard.getAttribute('data-code')) {
        console.log('[CONEXAO] 🔑 Mantendo pairing code visível durante conexão');
        pairingCodeCard.style.display = 'block';
      }
      
      // TIMEOUT: Se ficar mais de 30 segundos em "connecting", força verificação
      setTimeout(() => {
        if (state.currentPage === 'conexao') {
          console.log('[CONEXAO] ⏱️ Timeout de connecting - forçando verificação de status...');
          verificarStatusWhatsApp();
        }
      }, 30000);
      break;
      
    case 'connected':
      console.log('[CONEXAO] 📍 Caso: CONNECTED - MOSTRANDO NÚMERO');
      console.log('[CONEXAO] 🎯 ATENÇÃO: WhatsApp CONECTADO! Escondendo QR e Pairing Code');
      
      if (statusDot) statusDot.classList.add('connected');
      statusTitle.textContent = '✅ WhatsApp Conectado';
      statusDesc.textContent = numero ? `Número: ${numero}` : 'Pronto para disparar';
      
      // Esconde o card do QR Code FORÇADAMENTE
      console.log('[CONEXAO] 🚫 Escondendo qrcodeCard...');
      qrcodeCard.style.display = 'none';
      qrcodeCard.style.visibility = 'hidden'; // Extra: força invisibilidade
      console.log('[CONEXAO] ✅ qrcodeCard.style.display =', qrcodeCard.style.display);
      console.log('[CONEXAO] ✅ qrcodeCard.style.visibility =', qrcodeCard.style.visibility);
      
      // NOVO: Esconde o card do Pairing Code também
      let pairingCardConnected = document.getElementById('pairingCodeCard');
      if (pairingCardConnected) {
        console.log('[CONEXAO] 🚫 Escondendo pairingCodeCard...');
        pairingCardConnected.style.display = 'none';
        pairingCardConnected.style.visibility = 'hidden';
        pairingCardConnected.removeAttribute('data-code'); // Remove código salvo
        console.log('[CONEXAO] ✅ pairingCodeCard escondido');
      }
      
      // Mostra o card de conectado FORÇADAMENTE
      console.log('[CONEXAO] ✅ Mostrando conectadoCard...');
      conectadoCard.style.display = 'block';
      conectadoCard.style.visibility = 'visible'; // Extra: força visibilidade
      console.log('[CONEXAO] ✅ conectadoCard.style.display =', conectadoCard.style.display);
      console.log('[CONEXAO] ✅ conectadoCard.style.visibility =', conectadoCard.style.visibility);
      
      const numeroElement = document.getElementById('whatsappNumeroConectado');
      if (numero && numeroElement) {
        numeroElement.textContent = `📱 ${numero}`;
        console.log('[CONEXAO] ✅ Número inserido:', numero);
      }
      
      addConnectionLog('success', `✅ WhatsApp conectado${numero ? ` - ${numero}` : ''} - Pairing code usado com sucesso!`);
      
      // Fecha o modal do QR se estiver aberto
      const modalQR = document.getElementById('modalQR');
      console.log('[CONEXAO] 🔍 Verificando modalQR:', modalQR ? 'encontrado' : 'não encontrado');
      if (modalQR) {
        console.log('[CONEXAO] 🔍 Modal tem classe active?', modalQR.classList.contains('active'));
        if (modalQR.classList.contains('active')) {
          console.log('[CONEXAO] 🔒 Fechando modal do QR Code');
          modalQR.classList.remove('active');
          addConnectionLog('info', '🔒 Modal do QR Code fechado automaticamente');
        }
      }
      
      console.log('[CONEXAO] 🎉 UI ATUALIZADA PARA CONECTADO - PAIRING CODE ESCONDIDO, CARD CONECTADO VISÍVEL');
      break;
      
    case 'error':
      console.log('[CONEXAO] 📍 Caso: ERROR');
      if (statusDot) statusDot.classList.add('disconnected');
      statusTitle.textContent = '❌ Erro de Conexão';
      statusDesc.textContent = 'Falha ao inicializar - Clique em TENTAR NOVAMENTE';
      erroCard.style.display = 'block';
      console.log('[CONEXAO] ✅ erroCard.style.display =', erroCard.style.display);
      
      // Atualiza mensagem de erro
      const erroMensagem = document.getElementById('erroConexaoMensagem');
      if (erroMensagem) {
        erroMensagem.innerHTML = `
          <strong>O WhatsApp Web.js falhou ao inicializar.</strong><br><br>
          <strong>Possíveis causas:</strong><br>
          • Sessão do WhatsApp corrompida<br>
          • Timeout na inicialização do Chrome<br>
          • Problemas de conectividade<br>
          • Memória insuficiente no servidor<br><br>
          <strong>Solução:</strong> Clique em TENTAR NOVAMENTE abaixo para reconectar.
        `;
      }
      
      addConnectionLog('error', '❌ Erro ao conectar - Clique em TENTAR NOVAMENTE');
      break;
      
    default:
      console.log('[CONEXAO] 📍 Caso: DEFAULT (status desconhecido:', status, ')');
      if (statusDot) statusDot.classList.add('connecting');
      statusTitle.textContent = '⏳ Inicializando...';
      statusDesc.textContent = 'Aguarde, carregando WhatsApp Web...';
      addConnectionLog('info', 'Inicializando sistema...');
  }
  
  console.log('[CONEXAO] ═══════════════════════════════════════════');
  console.log('[CONEXAO] ✅ FIM DA ATUALIZAÇÃO DA UI');
  console.log('[CONEXAO] ═══════════════════════════════════════════');
}

async function verificarQRCode() {
  try {
    console.log('[CONEXAO] 🔍 Buscando QR Code via /api/whatsapp/qr...');
    const res = await fetch('/api/whatsapp/qr');
    
    if (!res.ok) {
      console.error('[CONEXAO] ❌ Erro HTTP ao buscar QR:', res.status, res.statusText);
      addConnectionLog('error', `Erro HTTP ${res.status} ao buscar QR Code`);
      // NÃO tenta novamente - deixa o polling normal fazer isso
      return;
    }
    
    const data = await res.json();
    
    console.log('[CONEXAO] 📦 QR Code response (RAW):', JSON.stringify(data, null, 2));
    console.log('[CONEXAO] - disponivel:', data.disponivel);
    console.log('[CONEXAO] - status:', data.status);
    console.log('[CONEXAO] - qr length:', data.qr ? data.qr.length : 0);
    
    if (data.disponivel && data.qr) {
      console.log('[CONEXAO] ✅ QR Code disponível! Mostrando na aba...');
      mostrarQRCode(data.qr);
    } else if (data.status === 'connected') {
      console.log('[CONEXAO] ✅ Já conectado! Atualizando status...');
      verificarStatusWhatsApp();
    } else if (data.status === 'error') {
      console.error('[CONEXAO] ❌ Status de erro detectado ao buscar QR');
      atualizarUIStatus('error', null);
    } else {
      console.log('[CONEXAO] ⏳ QR Code não disponível ainda (status: ' + data.status + ')');
      addConnectionLog('info', 'Aguardando QR Code ser gerado...');
      // NÃO chama setTimeout - deixa o polling normal de verificarStatusWhatsApp() fazer isso
      // Isso evita criar múltiplos loops infinitos
    }
    
  } catch (err) {
    console.error('[CONEXAO] ❌ Exceção ao verificar QR:', err);
    console.error('[CONEXAO] Stack:', err.stack);
    addConnectionLog('warning', 'Erro ao buscar QR Code');
    // NÃO tenta novamente - deixa o polling normal fazer isso
  }
}

function mostrarQRCode(qrDataUrl) {
  console.log('[CONEXAO] 🖼️ MOSTRANDO QR CODE NA ABA');
  console.log('[CONEXAO] QR Data URL length:', qrDataUrl ? qrDataUrl.length : 0);
  
  const qrcodeDisplay = document.getElementById('qrcodeDisplay');
  
  if (!qrcodeDisplay) {
    console.error('[CONEXAO] ❌ Elemento qrcodeDisplay não encontrado!');
    return;
  }
  
  // ⚡ OTIMIZAÇÃO: Só atualiza o QR se mudou ou se está vazio
  const imgAtual = qrcodeDisplay.querySelector('img');
  if (imgAtual && imgAtual.src === qrDataUrl) {
    console.log('[CONEXAO] ⏭️ QR Code já está exibido (mesmo src) - pulando atualização para evitar piscar');
    return;
  }
  
  qrcodeDisplay.innerHTML = `<img src="${qrDataUrl}" alt="QR Code WhatsApp" style="max-width: 100%; height: auto;">`;
  console.log('[CONEXAO] ✅ QR Code inserido no qrcodeDisplay');
  
  // Força o card do QR a aparecer
  const qrcodeCard = document.getElementById('qrcodeCard');
  if (qrcodeCard) {
    qrcodeCard.style.display = 'block';
    console.log('[CONEXAO] ✅ qrcodeCard forçado para display: block');
  }
  
  addConnectionLog('info', '✅ QR Code exibido na aba');
  
  // NÃO chama verificarStatusWhatsApp aqui - deixa o polling normal fazer isso
  // Isso evita loop infinito de verificação
}

async function desconectarWhatsAppPagina() {
  if (!confirm('Deseja realmente desconectar o WhatsApp?')) return;
  
  try {
    addConnectionLog('info', 'Desconectando WhatsApp...');
    
    const res = await fetch('/api/whatsapp/desconectar', { method: 'POST' });
    const data = await res.json();
    
    if (data.ok) {
      addConnectionLog('success', 'WhatsApp desconectado com sucesso');
      setTimeout(() => verificarStatusWhatsApp(), 1000);
    } else {
      addConnectionLog('error', 'Erro ao desconectar');
    }
    
  } catch (err) {
    addConnectionLog('error', `Erro: ${err.message}`);
  }
}

async function reconectarWhatsApp() {
  console.log('═══════════════════════════════════════════════════════════');
  console.log('🔄 [RECONECTAR] INICIANDO RECONEXÃO');
  console.log('═══════════════════════════════════════════════════════════');
  
  try {
    addConnectionLog('info', '🔄 Reconectando WhatsApp...');
    
    // Atualiza UI para mostrar que está reconectando
    console.log('[RECONECTAR] Passo 1: Atualizando UI para "reconectando"');
    const statusIcon = document.getElementById('conexaoStatusIcon');
    const statusTitle = document.getElementById('conexaoStatusTitle');
    const statusDesc = document.getElementById('conexaoStatusDesc');
    const statusDot = statusIcon.querySelector('.status-dot');
    
    statusDot.className = 'status-dot connecting';
    statusTitle.textContent = '🔄 Reconectando...';
    statusDesc.textContent = 'Reiniciando conexão com WhatsApp Web';
    console.log('[RECONECTAR] ✓ UI atualizada');
    
    console.log('[RECONECTAR] Passo 2: Enviando POST para /api/whatsapp/reconectar');
    console.log('[RECONECTAR] URL:', window.location.origin + '/api/whatsapp/reconectar');
    console.log('[RECONECTAR] Method: POST');
    console.log('[RECONECTAR] Timestamp:', new Date().toISOString());
    
    const startTime = Date.now();
    const res = await fetch('/api/whatsapp/reconectar', { 
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      }
    });
    const duration = Date.now() - startTime;
    
    console.log('[RECONECTAR] Passo 3: Resposta recebida');
    console.log('[RECONECTAR] Status HTTP:', res.status, res.statusText);
    console.log('[RECONECTAR] Duração da requisição:', duration + 'ms');
    console.log('[RECONECTAR] Headers:', Object.fromEntries(res.headers.entries()));
    
    if (!res.ok) {
      console.error('[RECONECTAR] ❌ Resposta HTTP não-OK!');
      console.error('[RECONECTAR] Status:', res.status);
      console.error('[RECONECTAR] StatusText:', res.statusText);
      
      let errorText = 'Erro HTTP';
      try {
        errorText = await res.text();
        console.error('[RECONECTAR] Body do erro:', errorText);
      } catch {}
      
      addConnectionLog('error', `❌ Erro HTTP ${res.status}: ${errorText}`);
      atualizarUIStatus('error', null);
      return;
    }
    
    console.log('[RECONECTAR] Passo 4: Parseando JSON da resposta');
    const data = await res.json();
    console.log('[RECONECTAR] Resposta (JSON completo):');
    console.log(JSON.stringify(data, null, 2));
    console.log('[RECONECTAR] data.ok:', data.ok);
    console.log('[RECONECTAR] data.status:', data.status);
    console.log('[RECONECTAR] data.erro:', data.erro);
    
    if (data.ok) {
      console.log('[RECONECTAR] ✅ SUCESSO! Reconexão iniciada');
      addConnectionLog('success', '✅ Reconexão iniciada com sucesso');
      
      // Loop de verificação a cada 2 segundos por 90 segundos
      console.log('[RECONECTAR] Passo 5: Iniciando loop de verificação (a cada 2s por 90s)');
      let attempts = 0;
      const maxAttempts = 45; // 90 segundos / 2 segundos
      
      const checkInterval = setInterval(async () => {
        attempts++;
        console.log(`[RECONECTAR] Verificação ${attempts}/${maxAttempts}`);
        
        try {
          const statusRes = await fetch('/api/whatsapp/status');
          const statusData = await statusRes.json();
          
          console.log(`[RECONECTAR] Status atual: ${statusData.status}`);
          
          // Atualiza UI
          verificarStatusWhatsApp();
          
          // Se conectou ou deu erro, para o loop
          if (statusData.status === 'qr' || statusData.status === 'connected') {
            console.log('[RECONECTAR] ✅ QR Code gerado ou conectado! Parando verificações.');
            clearInterval(checkInterval);
          } else if (statusData.status === 'error') {
            console.error('[RECONECTAR] ❌ Status mudou para erro! Parando verificações.');
            clearInterval(checkInterval);
          } else if (attempts >= maxAttempts) {
            console.warn('[RECONECTAR] ⚠️ Timeout: 90s sem sucesso. Parando verificações.');
            clearInterval(checkInterval);
            addConnectionLog('warning', '⚠️ Timeout de 90s - WhatsApp não respondeu');
          }
        } catch (err) {
          console.error(`[RECONECTAR] Erro na verificação ${attempts}:`, err);
        }
      }, 2000);
      
    } else {
      console.error('[RECONECTAR] ❌ FALHA! data.ok === false');
      console.error('[RECONECTAR] Mensagem de erro:', data.erro);
      addConnectionLog('error', `❌ Erro ao reconectar: ${data.erro}`);
      atualizarUIStatus('error', null);
    }
    
  } catch (err) {
    console.error('═══════════════════════════════════════════════════════════');
    console.error('❌ [RECONECTAR] EXCEÇÃO NÃO TRATADA');
    console.error('═══════════════════════════════════════════════════════════');
    console.error('[RECONECTAR] Tipo:', err.name);
    console.error('[RECONECTAR] Mensagem:', err.message);
    console.error('[RECONECTAR] Stack:', err.stack);
    
    addConnectionLog('error', `❌ Exceção ao reconectar: ${err.message}`);
    atualizarUIStatus('error', null);
  }
  
  console.log('═══════════════════════════════════════════════════════════');
  console.log('🔄 [RECONECTAR] FIM DA FUNÇÃO');
  console.log('═══════════════════════════════════════════════════════════');
}

// Event Listeners
document.getElementById('btnDesconectarPagina')?.addEventListener('click', desconectarWhatsAppPagina);
document.getElementById('btnReconectar')?.addEventListener('click', reconectarWhatsApp);
document.getElementById('btnTentarNovamente')?.addEventListener('click', reconectarWhatsApp);
document.getElementById('btnLimparSessao')?.addEventListener('click', limparSessaoWhatsApp);
document.getElementById('btnQRTeste')?.addEventListener('click', mostrarQRTeste);

async function mostrarQRTeste() {
  console.log('🧪 [QR-TESTE] Solicitando QR Code de teste');
  
  try {
    addConnectionLog('info', '🧪 Gerando QR Code de teste...');
    
    const res = await fetch('/api/whatsapp/qr-teste');
    const data = await res.json();
    
    console.log('[QR-TESTE] Resposta:', data);
    
    if (data.ok && data.qr) {
      addConnectionLog('success', '✅ QR Code de teste gerado!');
      
      // Mostra o QR de teste no card de QR Code
      const qrcodeCard = document.getElementById('qrcodeCard');
      const qrcodeDisplay = document.getElementById('qrcodeDisplay');
      
      qrcodeDisplay.innerHTML = `
        <img src="${data.qr}" alt="QR Code de Teste">
        <p style="margin-top: 10px; color: #ff9800; font-weight: bold;">
          ⚠️ QR CODE DE TESTE<br>
          ${data.mensagem}
        </p>
      `;
      
      qrcodeCard.style.display = 'block';
      
      alert('✅ QR Code de teste gerado!\n\n' + data.mensagem);
      
    } else {
      addConnectionLog('error', '❌ Erro ao gerar QR de teste: ' + data.erro);
      alert('❌ Erro: ' + data.erro);
    }
    
  } catch (err) {
    console.error('[QR-TESTE] Erro:', err);
    addConnectionLog('error', '❌ Exceção ao gerar QR de teste: ' + err.message);
    alert('❌ Erro: ' + err.message);
  }
}

async function limparSessaoWhatsApp() {
  if (!confirm('⚠️ Isso irá LIMPAR COMPLETAMENTE a sessão do WhatsApp e você precisará escanear um novo QR Code.\n\nDeseja continuar?')) {
    return;
  }
  
  console.log('🗑️ [LIMPAR-SESSAO] Iniciando limpeza de sessão');
  
  try {
    addConnectionLog('warning', '🗑️ Limpando sessão do WhatsApp...');
    
    const statusIcon = document.getElementById('conexaoStatusIcon');
    const statusTitle = document.getElementById('conexaoStatusTitle');
    const statusDesc = document.getElementById('conexaoStatusDesc');
    const statusDot = statusIcon.querySelector('.status-dot');
    
    statusDot.className = 'status-dot connecting';
    statusTitle.textContent = '🗑️ Limpando Sessão...';
    statusDesc.textContent = 'Removendo dados corrompidos do WhatsApp';
    
    console.log('[LIMPAR-SESSAO] Enviando POST para /api/whatsapp/limpar-sessao');
    
    const res = await fetch('/api/whatsapp/limpar-sessao', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    
    console.log('[LIMPAR-SESSAO] Status HTTP:', res.status);
    
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    }
    
    const data = await res.json();
    console.log('[LIMPAR-SESSAO] Resposta:', data);
    
    if (data.ok) {
      addConnectionLog('success', '✅ Sessão limpa! Reconectando...');
      alert('✅ ' + data.mensagem);
      
      // Aguarda 2 segundos e reconecta automaticamente
      setTimeout(() => {
        addConnectionLog('info', 'Reconectando automaticamente...');
        reconectarWhatsApp();
      }, 2000);
      
    } else {
      addConnectionLog('error', '❌ Erro ao limpar sessão: ' + data.erro);
      alert('❌ Erro ao limpar sessão: ' + data.erro);
    }
    
  } catch (err) {
    console.error('[LIMPAR-SESSAO] Erro:', err);
    addConnectionLog('error', '❌ Exceção ao limpar sessão: ' + err.message);
    alert('❌ Erro: ' + err.message);
  }
}

// ═════════════════════════════════════════════════════════════
// ⚡ GERENCIAMENTO DO INTERVALO DA ABA CONEXÃO
// ═════════════════════════════════════════════════════════════
// Variável global para armazenar o intervalo e evitar múltiplos loops
let conexaoIntervalId = null;

// Atualiza navegação para incluir conexão
const originalNavegarParaConexao = navegarPara;
navegarPara = function(page) {
  console.log('[NAV] ═══════════════════════════════════════════');
  console.log('[NAV] 🧭 Navegando para página:', page);
  console.log('[NAV] ═══════════════════════════════════════════');
  
  originalNavegarParaConexao(page);
  
  if (page === 'conexao') {
    console.log('[NAV] 📍 Entrando na aba CONEXÃO');
    console.log('[NAV] 🔄 Iniciando verificação de status...');
    
    addConnectionLog('info', '🔍 Verificando status da conexão...');
    verificarStatusWhatsApp();
    
    // ⚡ IMPORTANTE: Limpa intervalo anterior antes de criar novo
    if (conexaoIntervalId) {
      console.log('[NAV] 🧹 Limpando intervalo anterior para evitar múltiplos loops');
      clearInterval(conexaoIntervalId);
      conexaoIntervalId = null;
    }
    
    // Atualiza status a cada 3 segundos APENAS quando estiver na aba
    console.log('[NAV] ⏱️ Iniciando intervalo de atualização (3s)');
    conexaoIntervalId = setInterval(() => {
      if (state.currentPage === 'conexao') {
        console.log('[NAV] 🔄 [Intervalo] Verificando status WhatsApp...');
        verificarStatusWhatsApp();
      } else {
        console.log('[NAV] 🛑 Página mudou, parando intervalo de verificação');
        clearInterval(conexaoIntervalId);
        conexaoIntervalId = null;
      }
    }, 3000);
    
    console.log('[NAV] ✅ Configuração da aba Conexão completa');
  } else {
    // Se saiu da aba conexão, limpa o intervalo
    if (conexaoIntervalId) {
      console.log('[NAV] 🧹 Saiu da aba Conexão - limpando intervalo');
      clearInterval(conexaoIntervalId);
      conexaoIntervalId = null;
    }
  }
};


// ═══════════════════════════════════════════════════════════
// ⚡ PAIRING CODE (Baileys) - NOVO MÉTODO DE CONEXÃO
// ═══════════════════════════════════════════════════════════

async function verificarPairingCode() {
  try {
    console.log('[PAIRING] 🔍 Buscando pairing code...');
    const res = await fetch('/api/whatsapp/pairing-code');
    
    if (!res.ok) {
      console.error('[PAIRING] ❌ Erro HTTP:', res.status);
      return;
    }
    
    const data = await res.json();
    console.log('[PAIRING] 📦 Response:', data);
    
    if (data.disponivel && data.code) {
      console.log('[PAIRING] ✅ Pairing code disponível:', data.code);
      mostrarPairingCode(data.code);
    } else if (data.status === 'disconnected') {
      // IMPORTANTE: Só mostra formulário se NÃO tiver código visível
      const pairingCodeCard = document.getElementById('pairingCodeCard');
      const hasCodeVisible = pairingCodeCard && pairingCodeCard.getAttribute('data-code');
      
      if (hasCodeVisible) {
        console.log('[PAIRING] 🔑 Código ainda visível - NÃO esconde!');
        // Mantém código visível mesmo se status mudou para disconnected
        return;
      }
      
      console.log('[PAIRING] ⏳ Ainda desconectado - aguardando QR');
      // NÃO mostra formulário de pairing - usando whatsapp-web.js com QR
      // mostrarFormularioPairing();
    }
    
  } catch (err) {
    console.error('[PAIRING] ❌ Erro:', err);
  }
}

function mostrarPairingCode(code) {
  console.log('[PAIRING] 🖼️ MOSTRANDO PAIRING CODE:', code);
  
  const pairingCodeDisplay = document.getElementById('pairingCodeDisplay');
  const pairingCodeCard = document.getElementById('pairingCodeCard');
  const pairingRequestCard = document.getElementById('pairingRequestCard');
  const btnCopiarCodigo = document.getElementById('btnCopiarCodigo');
  
  if (!pairingCodeDisplay || !pairingCodeCard) {
    console.error('[PAIRING] ❌ Elementos não encontrados!');
    return;
  }
  
  // Formata o código (adiciona hífen no meio: 1234-5678)
  const formatted = code.length === 8 
    ? `${code.substring(0, 4)}-${code.substring(4)}` 
    : code;
  
  pairingCodeDisplay.innerHTML = `<div class="pairing-code" id="codeText">${formatted}</div>`;
  
  // IMPORTANTE: Mantém card visível até conectar
  pairingCodeCard.style.display = 'block';
  pairingCodeCard.setAttribute('data-code', formatted); // Salva código no DOM
  
  // Mostra botão de copiar
  if (btnCopiarCodigo) {
    btnCopiarCodigo.style.display = 'inline-block';
    btnCopiarCodigo.onclick = () => copiarPairingCode(formatted);
  }
  
  if (pairingRequestCard) pairingRequestCard.style.display = 'none';
  
  const qrcodeCard = document.getElementById('qrcodeCard');
  if (qrcodeCard) qrcodeCard.style.display = 'none';
  
  addConnectionLog('success', `✅ Código gerado: ${formatted} - Digite no WhatsApp`);
  console.log('[PAIRING] ✅ Pairing code exibido e FIXADO na tela');
}

function copiarPairingCode(code) {
  // Remove o hífen para copiar só os números
  const cleanCode = code.replace('-', '');
  
  // Tenta copiar usando Clipboard API
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(cleanCode)
      .then(() => {
        console.log('[PAIRING] ✅ Código copiado:', cleanCode);
        addConnectionLog('success', `📋 Código copiado: ${cleanCode}`);
        
        // Feedback visual
        const btn = document.getElementById('btnCopiarCodigo');
        if (btn) {
          const originalText = btn.textContent;
          btn.textContent = '✅ Copiado!';
          btn.style.background = '#00C851';
          
          setTimeout(() => {
            btn.textContent = originalText;
            btn.style.background = '';
          }, 2000);
        }
      })
      .catch(err => {
        console.error('[PAIRING] ❌ Erro ao copiar:', err);
        fallbackCopy(cleanCode);
      });
  } else {
    // Fallback para navegadores antigos
    fallbackCopy(cleanCode);
  }
}

function fallbackCopy(text) {
  // Cria input temporário
  const input = document.createElement('input');
  input.value = text;
  input.style.position = 'fixed';
  input.style.opacity = '0';
  document.body.appendChild(input);
  
  input.select();
  input.setSelectionRange(0, 99999); // Mobile
  
  try {
    document.execCommand('copy');
    console.log('[PAIRING] ✅ Código copiado (fallback):', text);
    addConnectionLog('success', `📋 Código copiado: ${text}`);
    alert('✅ Código copiado: ' + text);
  } catch (err) {
    console.error('[PAIRING] ❌ Erro no fallback:', err);
    alert('❌ Não foi possível copiar. Código: ' + text);
  }
  
  document.body.removeChild(input);
}

function mostrarFormularioPairing() {
  console.log('[PAIRING] 📝 Mostrando formulário de requisição');
  
  const pairingRequestCard = document.getElementById('pairingRequestCard');
  const pairingCodeCard = document.getElementById('pairingCodeCard');
  const qrcodeCard = document.getElementById('qrcodeCard');
  
  if (pairingRequestCard) {
    pairingRequestCard.style.display = 'block';
  }
  
  if (pairingCodeCard) {
    pairingCodeCard.style.display = 'none';
  }
  
  if (qrcodeCard) {
    qrcodeCard.style.display = 'none';
  }
  
  addConnectionLog('info', '📱 Digite seu número para gerar código de conexão');
}

async function solicitarPairingCode() {
  try {
    const phoneInput = document.getElementById('pairingPhoneNumber');
    const phoneNumber = phoneInput.value.trim();
    
    if (!phoneNumber) {
      alert('⚠️ Digite seu número de telefone');
      return;
    }
    
    // Validação básica
    if (phoneNumber.length < 10) {
      alert('⚠️ Número inválido. Use o formato: 5511999887766');
      return;
    }
    
    console.log('[PAIRING] 📞 Solicitando pairing code para:', phoneNumber);
    addConnectionLog('info', `📞 Gerando código para ${phoneNumber}...`);
    
    const res = await fetch('/api/whatsapp/request-pairing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phoneNumber })
    });
    
    const data = await res.json();
    console.log('[PAIRING] Response:', data);
    
    if (data.ok) {
      addConnectionLog('success', data.mensagem);
      
      // Aguarda 3 segundos e verifica o código
      setTimeout(() => {
        verificarPairingCode();
        
        // Continua verificando a cada 2 segundos
        const intervalId = setInterval(() => {
          if (state.currentPage === 'conexao') {
            verificarPairingCode();
          } else {
            clearInterval(intervalId);
          }
        }, 2000);
        
      }, 3000);
      
    } else {
      addConnectionLog('error', `❌ ${data.erro}`);
      alert(`❌ Erro: ${data.erro}`);
    }
    
  } catch (err) {
    console.error('[PAIRING] ❌ Erro:', err);
    addConnectionLog('error', `❌ Erro: ${err.message}`);
    alert(`❌ Erro ao solicitar código: ${err.message}`);
  }
}

// Event Listeners para Pairing Code
document.addEventListener('DOMContentLoaded', () => {
  const btnSolicitarPairing = document.getElementById('btnSolicitarPairing');
  const btnGerarNovoPairing = document.getElementById('btnGerarNovoCodeing');
  
  if (btnSolicitarPairing) {
    btnSolicitarPairing.addEventListener('click', solicitarPairingCode);
  }
  
  if (btnGerarNovoPairing) {
    btnGerarNovoPairing.addEventListener('click', () => {
      reconectarWhatsApp();
    });
  }
  
  // Enter no input de telefone
  const phoneInput = document.getElementById('pairingPhoneNumber');
  if (phoneInput) {
    phoneInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        solicitarPairingCode();
      }
    });
  }
});


// ─── Lógica do Checkbox 24h e Máscara de Horário ────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  const checkbox24h = document.getElementById('configRodar24h');
  const horarioContainer = document.getElementById('configHorarioContainer');
  const inputInicio = document.getElementById('configHoraInicio');
  const inputFim = document.getElementById('configHoraFim');
  
  // Toggle horário quando marcar/desmarcar 24h
  if (checkbox24h) {
    checkbox24h.addEventListener('change', () => {
      if (checkbox24h.checked) {
        horarioContainer.classList.add('disabled');
        inputInicio.value = '00:00';
        inputFim.value = '23:59';
      } else {
        horarioContainer.classList.remove('disabled');
        inputInicio.value = '09:00';
        inputFim.value = '18:00';
      }
    });
  }
  
  // Máscara automática HH:MM para inputs de horário
  function aplicarMascaraHorario(input) {
    input.addEventListener('input', (e) => {
      let valor = e.target.value.replace(/\D/g, ''); // Remove não-dígitos
      
      if (valor.length >= 2) {
        valor = valor.substring(0, 2) + ':' + valor.substring(2, 4);
      }
      
      e.target.value = valor;
    });
    
    input.addEventListener('blur', (e) => {
      const valor = e.target.value;
      
      // Validação básica
      if (valor.length === 5) {
        const [horas, minutos] = valor.split(':').map(Number);
        
        if (horas > 23) {
          e.target.value = '23:' + (minutos < 10 ? '0' : '') + Math.min(minutos, 59);
        } else if (minutos > 59) {
          e.target.value = (horas < 10 ? '0' : '') + horas + ':59';
        }
      } else if (valor.length > 0 && valor.length < 5) {
        // Se digitou algo incompleto, completa com zeros
        e.target.value = '09:00';
      }
    });
  }
  
  if (inputInicio) aplicarMascaraHorario(inputInicio);
  if (inputFim) aplicarMascaraHorario(inputFim);
});


// ─── Configurações Recomendadas (Anti-Ban) ──────────────────────────────────

function aplicarConfigRecomendadas() {
  if (!confirm('🛡️ Aplicar configurações ULTRA SEGURAS anti-ban?\n\nIsso vai substituir suas configurações atuais pelos valores MAIS SEGUROS para evitar bloqueio do WhatsApp.')) {
    return;
  }
  
  // Garante que tem pelo menos uma mensagem
  if (mensagensState.length === 0 || !mensagensState.some(m => m.texto.trim().length > 0)) {
    mensagensState = [{ id: Date.now(), texto: 'Olá! 👋' }];
    renderizarMensagens();
  }
  
  // ═══════════════════════════════════════════════════════════════
  // CONFIGURAÇÕES ULTRA SEGURAS (EVITA BLOQUEIO)
  // ═══════════════════════════════════════════════════════════════
  
  // Enviar imagens
  document.getElementById('configEnviarImagens').checked = true;
  
  // ═══ PROGRAMAÇÃO E HORÁRIOS ═══
  // NÃO rodar 24h (apenas horário comercial)
  document.getElementById('configRodar24h').checked = false;
  
  // Horário comercial: 9h-18h
  document.getElementById('configHoraInicio').value = '09:00';
  document.getElementById('configHoraFim').value = '18:00';
  
  // PAUSAR aos finais de semana (crítico!)
  document.getElementById('configPausarFimSemana').checked = true;
  
  // Duração: 8 horas por dia
  document.getElementById('configDuracao').value = 8;
  
  // ═══ INTERVALOS E VELOCIDADE ═══
  // Tipo: ALEATÓRIO (mais seguro)
  document.querySelector('input[name="intervalo"][value="aleatorio"]').checked = true;
  
  // Intervalo LONGO: 30-60 minutos (1800-3600 segundos)
  document.getElementById('configIntervaloMin').value = 1800;  // 30 MINUTOS
  document.getElementById('configIntervaloMax').value = 3600;  // 60 MINUTOS
  
  // Limite BAIXO: apenas 2 msgs/hora
  document.getElementById('configMensagensPorHora').value = 2;
  
  // ═══ COMPORTAMENTO HUMANO ═══
  // USAR pausas automáticas (essencial!)
  document.getElementById('configUsarPausas').checked = true;
  
  // Pausar a cada 3 mensagens (não 5!)
  document.getElementById('configPausarACada').value = 3;
  
  // Pausa LONGA: 45 minutos
  document.getElementById('configDuracaoPausa').value = 45;
  
  // Variação alta: ±15 minutos
  document.getElementById('configVariacaoPausa').value = 15;
  
  // Limite MUITO BAIXO: apenas 50 msgs/dia
  document.getElementById('configQuantidade').value = 50;
  
  // Atualiza UI (mostra/esconde campos condicionais)
  toggleHorarioContainer();
  togglePausasAutomaticas();
  
  // SALVA AUTOMATICAMENTE
  setTimeout(async () => {
    try {
      await salvarConfig();
      alert('✅ Configurações ULTRA SEGURAS aplicadas e salvas!\n\n' +
            '🛡️ CONFIGURAÇÃO ANTI-BAN:\n\n' +
            '📅 Horário: 9h-18h (seg-sex apenas)\n' +
            '⏱️ Intervalo: 30-60 minutos entre msgs\n' +
            '📊 Limite: 2 msgs/hora (50/dia)\n' +
            '☕ Pausas: A cada 3 msgs por 45±15 min\n' +
            '🏖️ Sem envios aos finais de semana\n\n' +
            '⚠️ MUITO IMPORTANTE:\n' +
            '• Essas configurações são LENTAS de propósito\n' +
            '• Evitam 99% dos bloqueios do WhatsApp\n' +
            '• NÃO aumente a velocidade!\n\n' +
            '✨ Pronto para usar com MÁXIMA segurança!');
    } catch (err) {
      alert('⚠️ Erro ao salvar: ' + err.message);
    }
  }, 100);
}

function resetarConfig() {
  if (!confirm('Resetar para configurações padrão?')) return;
  
  document.getElementById('configMensagem').value = '';
  document.getElementById('configEnviarImagens').checked = true;
  document.getElementById('configRodar24h').checked = false;
  document.getElementById('configHoraInicio').value = '09:00';
  document.getElementById('configHoraFim').value = '18:00';
  document.getElementById('configPausarFimSemana').checked = false;
  document.getElementById('configDuracao').value = 8;
  document.querySelector('input[name="intervalo"][value="aleatorio"]').checked = true;
  document.getElementById('configIntervaloMin').value = 30;
  document.getElementById('configIntervaloMax').value = 60;
  document.getElementById('configMensagensPorHora').value = 60;
  document.getElementById('configQuantidade').value = 1000;
  document.getElementById('configUsarPausas').checked = false;
  document.getElementById('configPausarACada').value = 10;
  document.getElementById('configDuracaoPausa').value = 20;
  document.getElementById('configVariacaoPausa').value = 5;
  
  toggleHorarioContainer();
  togglePausasAutomaticas();
  
  alert('✅ Configurações resetadas para padrão');
}

function togglePausasAutomaticas() {
  const usarPausas = document.getElementById('configUsarPausas').checked;
  const containers = [
    document.getElementById('configPausasContainer'),
    document.getElementById('configDuracaoPausaContainer'),
    document.getElementById('configVariacaoPausaContainer')
  ];
  
  containers.forEach(container => {
    if (usarPausas) {
      container.classList.remove('disabled');
    } else {
      container.classList.add('disabled');
    }
  });
}

function toggleHorarioContainer() {
  const rodar24h = document.getElementById('configRodar24h').checked;
  const container = document.getElementById('configHorarioContainer');
  
  if (rodar24h) {
    container.classList.add('disabled');
  } else {
    container.classList.remove('disabled');
  }
}


// ─── Sub-navegação de Configurações ──────────────────────────────────────────

function inicializarSubNavegacao() {
  console.log('[CONFIG] Inicializando sub-navegação...');
  
  // Sub-navegação
  document.querySelectorAll('.config-subnav-item').forEach(item => {
    item.addEventListener('click', () => {
      const subpage = item.dataset.subpage;
      console.log('[CONFIG] Navegando para:', subpage);
      
      // Atualiza nav
      document.querySelectorAll('.config-subnav-item').forEach(i => i.classList.remove('active'));
      item.classList.add('active');
      
      // Atualiza conteúdo
      document.querySelectorAll('.config-subpage').forEach(p => p.classList.remove('active'));
      const targetPage = document.getElementById(`config-subpage-${subpage}`);
      if (targetPage) {
        targetPage.classList.add('active');
        console.log('[CONFIG] ✅ Sub-página ativada:', subpage);
      } else {
        console.error('[CONFIG] ❌ Sub-página não encontrada:', `config-subpage-${subpage}`);
      }
    });
  });
  
  console.log('[CONFIG] ✅ Sub-navegação inicializada');
}

document.addEventListener('DOMContentLoaded', () => {
  // Inicializa sub-navegação
  inicializarSubNavegacao();
  
  // Botão adicionar mensagem
  const btnAdicionar = document.getElementById('btnAdicionarMensagem');
  if (btnAdicionar) {
    btnAdicionar.addEventListener('click', adicionarMensagem);
    console.log('[CONFIG] ✅ Botão adicionar mensagem configurado');
  }
  
  // Botão importar mensagens
  const btnImportar = document.getElementById('btnImportarMensagens');
  const inputImportar = document.getElementById('inputImportarMensagens');
  
  if (btnImportar && inputImportar) {
    btnImportar.addEventListener('click', () => inputImportar.click());
    inputImportar.addEventListener('change', importarMensagensTXT);
    console.log('[CONFIG] ✅ Botão importar mensagens configurado');
  }
  
  // Carrega mensagens salvas
  carregarMensagens();
});

// ─── Sistema de Múltiplas Mensagens ──────────────────────────────────────────

let mensagensState = [];

function adicionarMensagem() {
  const novaMensagem = {
    id: Date.now(),
    texto: ''
  };
  
  mensagensState.push(novaMensagem);
  renderizarMensagens();
  
  // Foca no novo textarea
  setTimeout(() => {
    const textarea = document.querySelector(`[data-id="${novaMensagem.id}"] .mensagem-textarea`);
    if (textarea) textarea.focus();
  }, 100);
}

function importarMensagensTXT(event) {
  const arquivo = event.target.files[0];
  
  if (!arquivo) return;
  
  // Verifica se é .txt
  if (!arquivo.name.endsWith('.txt')) {
    alert('⚠️ Por favor, selecione um arquivo .txt');
    event.target.value = '';
    return;
  }
  
  const reader = new FileReader();
  
  reader.onload = function(e) {
    const conteudo = e.target.result;
    
    // Separa mensagens pelo delimitador |
    const mensagensImportadas = conteudo
      .split('|')
      .map(msg => msg.trim())
      .filter(msg => msg.length > 0);
    
    if (mensagensImportadas.length === 0) {
      alert('⚠️ Nenhuma mensagem encontrada no arquivo!\n\nCertifique-se de separar as mensagens com "|"');
      event.target.value = '';
      return;
    }
    
    // Confirma importação
    const confirmar = confirm(
      `📥 Importar ${mensagensImportadas.length} mensagem(ns)?\n\n` +
      `Isso vai ${mensagensState.length > 0 ? 'ADICIONAR às mensagens existentes' : 'criar novas mensagens'}.\n\n` +
      `Prévia das primeiras mensagens:\n` +
      mensagensImportadas.slice(0, 3).map((msg, i) => `${i + 1}. ${msg.substring(0, 50)}${msg.length > 50 ? '...' : ''}`).join('\n')
    );
    
    if (!confirmar) {
      event.target.value = '';
      return;
    }
    
    // Adiciona mensagens ao state
    mensagensImportadas.forEach(texto => {
      mensagensState.push({
        id: Date.now() + Math.random(), // Garante IDs únicos
        texto: texto
      });
    });
    
    renderizarMensagens();
    
    alert(`✅ ${mensagensImportadas.length} mensagem(ns) importada(s) com sucesso!\n\nTotal de mensagens: ${mensagensState.length}`);
    
    // Limpa input para permitir reimportar o mesmo arquivo
    event.target.value = '';
  };
  
  reader.onerror = function() {
    alert('❌ Erro ao ler o arquivo. Tente novamente.');
    event.target.value = '';
  };
  
  reader.readAsText(arquivo, 'UTF-8');
}

function removerMensagem(id) {
  if (mensagensState.length <= 1) {
    alert('⚠️ Você precisa ter pelo menos 1 mensagem!');
    return;
  }
  
  if (!confirm('Remover esta mensagem?')) return;
  
  mensagensState = mensagensState.filter(m => m.id !== id);
  renderizarMensagens();
}

function atualizarMensagem(id, texto) {
  const mensagem = mensagensState.find(m => m.id === id);
  if (mensagem) {
    mensagem.texto = texto;
  }
}

function renderizarMensagens() {
  const container = document.getElementById('mensagensContainer');
  
  if (mensagensState.length === 0) {
    container.innerHTML = `
      <div class="mensagens-empty">
        <div class="mensagens-empty-icon">📝</div>
        <div class="mensagens-empty-text">Nenhuma mensagem adicionada ainda</div>
        <button class="btn btn-primary" onclick="adicionarMensagem()">
          ➕ Adicionar Primeira Mensagem
        </button>
      </div>
    `;
    return;
  }
  
  container.innerHTML = mensagensState.map((msg, index) => `
    <div class="mensagem-item" data-id="${msg.id}">
      <div class="mensagem-item-header">
        <div class="mensagem-item-label">📝 Mensagem ${index + 1}</div>
        <div class="mensagem-item-actions">
          <button class="btn btn-secondary btn-sm btn-icon-only" 
                  onclick="duplicarMensagem(${msg.id})" 
                  title="Duplicar">
            📋
          </button>
          <button class="btn btn-danger btn-sm btn-icon-only" 
                  onclick="removerMensagem(${msg.id})"
                  title="Remover">
            🗑️
          </button>
        </div>
      </div>
      <textarea 
        class="mensagem-textarea" 
        placeholder="Digite a mensagem ${index + 1}..."
        oninput="atualizarMensagem(${msg.id}, this.value); atualizarContador(${msg.id}, this.value)"
      >${msg.texto}</textarea>
      <div class="mensagem-contador" id="contador-${msg.id}">
        ${msg.texto.length} caracteres
      </div>
    </div>
  `).join('');
}

function duplicarMensagem(id) {
  const mensagemOriginal = mensagensState.find(m => m.id === id);
  if (!mensagemOriginal) return;
  
  const novaMensagem = {
    id: Date.now(),
    texto: mensagemOriginal.texto
  };
  
  mensagensState.push(novaMensagem);
  renderizarMensagens();
}

function atualizarContador(id, texto) {
  const contador = document.getElementById(`contador-${id}`);
  if (contador) {
    contador.textContent = `${texto.length} caracteres`;
  }
}

async function carregarMensagens() {
  try {
    const res = await fetch('/api/disparo/config');
    const data = await res.json();
    
    if (data.ok && data.config) {
      // Se tem array de mensagens, usa ele
      if (data.config.mensagens && Array.isArray(data.config.mensagens)) {
        mensagensState = data.config.mensagens.map((texto, index) => ({
          id: Date.now() + index,
          texto: texto
        }));
      } 
      // Se tem mensagem única (formato antigo), converte
      else if (data.config.mensagem) {
        mensagensState = [{
          id: Date.now(),
          texto: data.config.mensagem
        }];
      }
      // Se não tem nada, cria uma vazia
      else {
        mensagensState = [{
          id: Date.now(),
          texto: ''
        }];
      }
      
      renderizarMensagens();
    }
  } catch (err) {
    console.error('Erro ao carregar mensagens:', err);
    // Cria mensagem vazia em caso de erro
    mensagensState = [{
      id: Date.now(),
      texto: ''
    }];
    renderizarMensagens();
  }
}


// ═══════════════════════════════════════════════════════════════════════════
// GERENCIAMENTO DE MÚLTIPLAS SESSÕES WHATSAPP
// ═══════════════════════════════════════════════════════════════════════════

let sessoesState = {
  sessoes: [],
  rodizio: {
    ativo: true,
    limite_por_numero: 40,
    estrategia: 'aleatorio',
    resetar_meia_noite: true
  },
  estatisticas: null
};

/**
 * Carrega sessões do servidor
 */
async function carregarSessoes() {
  console.log('[DEBUG] Carregando sessões...');
  try {
    const res = await fetch('/api/sessoes');
    console.log('[DEBUG] Response status:', res.status);
    const data = await res.json();
    console.log('[DEBUG] Dados recebidos:', data);
    
    // Adapta resposta (tanto do formato novo quanto antigo)
    if (data.ok && data.sessoes) {
      sessoesState.sessoes = data.sessoes || [];
      sessoesState.rodizio = data.rodizio || sessoesState.rodizio;
      sessoesState.estatisticas = data.estatisticas || null;
      
      console.log('[DEBUG] Sessões carregadas:', sessoesState.sessoes.length);
      
      renderizarSessoes();
      atualizarEstatisticasSessoes();
      atualizarConfigRodizio();
    } else {
      console.error('[DEBUG] Formato de resposta inválido:', data);
    }
  } catch (err) {
    console.error('[DEBUG] Erro ao carregar sessões:', err);
  }
}

/**
 * Renderiza lista de sessões
 */
function renderizarSessoes() {
  console.log('[DEBUG renderizarSessoes] Iniciando renderização...');
  console.log('[DEBUG renderizarSessoes] sessoesState:', JSON.stringify(sessoesState, null, 2));
  
  const container = document.getElementById('sessoesContainer');
  
  if (!sessoesState.sessoes || sessoesState.sessoes.length === 0) {
    console.log('[DEBUG renderizarSessoes] Nenhuma sessão encontrada');
    container.innerHTML = `
      <div class="sessoes-empty">
        <div class="sessoes-empty-icon">📱</div>
        <div class="sessoes-empty-text">Nenhuma sessão WhatsApp configurada</div>
        <div class="sessoes-empty-text" style="font-size: 13px; margin-top: 10px;">
          Clique em "Adicionar Novo Número" para começar
        </div>
      </div>
    `;
    return;
  }
  
  console.log('[DEBUG renderizarSessoes] Renderizando', sessoesState.sessoes.length, 'sessões');
  
  container.innerHTML = sessoesState.sessoes.map(sessao => {
    const percentual = sessao.limiteDaily > 0 
      ? (sessao.mensagensHoje / sessao.limiteDaily * 100).toFixed(1)
      : 0;
    
    const statusClass = sessao.status === 'conectado' ? 'conectada' 
                      : sessao.status === 'conectando' ? 'conectando' 
                      : 'desconectada';
    
    const statusText = sessao.status === 'conectado' ? 'Conectada' 
                     : sessao.status === 'conectando' ? 'Conectando...' 
                     : 'Desconectada';
    
    return `
      <div class="sessao-card ${statusClass}">
        <div class="sessao-header">
          <div class="sessao-info">
            <div class="sessao-id">📱 ${sessao.id}</div>
            <div class="sessao-numero">
              ${sessao.numero || '⏳ Aguardando conexão...'}
            </div>
          </div>
          <div class="sessao-status-badge ${statusClass}">
            ${statusText}
          </div>
        </div>
        
        ${sessao.status === 'conectando' && sessao.qrCode ? `
          <div class="sessao-qr-container">
            <img src="${sessao.qrCode}" alt="QR Code">
            <div class="sessao-qr-instrucoes">
              📱 Escaneie com seu WhatsApp<br>
              <small>WhatsApp → Aparelhos conectados → Conectar</small>
            </div>
          </div>
        ` : ''}
        
        ${sessao.status === 'conectado' ? `
          <div class="sessao-contador">
            <div class="sessao-contador-label">Mensagens Hoje</div>
            <div class="sessao-contador-valor">
              <span class="atual">${sessao.mensagensHoje}</span> / ${sessao.limiteDaily}
            </div>
            <div class="sessao-contador-progresso">
              <div class="sessao-contador-progresso-fill" style="width: ${percentual}%"></div>
            </div>
          </div>
        ` : ''}
        
        <div class="sessao-actions">
          ${sessao.status === 'desconectado' || sessao.status === 'conectando' ? `
            <button class="btn btn-primary" onclick="conectarSessao('${sessao.id}')">
              🔗 ${sessao.status === 'conectando' ? 'Recarregar QR' : 'Conectar'}
            </button>
          ` : ''}
          
          ${sessao.status === 'conectado' ? `
            <button class="btn btn-warning" onclick="desconectarSessao('${sessao.id}')">
              🔌 Desconectar
            </button>
          ` : ''}
          
          <button class="btn btn-danger" onclick="removerSessao('${sessao.id}')">
            🗑️ Remover
          </button>
        </div>
      </div>
    `;
  }).join('');
}

/**
 * Atualiza estatísticas do rodízio
 */
function atualizarEstatisticasSessoes() {
  if (!sessoesState.estatisticas) return;
  
  const stats = sessoesState.estatisticas;
  
  document.getElementById('totalSessoes').textContent = stats.total || 0;
  document.getElementById('sessoesConectadas').textContent = stats.conectadas || 0;
  document.getElementById('totalMensagensHoje').textContent = stats.mensagensEnviadas || 0;
  document.getElementById('limiteTotalDiario').textContent = stats.limiteTotal || 0;
  
  const percentual = stats.percentualUso || 0;
  document.getElementById('progressoPercentual').textContent = `${percentual}%`;
  document.getElementById('progressoFill').style.width = `${percentual}%`;
  
  // Muda cor da barra conforme uso
  const fill = document.getElementById('progressoFill');
  if (percentual >= 90) {
    fill.style.background = 'linear-gradient(90deg, var(--danger) 0%, var(--warning) 100%)';
  } else if (percentual >= 70) {
    fill.style.background = 'linear-gradient(90deg, var(--warning) 0%, var(--primary) 100%)';
  } else {
    fill.style.background = 'linear-gradient(90deg, var(--primary) 0%, var(--success) 100%)';
  }
}

/**
 * Atualiza campos de configuração de rodízio
 */
function atualizarConfigRodizio() {
  document.getElementById('rodizioLimite').value = sessoesState.rodizio.limite_por_numero || 40;
  
  const estrategia = sessoesState.rodizio.estrategia || 'aleatorio';
  document.querySelector(`input[name="estrategia"][value="${estrategia}"]`).checked = true;
  
  document.getElementById('rodizioResetarMeiaNoite').checked = 
    sessoesState.rodizio.resetar_meia_noite !== false;
}

/**
 * Adiciona nova sessão
 */
async function adicionarSessao() {
  const limiteDaily = parseInt(document.getElementById('rodizioLimite').value) || 40;
  
  if (!confirm(`Adicionar novo número WhatsApp?\n\nLimite diário: ${limiteDaily} msgs/dia`)) {
    return;
  }
  
  try {
    const res = await fetch('/api/sessoes/adicionar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ limiteDaily })
    });
    
    const data = await res.json();
    
    if (data.ok) {
      alert(`✅ ${data.mensagem}\n\nAgora clique em "Conectar" para gerar o QR code.`);
      await carregarSessoes();
    } else {
      alert(`❌ Erro: ${data.erro}`);
    }
  } catch (err) {
    console.error('Erro ao adicionar sessão:', err);
    alert('❌ Erro ao adicionar sessão. Veja o console.');
  }
}

/**
 * Conecta sessão (gera QR code)
 */
async function conectarSessao(sessionId) {
  try {
    const res = await fetch(`/api/sessoes/${sessionId}/conectar`, {
      method: 'POST'
    });
    
    const data = await res.json();
    
    if (data.ok) {
      await carregarSessoes();
    } else {
      alert(`❌ Erro: ${data.erro}`);
    }
  } catch (err) {
    console.error('Erro ao conectar sessão:', err);
    alert('❌ Erro ao conectar sessão. Veja o console.');
  }
}

/**
 * Desconecta sessão
 */
async function desconectarSessao(sessionId) {
  if (!confirm(`Desconectar ${sessionId}?`)) return;
  
  try {
    const res = await fetch(`/api/sessoes/${sessionId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'desconectado' })
    });
    
    const data = await res.json();
    
    if (data.ok) {
      alert('✅ Sessão desconectada');
      await carregarSessoes();
    } else {
      alert(`❌ Erro: ${data.erro}`);
    }
  } catch (err) {
    console.error('Erro ao desconectar sessão:', err);
    alert('❌ Erro ao desconectar sessão. Veja o console.');
  }
}

/**
 * Remove sessão
 */
async function removerSessao(sessionId) {
  if (!confirm(`⚠️ Remover ${sessionId}?\n\nIsso é PERMANENTE e irá desconectar o WhatsApp.`)) {
    return;
  }
  
  try {
    const res = await fetch(`/api/sessoes/${sessionId}`, {
      method: 'DELETE'
    });
    
    const data = await res.json();
    
    if (data.ok) {
      alert('✅ Sessão removida com sucesso');
      await carregarSessoes();
    } else {
      alert(`❌ Erro: ${data.erro}`);
    }
  } catch (err) {
    console.error('Erro ao remover sessão:', err);
    alert('❌ Erro ao remover sessão. Veja o console.');
  }
}

/**
 * Salva configurações de rodízio
 */
async function salvarConfigRodizio() {
  const limiteInput = document.getElementById('rodizioLimite');
  const estrategiaInput = document.querySelector('input[name="estrategia"]:checked');
  const resetarInput = document.getElementById('rodizioResetarMeiaNoite');
  
  const limite_por_numero = parseInt(limiteInput.value);
  const estrategia = estrategiaInput.value;
  const resetar_meia_noite = resetarInput.checked;
  
  if (limite_por_numero < 10 || limite_por_numero > 100) {
    alert('⚠️ Limite deve estar entre 10 e 100 msgs/dia');
    return;
  }
  
  try {
    const res = await fetch('/api/rodizio/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        limite_por_numero,
        estrategia,
        resetar_meia_noite
      })
    });
    
    const data = await res.json();
    
    if (data.ok) {
      alert(`✅ Configurações salvas!\n\n` +
            `• Limite: ${limite_por_numero} msgs/dia por número\n` +
            `• Estratégia: ${estrategia}\n` +
            `• Reset automático: ${resetar_meia_noite ? 'Sim' : 'Não'}`);
      
      await carregarSessoes();
    } else {
      alert(`❌ Erro: ${data.erro}`);
    }
  } catch (err) {
    console.error('Erro ao salvar config:', err);
    alert('❌ Erro ao salvar configurações. Veja o console.');
  }
}

/**
 * Reseta contadores manualmente
 */
async function resetarContadores() {
  if (!confirm('🔄 Resetar contadores de TODAS as sessões?\n\nTodos os contadores voltarão para 0/X.')) {
    return;
  }
  
  try {
    const res = await fetch('/api/rodizio/resetar', {
      method: 'POST'
    });
    
    const data = await res.json();
    
    if (data.ok) {
      alert(`✅ Contadores resetados!\n\nTotal de mensagens ontem: ${data.totalAnterior}`);
      await carregarSessoes();
    } else {
      alert(`❌ Erro: ${data.erro}`);
    }
  } catch (err) {
    console.error('Erro ao resetar contadores:', err);
    alert('❌ Erro ao resetar contadores. Veja o console.');
  }
}

// Event Listeners para página WhatsApp
document.addEventListener('DOMContentLoaded', () => {
  const btnAdicionarSessao = document.getElementById('btnAdicionarSessao');
  const btnSalvarRodizio = document.getElementById('btnSalvarRodizio');
  const btnResetarContadores = document.getElementById('btnResetarContadores');
  
  if (btnAdicionarSessao) {
    btnAdicionarSessao.addEventListener('click', adicionarSessao);
  }
  
  if (btnSalvarRodizio) {
    btnSalvarRodizio.addEventListener('click', salvarConfigRodizio);
  }
  
  if (btnResetarContadores) {
    btnResetarContadores.addEventListener('click', resetarContadores);
  }
  
  // Carrega sessões quando abre a página WhatsApp
  const pageWhatsApp = document.getElementById('page-whatsapp');
  if (pageWhatsApp) {
    // Observer para detectar quando página fica visível
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.target.classList.contains('active')) {
          carregarSessoes();
        }
      });
    });
    
    observer.observe(pageWhatsApp, {
      attributes: true,
      attributeFilter: ['class']
    });
    
    // Carrega imediatamente se já estiver ativa
    if (pageWhatsApp.classList.contains('active')) {
      carregarSessoes();
    }
  }
  
  // Atualiza sessões a cada 30 segundos
  setInterval(() => {
    const pageWhatsApp = document.getElementById('page-whatsapp');
    if (pageWhatsApp && pageWhatsApp.classList.contains('active')) {
      carregarSessoes();
    }
  }, 30000);
});


// ═══════════════════════════════════════════════════════════════════════════
// SESSÕES NO DASHBOARD
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Carrega e renderiza sessões no dashboard principal
 */
async function carregarSessoesDashboard() {
  console.log('[DEBUG] Carregando sessões no dashboard...');
  try {
    const res = await fetch('/api/sessoes');
    const data = await res.json();
    
    console.log('[DEBUG] Dashboard data:', data);
    
    if (data.ok && data.sessoes) {
      renderizarSessoesDashboard(data.sessoes || []);
    }
  } catch (err) {
    console.error('[DEBUG] Erro ao carregar sessões no dashboard:', err);
    const container = document.getElementById('sessoesDashboard');
    if (container) {
      container.innerHTML = '<div class="sessao-dashboard-loading">Erro ao carregar sessões</div>';
    }
  }
}

/**
 * Renderiza sessões no dashboard
 */
function renderizarSessoesDashboard(sessoes) {
  const container = document.getElementById('sessoesDashboard');
  if (!container) return;
  
  if (!sessoes || sessoes.length === 0) {
    container.innerHTML = `
      <div class="sessao-dashboard-empty">
        <div class="sessao-dashboard-empty-icon">📱</div>
        <div class="sessao-dashboard-empty-text">
          Nenhuma sessão WhatsApp configurada
        </div>
        <a href="#" class="btn btn-sm btn-primary" onclick="showPage('whatsapp'); return false;">
          Configurar Sessões
        </a>
      </div>
    `;
    return;
  }
  
  // Detecta qual sessão foi usada por último (baseado em ultimoEnvio)
  let sessaoEmUso = null;
  let ultimoEnvioMaisRecente = 0;
  
  sessoes.forEach(sessao => {
    if (sessao.ultimoEnvio && sessao.ultimoEnvio > ultimoEnvioMaisRecente) {
      ultimoEnvioMaisRecente = sessao.ultimoEnvio;
      sessaoEmUso = sessao.id;
    }
  });
  
  container.innerHTML = sessoes.map(sessao => {
    const percentual = sessao.limiteDaily > 0 
      ? (sessao.mensagensHoje / sessao.limiteDaily * 100).toFixed(0)
      : 0;
    
    const statusClass = sessao.status === 'conectado' ? 'conectada' 
                      : sessao.status === 'conectando' ? 'conectando' 
                      : 'desconectada';
    
    const emUso = sessao.id === sessaoEmUso ? 'em-uso' : '';
    
    const statusIcon = sessao.status === 'conectado' ? '✅' 
                     : sessao.status === 'conectando' ? '⏳' 
                     : '⚪';
    
    return `
      <div class="sessao-dashboard-item ${statusClass} ${emUso}">
        <div class="sessao-dashboard-icon">${statusIcon}</div>
        <div class="sessao-dashboard-info">
          <div class="sessao-dashboard-id">${sessao.id}</div>
          ${sessao.numero ? `
            <div class="sessao-dashboard-numero">${sessao.numero}</div>
          ` : ''}
          ${sessao.status === 'conectado' ? `
            <div class="sessao-dashboard-contador">
              ${sessao.mensagensHoje}/${sessao.limiteDaily} msgs (${percentual}%)
            </div>
          ` : `
            <div class="sessao-dashboard-contador">
              ${sessao.status === 'conectando' ? 'Aguardando QR...' : 'Desconectada'}
            </div>
          `}
        </div>
        ${emUso ? '<div class="sessao-dashboard-badge em-uso">Em Uso</div>' : ''}
      </div>
    `;
  }).join('');
}

/**
 * Adiciona carregamento de sessões ao dashboard
 */
function inicializarSessoesDashboard() {
  const pageDashboard = document.getElementById('page-dashboard');
  if (!pageDashboard) return;
  
  // Observer para detectar quando dashboard fica visível
  const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      if (mutation.target.classList.contains('active')) {
        carregarSessoesDashboard();
      }
    });
  });
  
  observer.observe(pageDashboard, {
    attributes: true,
    attributeFilter: ['class']
  });
  
  // Carrega imediatamente se dashboard já estiver ativo
  if (pageDashboard.classList.contains('active')) {
    carregarSessoesDashboard();
  }
  
  // Atualiza sessões no dashboard a cada 15 segundos
  setInterval(() => {
    if (pageDashboard.classList.contains('active')) {
      carregarSessoesDashboard();
    }
  }, 15000);
}

// Inicializa quando página carregar
document.addEventListener('DOMContentLoaded', () => {
  inicializarSessoesDashboard();
});
