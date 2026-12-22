// admin.js - Manejo Integral con Persistencia Total (Server + LocalStorage + Backup/Restore)
const socket = io();

// Elementos DOM de Conexión
const socketDot = document.getElementById('socket-dot');
const socketDotMobile = document.getElementById('socket-dot-mobile');
const socketStatus = document.getElementById('socket-status');
const dbDot = document.getElementById('db-dot');
const dbStatusText = document.getElementById('db-status-text');

async function checkDbStatus() {
  try {
    const res = await fetch('/api/db-status');
    const data = await res.json();
    if (data && data.isPostgresConnected) {
      if (dbDot) {
        dbDot.className = 'w-2.5 h-2.5 rounded-full bg-cyber-green shadow-[0_0_8px_#00ff66]';
      }
      if (dbStatusText) {
        dbStatusText.textContent = 'PostgreSQL Conectado';
        dbStatusText.className = 'text-cyber-green font-bold';
      }
    } else {
      if (dbDot) {
        dbDot.className = 'w-2.5 h-2.5 rounded-full bg-amber-400';
      }
      if (dbStatusText) {
        dbStatusText.textContent = (data && data.hasDatabaseUrl) ? 'SQL: Error Conexión' : 'Almacenamiento Local';
        dbStatusText.className = 'text-amber-400 font-medium';
      }
    }
  } catch (e) {
    if (dbDot) dbDot.className = 'w-2.5 h-2.5 rounded-full bg-gray-500';
    if (dbStatusText) dbStatusText.textContent = 'SQL: Verificando...';
  }
}
checkDbStatus();
setInterval(checkDbStatus, 15000);

// Elementos DOM de Ajustes y Acciones Maestras
const scalePills = document.getElementById('scale-pills');
const autohidePills = document.getElementById('autohide-pills');
const btnLaunchBothPrepared = document.getElementById('btn-launch-both-prepared');
const btnHideBoth = document.getElementById('btn-hide-both');

// Escenas de Pantalla Completa DOM
const sceneActiveIndicator = document.getElementById('scene-active-indicator');
const sceneActiveDot = document.getElementById('scene-active-dot');
const sceneActiveText = document.getElementById('scene-active-text');
const btnSceneStarting = document.getElementById('btn-scene-starting');
const btnSceneBrb = document.getElementById('btn-scene-brb');
const btnSceneEnded = document.getElementById('btn-scene-ended');
const btnHideScene = document.getElementById('btn-hide-scene');

// Overlay Superior Dinámico (HUD BirraVerde) DOM
const topHudStatusBadge = document.getElementById('top-hud-status-badge');
const btnToggleTopHud = document.getElementById('btn-toggle-top-hud');
const iconTopHudToggle = document.getElementById('icon-top-hud-toggle');
const textTopHudToggle = document.getElementById('text-top-hud-toggle');
const btnToggleTopHudSpectrum = document.getElementById('btn-toggle-top-hud-spectrum');
const textTopHudSpectrum = document.getElementById('text-top-hud-spectrum');
const topHudSpectrumStatusBadge = document.getElementById('top-hud-spectrum-status-badge');
const btnCfgCardTopHudSpectrum = document.getElementById('btn-cfg-card-top-hud-spectrum');
const textCfgCardTopHudSpectrum = document.getElementById('text-cfg-card-top-hud-spectrum');
const inputTopHudText = document.getElementById('input-top-hud-text');
const btnSaveTopHudText = document.getElementById('btn-save-top-hud-text');
const btnTestFollow = document.getElementById('btn-test-follow');
const btnTestDonation = document.getElementById('btn-test-donation');
const btnTestComment = document.getElementById('btn-test-comment');

// Overlay Inferior de Chat Destacado y TTS DOM
const inputChatPrefix = document.getElementById('input-chat-prefix');
const btnToggleTts = document.getElementById('btn-toggle-tts');
const iconTtsToggle = document.getElementById('icon-tts-toggle');
const textTtsToggle = document.getElementById('text-tts-toggle');
const selectTtsVoice = document.getElementById('select-tts-voice');
const selectTtsPitch = document.getElementById('select-tts-pitch');
const selectTtsRate = document.getElementById('select-tts-rate');
const selectTtsStyle = document.getElementById('select-tts-style');
const btnPreviewVoiceSample = document.getElementById('btn-preview-voice-sample');
const voiceDetectedCount = document.getElementById('voice-detected-count');
const inputAnnouncementUser = document.getElementById('input-announcement-user');
const inputAnnouncementText = document.getElementById('input-announcement-text');
const btnSendAnnouncement = document.getElementById('btn-send-announcement');
const btnHideAnnouncement = document.getElementById('btn-hide-announcement');

// Navbar y Navegación de Pestañas
const navTabMain = document.getElementById('nav-tab-main');
const navTabMulticam = document.getElementById('nav-tab-multicam');
const navTabAnimations = document.getElementById('nav-tab-animations');
const navTabAnnouncements = document.getElementById('nav-tab-announcements');
const navTabMusic = document.getElementById('nav-tab-music');
const navTabMods = document.getElementById('nav-tab-mods');
const navTabConfig = document.getElementById('nav-tab-config');
const navBadgeVs = document.getElementById('nav-badge-vs');
const navBadgeMulticamCount = document.getElementById('nav-badge-multicam-count');
const navBadgeEventCd = document.getElementById('nav-badge-event-cd');
const navBadgeMusic = document.getElementById('nav-badge-music');
const navBadgeModsAlert = document.getElementById('nav-badge-mods-alert');
const navBadgeModsUnread = document.getElementById('nav-badge-mods-unread');
const tabPanelMain = document.getElementById('tab-panel-main');
const tabPanelMulticam = document.getElementById('tab-panel-multicam');
const tabPanelAnimations = document.getElementById('tab-panel-animations');
const tabPanelAnnouncements = document.getElementById('tab-panel-announcements');
const tabPanelMusic = document.getElementById('tab-panel-music');
const tabPanelMods = document.getElementById('tab-panel-mods');
const tabPanelConfig = document.getElementById('tab-panel-config');

// Elementos DOM del Sistema Multicam
const multicamGuestLink = document.getElementById('multicam-guest-link');
const btnCopyGuestLink = document.getElementById('btn-copy-guest-link');
const multicamObsLink = document.getElementById('multicam-obs-link');
const btnCopyMulticamObs = document.getElementById('btn-copy-multicam-obs');
const currentSceneLabel = document.getElementById('current-scene-label');
const multicamAdminPeersList = document.getElementById('multicam-admin-peers-list');
const multicamPeersEmpty = document.getElementById('multicam-peers-empty');
const multicamPeersBadge = document.getElementById('multicam-peers-badge');
const multicamOnlineCount = document.getElementById('multicam-online-count');
const btnReloadMulticamPreview = document.getElementById('btn-reload-multicam-preview');
const multicamPreviewIframe = document.getElementById('multicam-preview-iframe');

// Banco de Animaciones: VS Boxeo (La Velada del Caos) DOM
const cardSceneVelada = document.getElementById('card-scene-velada');
const btnToggleVeladaPanel = document.getElementById('btn-toggle-velada-panel');
const textToggleVeladaPanel = document.getElementById('text-toggle-velada-panel');
const iconToggleVeladaPanel = document.getElementById('icon-toggle-velada-panel');
const btnCollapseVeladaPanel = document.getElementById('btn-collapse-velada-panel');
const sceneModuleVelada = document.getElementById('scene-module-velada');
const badgeVeladaStatus = document.getElementById('badge-velada-status');
const labelFightsCount = document.getElementById('label-fights-count');
const vsActiveIndicator = document.getElementById('vs-active-indicator');
const vsActiveDot = document.getElementById('vs-active-dot');
const vsActiveText = document.getElementById('vs-active-text');
const selectFightActive = document.getElementById('select-fight-active');
const btnLaunchVs = document.getElementById('btn-launch-vs');
const btnHideVs = document.getElementById('btn-hide-vs');
const btnOpenCreateFight = document.getElementById('btn-open-create-fight');
const btnOpenEditFight = document.getElementById('btn-open-edit-fight');
const fightPreviewStrip = document.getElementById('fight-preview-strip');

// Banco de Animaciones: Escena Multicam en Vivo DOM
const cardSceneMulticam = document.getElementById('card-scene-multicam');
const btnToggleMulticamPanel = document.getElementById('btn-toggle-multicam-panel');
const textToggleMulticamPanel = document.getElementById('text-toggle-multicam-panel');
const iconToggleMulticamPanel = document.getElementById('icon-toggle-multicam-panel');
const btnCollapseMulticamPanel = document.getElementById('btn-collapse-multicam-panel');
const sceneModuleMulticam = document.getElementById('scene-module-multicam');
const badgeMulticamStatus = document.getElementById('badge-multicam-status');
const labelMulticamActiveCount = document.getElementById('label-multicam-active-count');
const multicamActiveIndicator = document.getElementById('multicam-active-indicator');
const multicamActiveDot = document.getElementById('multicam-active-dot');
const multicamActiveText = document.getElementById('multicam-active-text');
const selectMulticamSceneQuick = document.getElementById('select-multicam-scene-quick');
const btnLaunchMulticamScene = document.getElementById('btn-launch-multicam-scene');
const btnHideMulticamScene = document.getElementById('btn-hide-multicam-scene');

// Modal de Combate Boxeo DOM
const fightModal = document.getElementById('fight-modal');
const fightModalTitle = document.getElementById('fight-modal-title');
const btnCloseFightModal = document.getElementById('btn-close-fight-modal');
const btnCancelFightModal = document.getElementById('btn-cancel-fight-modal');
const fightForm = document.getElementById('fight-form');
const fightFormId = document.getElementById('fight-form-id');
const fightFormTitle = document.getElementById('fight-form-title');
const fightFormCategory = document.getElementById('fight-form-category');
const fightFormRounds = document.getElementById('fight-form-rounds');

// Peleador 1 Form DOM
const fightF1Corner = document.getElementById('fight-f1-corner');
const fightF1Name = document.getElementById('fight-f1-name');
const fightF1Nick = document.getElementById('fight-f1-nick');
const fightF1Wins = document.getElementById('fight-f1-wins');
const fightF1Draws = document.getElementById('fight-f1-draws');
const fightF1Losses = document.getElementById('fight-f1-losses');
const fightF1Weight = document.getElementById('fight-f1-weight');
const fightF1Height = document.getElementById('fight-f1-height');
const fightF1PreviewImg = document.getElementById('fight-f1-preview-img');
const fightF1PreviewVideo = document.getElementById('fight-f1-preview-video');
const fightF1File = document.getElementById('fight-f1-file');
const fightF1PhotoUrl = document.getElementById('fight-f1-photo-url');

// Peleador 2 Form DOM
const fightF2Corner = document.getElementById('fight-f2-corner');
const fightF2Name = document.getElementById('fight-f2-name');
const fightF2Nick = document.getElementById('fight-f2-nick');
const fightF2Wins = document.getElementById('fight-f2-wins');
const fightF2Draws = document.getElementById('fight-f2-draws');
const fightF2Losses = document.getElementById('fight-f2-losses');
const fightF2Weight = document.getElementById('fight-f2-weight');
const fightF2Height = document.getElementById('fight-f2-height');
const fightF2PreviewImg = document.getElementById('fight-f2-preview-img');
const fightF2PreviewVideo = document.getElementById('fight-f2-preview-video');
const fightF2File = document.getElementById('fight-f2-file');
const fightF2PhotoUrl = document.getElementById('fight-f2-photo-url');

const btnSaveFight = document.getElementById('btn-save-fight');
const btnSaveAndLaunchFight = document.getElementById('btn-save-and-launch-fight');

// Slot Izquierdo DOM
const badgeLeft = document.getElementById('badge-left');
const dotLeft = document.getElementById('dot-left');
const textLeft = document.getElementById('text-left');
const liveNameLeft = document.getElementById('live-name-left');
const liveNickLeft = document.getElementById('live-nick-left');
const btnHideLeft = document.getElementById('btn-hide-left');

const selectQueueLeft = document.getElementById('select-queue-left');
const queueNameLeft = document.getElementById('queue-name-left');
const queueNickLeft = document.getElementById('queue-nick-left');
const queueHandleLeft = document.getElementById('queue-handle-left');
const btnLaunchPreparedLeft = document.getElementById('btn-launch-prepared-left');

// Slot Derecho DOM
const badgeRight = document.getElementById('badge-right');
const dotRight = document.getElementById('dot-right');
const textRight = document.getElementById('text-right');
const liveNameRight = document.getElementById('live-name-right');
const liveNickRight = document.getElementById('live-nick-right');
const btnHideRight = document.getElementById('btn-hide-right');

const selectQueueRight = document.getElementById('select-queue-right');
const queueNameRight = document.getElementById('queue-name-right');
const queueNickRight = document.getElementById('queue-nick-right');
const queueHandleRight = document.getElementById('queue-handle-right');
const btnLaunchPreparedRight = document.getElementById('btn-launch-prepared-right');

// Monitor Preview & Control de Visibilidad
const previewContainer = document.getElementById('preview-container');
const previewIframe = document.getElementById('preview-iframe');
const btnRefreshPreview = document.getElementById('btn-refresh-preview');
const btnCopyObs = document.getElementById('btn-copy-obs');
const colMonitor = document.getElementById('col-monitor');
const colSlotLeft = document.getElementById('col-slot-left');
const colSlotRight = document.getElementById('col-slot-right');
const btnToggleMonitor = document.getElementById('btn-toggle-monitor');
const btnHideMonitorCard = document.getElementById('btn-hide-monitor-card');
const textToggleMonitor = document.getElementById('text-toggle-monitor');
const iconToggleMonitor = document.getElementById('icon-toggle-monitor');

// Deck de Presentadores y Modales
const presentersGrid = document.getElementById('presenters-grid');
const inputPresentersSearch = document.getElementById('input-presenters-search');
const btnClearPresentersSearch = document.getElementById('btn-clear-presenters-search');
const presentersDeckCounter = document.getElementById('presenters-deck-counter');
const presentersPagination = document.getElementById('presenters-pagination');
const presentersPaginationInfo = document.getElementById('presenters-pagination-info');
const presentersPageNumbers = document.getElementById('presenters-page-numbers');
const btnPresentersPrev = document.getElementById('btn-presenters-prev');
const btnPresentersNext = document.getElementById('btn-presenters-next');
const btnOpenCreateModal = document.getElementById('btn-open-create-modal');
const presenterModal = document.getElementById('presenter-modal');
const btnCloseModal = document.getElementById('btn-close-modal');
const btnCancelModal = document.getElementById('btn-cancel-modal');
const presenterForm = document.getElementById('presenter-form');
const modalTitle = document.getElementById('modal-title');

// Formulario
const formId = document.getElementById('form-id');
const formName = document.getElementById('form-name');
const formNick = document.getElementById('form-nick');
const formHandle = document.getElementById('form-handle');
const formRole = document.getElementById('form-role');
const formAccentColor = document.getElementById('form-accent-color');
const formDefaultSide = document.getElementById('form-default-side');

// Modal OBS
const obsModal = document.getElementById('obs-modal');
const btnCloseObsModal = document.getElementById('btn-close-obs-modal');
const obsUrlInput = document.getElementById('obs-url-input');
const btnCopyUrlInside = document.getElementById('btn-copy-url-inside');

// Backup & Restore
const btnExportBackup = document.getElementById('btn-export-backup');
const inputImportBackup = document.getElementById('input-import-backup');
const toastContainer = document.getElementById('toast-container');

// Claves de LocalStorage
const LS_PRESENTERS_KEY = 'birraverde_stream_presenters_v1';
const LS_SETTINGS_KEY = 'birraverde_stream_settings_v1';
const LS_MONITOR_VISIBLE_KEY = 'birraverde_stream_monitor_visible_v1';
const LS_FIGHTS_KEY = 'velada_caos_fights_v1';

// Estado local reactivo
let presentersList = [];
let fightsList = [];
let selectedFightId = null;
let currentLiveState = {
  left: { isVisible: false, presenter: null },
  right: { isVisible: false, presenter: null },
  queue: { left: null, right: null },
  scale: 65,
  defaultAutoHide: 5
};
let currentAutoHide = 5;

// ============================================================
// SISTEMA DE NOTIFICACIONES TOAST
// ============================================================
function showToast(message, type = 'success') {
  if (!toastContainer) return;
  const toast = document.createElement('div');
  const bgClass = type === 'error' 
    ? 'bg-red-950/90 border-red-500 text-red-200' 
    : 'bg-black/90 border-cyber-green text-white shadow-[0_0_15px_rgba(0,255,102,0.3)]';

  toast.className = `pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-xl border ${bgClass} text-xs font-chakra font-bold tracking-wide backdrop-blur-md transition-all duration-300 transform translate-y-2 opacity-0`;
  toast.innerHTML = `
    <div class="flex items-center gap-2">
      <span class="w-2 h-2 rounded-full ${type === 'error' ? 'bg-red-400' : 'bg-cyber-green animate-pulse'}"></span>
      <span>${message}</span>
    </div>
  `;

  toastContainer.appendChild(toast);

  // Animación de entrada
  requestAnimationFrame(() => {
    toast.classList.remove('translate-y-2', 'opacity-0');
    toast.classList.add('translate-y-0', 'opacity-100');
  });

  // Salida automática en 3.5 segundos
  setTimeout(() => {
    toast.classList.add('opacity-0', 'translate-y-2');
    setTimeout(() => {
      if (toast.parentElement) toast.parentElement.removeChild(toast);
    }, 300);
  }, 3500);
}

// ============================================================
// CARGA INICIAL DESDE LOCALSTORAGE (Cero parpadeo al recargar)
// ============================================================
function loadFromLocalStorage() {
  try {
    const rawPres = localStorage.getItem(LS_PRESENTERS_KEY);
    if (rawPres) {
      const parsedPres = JSON.parse(rawPres);
      if (Array.isArray(parsedPres) && parsedPres.length > 0) {
        presentersList = parsedPres;
      }
    }

    const rawSettings = localStorage.getItem(LS_SETTINGS_KEY);
    if (rawSettings) {
      const parsedSettings = JSON.parse(rawSettings);
      if (typeof parsedSettings.scale === 'number') {
        currentLiveState.scale = parsedSettings.scale;
        updateScaleUI(parsedSettings.scale);
      }
      if (typeof parsedSettings.defaultAutoHide === 'number') {
        currentAutoHide = parsedSettings.defaultAutoHide;
        currentLiveState.defaultAutoHide = parsedSettings.defaultAutoHide;
        updateAutoHideUI(currentAutoHide);
      }
    }

    const rawMonitorVisible = localStorage.getItem(LS_MONITOR_VISIBLE_KEY);
    if (rawMonitorVisible === 'false') {
      setMonitorVisibility(false, false);
    }

    const rawFights = localStorage.getItem(LS_FIGHTS_KEY);
    if (rawFights) {
      try {
        const parsedFights = JSON.parse(rawFights);
        if (Array.isArray(parsedFights) && parsedFights.length > 0) {
          fightsList = parsedFights;
          if (!selectedFightId) selectedFightId = fightsList[0].id;
          renderFightsSelect();
          renderFightPreview();
          if (typeof renderFightsDeck === 'function') renderFightsDeck();
        }
      } catch (e) {}
    }
  } catch (err) {
    console.warn('Error leyendo LocalStorage:', err);
  }
}

function saveToLocalStorage() {
  try {
    localStorage.setItem(LS_PRESENTERS_KEY, JSON.stringify(presentersList));
    localStorage.setItem(LS_SETTINGS_KEY, JSON.stringify({
      scale: currentLiveState.scale,
      defaultAutoHide: currentAutoHide,
      queue: {
        leftId: currentLiveState.queue?.left?.id || null,
        rightId: currentLiveState.queue?.right?.id || null
      }
    }));
  } catch (err) {
    console.warn('Error guardando en LocalStorage:', err);
  }
}

// ============================================================
// RENDERIZADO Y CONTROL DE UI
// ============================================================
function refreshIcons() {
  if (window.lucide) window.lucide.createIcons();
}

function adjustPreviewScale() {
  const containers = [
    previewContainer,
    document.getElementById('multicam-preview-container')
  ];
  containers.forEach((container) => {
    if (!container || !container.parentElement) return;
    const parentWidth = container.parentElement.clientWidth;
    if (!parentWidth) return;
    const scale = parentWidth / 1920;
    container.style.transform = `scale(${scale})`;
  });
}
window.addEventListener('resize', adjustPreviewScale);
window.addEventListener('load', adjustPreviewScale);
setTimeout(adjustPreviewScale, 150);

function updateScaleUI(scale) {
  document.querySelectorAll('.scale-btn').forEach(b => {
    const match = parseInt(b.dataset.scale, 10) === scale;
    b.className = match
      ? 'scale-btn px-2.5 py-1 rounded text-[11px] font-bold bg-cyber-green text-black whitespace-nowrap transition-all'
      : 'scale-btn px-2 py-1 rounded text-[11px] font-medium text-gray-400 hover:text-white whitespace-nowrap transition-all';
  });
}

function updateAutoHideUI(seconds) {
  document.querySelectorAll('.autohide-btn').forEach(b => {
    const match = parseInt(b.dataset.sec, 10) === seconds;
    b.className = match
      ? 'autohide-btn px-2.5 py-1 rounded text-[11px] font-bold bg-cyber-green text-black whitespace-nowrap transition-all'
      : 'autohide-btn px-2 py-1 rounded text-[11px] font-medium text-gray-400 hover:text-white whitespace-nowrap transition-all';
  });
}

// Selector de Tamaño (Escala)
scalePills.addEventListener('click', (e) => {
  const btn = e.target.closest('.scale-btn');
  if (!btn) return;
  const scale = parseInt(btn.dataset.scale, 10);
  currentLiveState.scale = scale;
  updateScaleUI(scale);
  saveToLocalStorage();
  socket.emit('set-scale', scale);
  showToast(`📐 Tamaño de overlay guardado: ${scale}%`);
});

// Selector de Auto-Ocultar
autohidePills.addEventListener('click', (e) => {
  const btn = e.target.closest('.autohide-btn');
  if (!btn) return;
  currentAutoHide = parseInt(btn.dataset.sec, 10);
  currentLiveState.defaultAutoHide = currentAutoHide;
  updateAutoHideUI(currentAutoHide);
  saveToLocalStorage();
  socket.emit('set-autohide', currentAutoHide);
  showToast(currentAutoHide === 0 ? `⏱️ Ocultar configurado a: Modo Manual` : `⏱️ Auto-ocultar guardado en: ${currentAutoHide} segundos`);
});

// Presets de colores en modal
document.querySelectorAll('.preset-color').forEach(btn => {
  btn.addEventListener('click', () => {
    formAccentColor.value = btn.dataset.color;
  });
});

// ============================================================
// CONEXIÓN SOCKET Y EVENTOS DE SERVIDOR
// ============================================================
socket.on('connect', () => {
  if (socketDot) socketDot.className = 'w-2.5 h-2.5 rounded-full bg-cyber-green animate-pulse';
  if (socketDotMobile) socketDotMobile.className = 'w-2 h-2 rounded-full bg-cyber-green animate-pulse';
  if (socketStatus) {
    socketStatus.textContent = 'En Línea';
    socketStatus.className = 'text-cyber-green font-semibold';
  }
});

socket.on('disconnect', () => {
  if (socketDot) socketDot.className = 'w-2.5 h-2.5 rounded-full bg-red-500';
  if (socketDotMobile) socketDotMobile.className = 'w-2 h-2 rounded-full bg-red-500';
  if (socketStatus) {
    socketStatus.textContent = 'Desconectado';
    socketStatus.className = 'text-red-400 font-semibold';
  }
});

// Actualización de estado en vivo recibida del servidor
socket.on('state-update', (state) => {
  if (!state) return;
  currentLiveState = state;

  // Escala
  if (typeof state.scale === 'number') {
    updateScaleUI(state.scale);
  }

  // Auto-Hide
  if (typeof state.defaultAutoHide === 'number') {
    currentAutoHide = state.defaultAutoHide;
    updateAutoHideUI(state.defaultAutoHide);
  }

  // Estado EN VIVO Slot Izquierdo
  if (state.left && state.left.isVisible && state.left.presenter) {
    badgeLeft.className = 'flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-cyber-green/20 text-cyber-green border border-cyber-green/50 text-[11px] font-bold font-chakra uppercase shadow-[0_0_10px_rgba(0,255,102,0.3)]';
    dotLeft.className = 'w-2 h-2 rounded-full bg-cyber-green animate-ping';
    textLeft.textContent = 'EN PANTALLA';

    liveNameLeft.textContent = state.left.presenter.name || 'PRESENTER';
    liveNickLeft.textContent = state.left.presenter.nickname || '';
  } else {
    badgeLeft.className = 'flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-gray-800 text-gray-400 border border-gray-700 text-[11px] font-bold font-chakra uppercase';
    dotLeft.className = 'w-2 h-2 rounded-full bg-gray-500';
    textLeft.textContent = 'OFF AIR';

    liveNameLeft.textContent = '(Ninguno en pantalla)';
    liveNickLeft.textContent = '';
  }

  // Estado EN VIVO Slot Derecho
  if (state.right && state.right.isVisible && state.right.presenter) {
    badgeRight.className = 'flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-purple-500/20 text-purple-400 border border-purple-500/50 text-[11px] font-bold font-chakra uppercase shadow-[0_0_10px_rgba(145,70,255,0.3)]';
    dotRight.className = 'w-2 h-2 rounded-full bg-purple-400 animate-ping';
    textRight.textContent = 'EN PANTALLA';

    liveNameRight.textContent = state.right.presenter.name || 'PRESENTER';
    liveNickRight.textContent = state.right.presenter.nickname || '';
  } else {
    badgeRight.className = 'flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-gray-800 text-gray-400 border border-gray-700 text-[11px] font-bold font-chakra uppercase';
    dotRight.className = 'w-2 h-2 rounded-full bg-gray-500';
    textRight.textContent = 'OFF AIR';

    liveNameRight.textContent = '(Ninguno en pantalla)';
    liveNickRight.textContent = '';
  }

  // Estado PREPARADO (QUEUE)
  if (state.queue) {
    if (state.queue.left) {
      queueNameLeft.textContent = state.queue.left.name || 'Sin nombre';
      queueNickLeft.textContent = state.queue.left.nickname || '';
      queueNickLeft.style.color = state.queue.left.accentColor || '#00ff66';
      queueHandleLeft.textContent = `${state.queue.left.handle || ''} • ${state.queue.left.role || 'HOST'}`;
      if (selectQueueLeft.value !== state.queue.left.id) {
        selectQueueLeft.value = state.queue.left.id;
      }
    } else {
      queueNameLeft.textContent = '(Sin preparar)';
      queueNickLeft.textContent = '';
      queueHandleLeft.textContent = 'Selecciona abajo o usa el menú';
    }

    if (state.queue.right) {
      queueNameRight.textContent = state.queue.right.name || 'Sin nombre';
      queueNickRight.textContent = state.queue.right.nickname || '';
      queueNickRight.style.color = state.queue.right.accentColor || '#9146FF';
      queueHandleRight.textContent = `${state.queue.right.handle || ''} • ${state.queue.right.role || 'HOST'}`;
      if (selectQueueRight.value !== state.queue.right.id) {
        selectQueueRight.value = state.queue.right.id;
      }
    } else {
      queueNameRight.textContent = '(Sin preparar)';
      queueNickRight.textContent = '';
      queueHandleRight.textContent = 'Selecciona abajo o usa el menú';
    }
  }

  // Estado de Escenas de Pantalla Completa
  document.querySelectorAll('.btn-scene').forEach(b => b.classList.remove('ring-2', 'ring-cyber-green', 'ring-yellow-400', 'ring-red-400'));

  if (state.scene && state.scene.isActive) {
    let scTitle = state.scene.title || 'ESCENA';
    if (state.scene.type === 'starting') {
      btnSceneStarting.classList.add('ring-2', 'ring-cyber-green');
      if (!state.scene.title) scTitle = 'ESTAMOS POR EMPEZAR';
    } else if (state.scene.type === 'brb') {
      btnSceneBrb.classList.add('ring-2', 'ring-yellow-400');
      if (!state.scene.title) scTitle = 'YA VOLVEMOS';
    } else if (state.scene.type === 'ended') {
      btnSceneEnded.classList.add('ring-2', 'ring-red-400');
      if (!state.scene.title) scTitle = 'STREAM FINALIZADO';
    }

    sceneActiveIndicator.className = 'flex items-center gap-2 px-3 py-1.5 rounded-full bg-cyber-green/20 text-cyber-green border border-cyber-green/60 text-xs font-chakra font-bold uppercase shadow-[0_0_15px_rgba(0,255,102,0.3)] w-full sm:w-auto min-w-0 max-w-full';
    sceneActiveDot.className = 'w-2.5 h-2.5 rounded-full bg-cyber-green animate-ping shrink-0';
    sceneActiveText.textContent = `EN PANTALLA: ${scTitle}`;
  } else {
    sceneActiveIndicator.className = 'flex items-center gap-2 px-3 py-1.5 rounded-full bg-gray-800 text-gray-400 border border-gray-700 text-xs font-chakra font-bold uppercase w-full sm:w-auto min-w-0 max-w-full';
    sceneActiveDot.className = 'w-2.5 h-2.5 rounded-full bg-gray-500 shrink-0';
    sceneActiveText.textContent = 'SIN ESCENA (STREAM EN VIVO)';
  }

  // Estado del Banco de Animaciones: VS Boxeo (La Velada del Caos)
  const isVsLive = !!(state.vs && state.vs.isActive && state.vs.fight);
  if (navBadgeVs) {
    if (isVsLive) navBadgeVs.classList.remove('hidden');
    else navBadgeVs.classList.add('hidden');
  }

  if (badgeVeladaStatus) {
    if (isVsLive) {
      badgeVeladaStatus.className = 'px-2 py-0.5 rounded bg-cyber-green text-black text-[10px] font-mono font-bold animate-pulse shadow-[0_0_10px_rgba(0,255,102,0.6)]';
      badgeVeladaStatus.textContent = 'EN VIVO OBS';
    } else {
      badgeVeladaStatus.className = 'px-2 py-0.5 rounded bg-gray-800 text-gray-400 text-[10px] font-mono border border-gray-700';
      badgeVeladaStatus.textContent = 'DISPONIBLE';
    }
  }

  if (vsActiveIndicator) {
    if (isVsLive) {
      const f = state.vs.fight;
      const f1Name = f.fighter1?.name || 'P1';
      const f2Name = f.fighter2?.name || 'P2';
      vsActiveIndicator.className = 'flex items-center gap-2 px-3 py-1.5 rounded-full bg-cyber-green/20 text-cyber-green border border-cyber-green/60 text-xs font-chakra font-bold uppercase shadow-[0_0_15px_rgba(0,255,102,0.3)] min-w-0 max-w-full';
      if (vsActiveDot) vsActiveDot.className = 'w-2.5 h-2.5 rounded-full bg-cyber-green animate-ping shrink-0';
      if (vsActiveText) vsActiveText.textContent = `EN PANTALLA: ${f1Name} VS ${f2Name}`;
    } else {
      vsActiveIndicator.className = 'flex items-center gap-2 px-3 py-1.5 rounded-full bg-gray-800 text-gray-400 border border-gray-700 text-xs font-chakra font-bold uppercase min-w-0 max-w-full';
      if (vsActiveDot) vsActiveDot.className = 'w-2.5 h-2.5 rounded-full bg-gray-500 shrink-0';
      if (vsActiveText) vsActiveText.textContent = 'SIN COMBATE EN VIVO';
    }
  }
  if (typeof renderFightsDeck === 'function') {
    renderFightsDeck();
  }

  // Estado del Banco de Animaciones: Multicam en Vivo
  const isMulticamLive = !!(state.multicam && state.multicam.isActive);
  if (badgeMulticamStatus) {
    if (isMulticamLive) {
      badgeMulticamStatus.className = 'px-2 py-0.5 rounded bg-cyan-400 text-black text-[10px] font-mono font-bold animate-pulse shadow-[0_0_10px_rgba(6,182,212,0.6)]';
      badgeMulticamStatus.textContent = 'EN VIVO OBS';
    } else {
      badgeMulticamStatus.className = 'px-2 py-0.5 rounded bg-gray-800 text-gray-400 text-[10px] font-mono border border-gray-700';
      badgeMulticamStatus.textContent = 'DISPONIBLE';
    }
  }

  if (multicamActiveIndicator) {
    if (isMulticamLive) {
      multicamActiveIndicator.className = 'flex items-center gap-2 px-3 py-1.5 rounded-full bg-cyan-400/20 text-cyan-400 border border-cyan-400/60 text-xs font-chakra font-bold uppercase shadow-[0_0_15px_rgba(6,182,212,0.3)] min-w-0 max-w-full';
      if (multicamActiveDot) multicamActiveDot.className = 'w-2.5 h-2.5 rounded-full bg-cyan-400 animate-ping shrink-0';
      if (multicamActiveText) multicamActiveText.textContent = `CÁMARAS EN PANTALLA`;
    } else {
      multicamActiveIndicator.className = 'flex items-center gap-2 px-3 py-1.5 rounded-full bg-gray-800 text-gray-400 border border-gray-700 text-xs font-chakra font-bold uppercase min-w-0 max-w-full';
      if (multicamActiveDot) multicamActiveDot.className = 'w-2.5 h-2.5 rounded-full bg-gray-500 shrink-0';
      if (multicamActiveText) multicamActiveText.textContent = 'SIN CÁMARAS EN PANTALLA';
    }
  }

  // Estado del Overlay Superior Dinámico (HUD BirraVerde)
  if (state.topHud) {
    const isTopHudVisible = state.topHud.isVisible !== false;
    if (topHudStatusBadge) {
      if (isTopHudVisible) {
        topHudStatusBadge.className = 'px-2 py-0.5 rounded bg-cyber-green/20 text-cyber-green text-[10px] font-mono font-bold border border-cyber-green/40 uppercase';
        topHudStatusBadge.textContent = 'ACTIVO EN STREAM';
      } else {
        topHudStatusBadge.className = 'px-2 py-0.5 rounded bg-gray-800 text-gray-400 text-[10px] font-mono border border-gray-700 uppercase';
        topHudStatusBadge.textContent = 'OCULTO EN STREAM';
      }
    }

    if (btnToggleTopHud) {
      if (isTopHudVisible) {
        btnToggleTopHud.className = 'px-3.5 py-1.5 rounded-lg bg-cyber-green text-black font-chakra font-extrabold text-xs uppercase hover:bg-emerald-400 transition-all flex items-center gap-1.5 shadow-[0_0_12px_rgba(0,255,102,0.3)]';
        if (textTopHudToggle) textTopHudToggle.textContent = 'OVERLAY ACTIVO';
        if (iconTopHudToggle) iconTopHudToggle.setAttribute('data-lucide', 'eye');
      } else {
        btnToggleTopHud.className = 'px-3.5 py-1.5 rounded-lg bg-cyber-card border border-cyber-border hover:border-gray-500 text-gray-300 font-chakra font-bold text-xs uppercase transition-all flex items-center gap-1.5';
        if (textTopHudToggle) textTopHudToggle.textContent = 'OVERLAY OCULTO';
        if (iconTopHudToggle) iconTopHudToggle.setAttribute('data-lucide', 'eye-off');
      }
    }

    if (inputTopHudText && document.activeElement !== inputTopHudText) {
      inputTopHudText.value = state.topHud.customText || '';
    }

    syncTopHudSpectrumAdminUI(state.topHud.spectrumEnabled !== false);
  }

  // Estado del Overlay Inferior de Chat Destacado y TTS
  if (state.chatOverlay) {
    if (inputChatPrefix && document.activeElement !== inputChatPrefix) {
      inputChatPrefix.value = state.chatOverlay.commandPrefix || '!anuncio';
    }

    if (btnToggleTts) {
      const isTtsOn = state.chatOverlay.ttsEnabled !== false;
      if (isTtsOn) {
        btnToggleTts.className = 'px-3 py-1 rounded-lg bg-cyber-green text-black font-chakra font-extrabold text-xs uppercase hover:bg-emerald-400 transition-all flex items-center gap-1.5 shadow-[0_0_10px_rgba(0,255,102,0.3)]';
        if (textTtsToggle) textTtsToggle.textContent = 'TTS ACTIVO';
        if (iconTtsToggle) iconTtsToggle.setAttribute('data-lucide', 'volume-2');
      } else {
        btnToggleTts.className = 'px-3 py-1 rounded-lg bg-cyber-card border border-cyber-border hover:border-gray-500 text-gray-300 font-chakra font-bold text-xs uppercase transition-all flex items-center gap-1.5';
        if (textTtsToggle) textTtsToggle.textContent = 'TTS MUTED';
        if (iconTtsToggle) iconTtsToggle.setAttribute('data-lucide', 'volume-x');
      }
    }

    if (inputChatPrefix && state.chatOverlay.commandPrefix) {
      inputChatPrefix.value = state.chatOverlay.commandPrefix;
    }
    if (selectTtsStyle && state.chatOverlay.ttsStyle) {
      selectTtsStyle.value = state.chatOverlay.ttsStyle;
    }
    if (selectTtsRate && typeof state.chatOverlay.ttsRate === 'number') {
      selectTtsRate.value = String(state.chatOverlay.ttsRate);
    }
    if (selectTtsPitch && typeof state.chatOverlay.ttsPitch === 'number') {
      selectTtsPitch.value = String(state.chatOverlay.ttsPitch);
    }
    if (selectTtsVoice) {
      const normalizedVoice = typeof resolveAdminCuratedTtsVoice === 'function'
        ? resolveAdminCuratedTtsVoice(state.chatOverlay.ttsVoiceName)
        : (state.chatOverlay.ttsVoiceName || 'es-ES-AlvaroNeural');
      selectTtsVoice.value = normalizedVoice;
    }
    const inputYtChatUrl = document.getElementById('input-youtube-chat-url');
    const linkOpenYtChat = document.getElementById('link-open-youtube-chat');
    if (inputYtChatUrl && document.activeElement !== inputYtChatUrl && state.chatOverlay.youtubeUrl) {
      inputYtChatUrl.value = state.chatOverlay.youtubeUrl;
    }
    if (linkOpenYtChat && state.chatOverlay.youtubeUrl) {
      linkOpenYtChat.href = state.chatOverlay.youtubeUrl;
    }
  }

  // Estado de Mute Maestro Global en OBS
  if (typeof state.masterMuted === 'boolean') {
    updateMasterMuteUI(state.masterMuted);
  }

  // Estado del Contador de Próximo Evento en Pantallas de Espera
  if (state.eventCountdown && typeof state.eventCountdown === 'object') {
    if (typeof syncEventCountdownUI === 'function') {
      syncEventCountdownUI(state.eventCountdown);
    }
  }

  // Estado de la Alerta de MODS en el Stream
  if (state.modAlert && typeof state.modAlert === 'object') {
    if (typeof syncModAlertAdminUI === 'function') {
      syncModAlertAdminUI(state.modAlert);
    }
  }

  // Estado de Presencia en Vivo del Admin (En Línea vs Ausente / Minimizado)
  if (state.adminPresence && typeof state.adminPresence === 'object') {
    if (typeof renderAdminPresenceBadge === 'function') {
      renderAdminPresenceBadge(state.adminPresence);
    }
  }

  // Estado del Sistema de Preguntas (Estilo ¿Quién Quiere Ser Millonario?)
  if (state.quiz && typeof state.quiz === 'object') {
    if (typeof syncQuizAdminUI === 'function') {
      syncQuizAdminUI(state.quiz);
    }
  }
  if (state.quizGame && typeof state.quizGame === 'object') {
    if (typeof syncQuizGameAdminUI === 'function') {
      syncQuizGameAdminUI(state.quizGame);
    }
  }

  // Estado del Sistema de Música y Playlists en Stream
  if (state.music && typeof state.music === 'object' && typeof syncMusicAdminUI === 'function') {
    syncMusicAdminUI(state.music);
  }

  refreshIcons();

  saveToLocalStorage();
  renderPresentersGrid();
});

// Lista de presentadores actualizada desde el servidor
socket.on('presenters-updated', (list) => {
  const incoming = list || [];
  if (incoming.length > 0) {
    presentersList = incoming;
    saveToLocalStorage();
    updateSelectOptions();
    renderPresentersGrid();
  } else {
    const cachedRaw = localStorage.getItem(LS_PRESENTERS_KEY);
    if (cachedRaw) {
      try {
        const cachedList = JSON.parse(cachedRaw);
        if (Array.isArray(cachedList) && cachedList.length > 0) {
          socket.emit('sync-all-presenters', cachedList);
        }
      } catch (e) {
        console.warn(e);
      }
    }
  }
});

function updateSelectOptions() {
  selectQueueLeft.innerHTML = '<option value="">-- Cambiar preparado izquierdo --</option>';
  selectQueueRight.innerHTML = '<option value="">-- Cambiar preparado derecho --</option>';

  presentersList.forEach(p => {
    const optL = document.createElement('option');
    optL.value = p.id;
    optL.textContent = `${p.name} (${p.nickname || p.handle})`;
    selectQueueLeft.appendChild(optL);

    const optR = document.createElement('option');
    optR.value = p.id;
    optR.textContent = `${p.name} (${p.nickname || p.handle})`;
    selectQueueRight.appendChild(optR);
  });

  if (currentLiveState.queue) {
    if (currentLiveState.queue.left) selectQueueLeft.value = currentLiveState.queue.left.id;
    if (currentLiveState.queue.right) selectQueueRight.value = currentLiveState.queue.right.id;
  }
}

// Eventos de selección en los dropdowns de preparación
selectQueueLeft.addEventListener('change', (e) => {
  const id = e.target.value;
  if (!id) return;
  const p = presentersList.find(x => x.id === id);
  if (p) {
    currentLiveState.queue.left = p;
    saveToLocalStorage();
    socket.emit('prepare-slot', { slot: 'left', presenter: p });
    showToast(`👈 Preparado en lado izquierdo: ${p.name}`);
  }
});

selectQueueRight.addEventListener('change', (e) => {
  const id = e.target.value;
  if (!id) return;
  const p = presentersList.find(x => x.id === id);
  if (p) {
    currentLiveState.queue.right = p;
    saveToLocalStorage();
    socket.emit('prepare-slot', { slot: 'right', presenter: p });
    showToast(`👉 Preparado en lado derecho: ${p.name}`);
  }
});

// Lanzar preparados a pantalla
btnLaunchPreparedLeft.addEventListener('click', () => {
  socket.emit('launch-prepared', { slot: 'left', autoHideSeconds: currentAutoHide });
});

btnLaunchPreparedRight.addEventListener('click', () => {
  socket.emit('launch-prepared', { slot: 'right', autoHideSeconds: currentAutoHide });
});

btnLaunchBothPrepared.addEventListener('click', () => {
  socket.emit('launch-prepared', { slot: 'both', autoHideSeconds: currentAutoHide });
});

// Ocultar Lower Thirds
btnHideLeft.addEventListener('click', () => socket.emit('hide-slot', 'left'));
btnHideRight.addEventListener('click', () => socket.emit('hide-slot', 'right'));
btnHideBoth.addEventListener('click', () => socket.emit('hide-all'));

// Eventos de Escenas de Pantalla Completa
btnSceneStarting.addEventListener('click', () => {
  socket.emit('show-scene', {
    type: 'starting',
    title: 'ESTAMOS POR EMPEZAR',
    subtitle: 'La transmisión comenzará en breve • Prepara tu birra'
  });
});

btnSceneBrb.addEventListener('click', () => {
  socket.emit('show-scene', {
    type: 'brb',
    title: 'YA VOLVEMOS',
    subtitle: 'Breve pausa comercial • Enseguida regresamos'
  });
});

btnSceneEnded.addEventListener('click', () => {
  socket.emit('show-scene', {
    type: 'ended',
    title: 'STREAM FINALIZADO',
    subtitle: '¡Muchas gracias por acompañarnos hoy! • Nos vemos en el próximo stream'
  });
});

btnHideScene.addEventListener('click', () => {
  socket.emit('hide-scene');
});

btnRefreshPreview.addEventListener('click', () => {
  previewIframe.src = '/overlay?preview=1&t=' + Date.now();
});

// ============================================================
// VISIBILIDAD DEL MONITOR OBS EN VIVO
// ============================================================
function setMonitorVisibility(visible, save = true) {
  if (!colMonitor) return;

  if (visible) {
    // Mostrar monitor
    colMonitor.classList.remove('hidden');
    if (colSlotLeft) {
      colSlotLeft.classList.remove('lg:col-span-6');
      colSlotLeft.classList.add('lg:col-span-4');
    }
    if (colSlotRight) {
      colSlotRight.classList.remove('lg:col-span-6');
      colSlotRight.classList.add('lg:col-span-4');
    }
    if (textToggleMonitor) textToggleMonitor.textContent = 'Ocultar Monitor';
    if (btnToggleMonitor) {
      btnToggleMonitor.className = 'col-span-2 sm:col-auto px-3 py-1.5 rounded-lg bg-cyber-card border border-cyber-border hover:border-gray-500 text-gray-300 hover:text-white font-chakra font-bold text-xs uppercase transition-all flex items-center justify-center gap-1.5';
    }
    if (iconToggleMonitor) {
      iconToggleMonitor.setAttribute('data-lucide', 'eye-off');
    }
    setTimeout(adjustPreviewScale, 50);
  } else {
    // Ocultar monitor y expandir los slots a 6 columnas cada uno
    colMonitor.classList.add('hidden');
    if (colSlotLeft) {
      colSlotLeft.classList.remove('lg:col-span-4');
      colSlotLeft.classList.add('lg:col-span-6');
    }
    if (colSlotRight) {
      colSlotRight.classList.remove('lg:col-span-4');
      colSlotRight.classList.add('lg:col-span-6');
    }
    if (textToggleMonitor) textToggleMonitor.textContent = 'Mostrar Monitor';
    if (btnToggleMonitor) {
      btnToggleMonitor.className = 'col-span-2 sm:col-auto px-3 py-1.5 rounded-lg bg-cyber-green/10 border border-cyber-green text-cyber-green shadow-[0_0_10px_rgba(0,255,102,0.2)] font-chakra font-bold text-xs uppercase transition-all flex items-center justify-center gap-1.5';
    }
    if (iconToggleMonitor) {
      iconToggleMonitor.setAttribute('data-lucide', 'monitor');
    }
  }

  if (save) {
    try {
      localStorage.setItem(LS_MONITOR_VISIBLE_KEY, visible ? 'true' : 'false');
    } catch (e) {
      console.warn('Error guardando preferencia de monitor:', e);
    }
  }

  refreshIcons();
}

if (btnToggleMonitor) {
  btnToggleMonitor.addEventListener('click', () => {
    const isCurrentlyHidden = colMonitor.classList.contains('hidden');
    setMonitorVisibility(isCurrentlyHidden, true);
    showToast(isCurrentlyHidden ? '🖥️ Monitor OBS en vivo visible' : '👁️‍🗨️ Monitor OBS en vivo oculto');
  });
}

if (btnHideMonitorCard) {
  btnHideMonitorCard.addEventListener('click', () => {
    setMonitorVisibility(false, true);
    showToast('👁️‍🗨️ Monitor OBS oculto. Puedes volver a activarlo con el botón "Mostrar Monitor".');
  });
}

// ============================================================
// BANCO DE ANIMACIONES: LA VELADA DEL CAOS (VS BOXEO)
// ============================================================

// Sincronización de Combates desde el Servidor
socket.on('fights-updated', (incomingFights) => {
  if (Array.isArray(incomingFights) && incomingFights.length > 0) {
    fightsList = incomingFights;
    try {
      localStorage.setItem(LS_FIGHTS_KEY, JSON.stringify(fightsList));
    } catch (e) {}
  } else {
    // Si el servidor viene vacío, intentar rescatar de localStorage
    const localFights = localStorage.getItem(LS_FIGHTS_KEY);
    if (localFights) {
      try {
        fightsList = JSON.parse(localFights);
      } catch (e) {}
    }
  }

  // Si no hay seleccionado o el seleccionado ya no existe, elegir el primero
  if (!selectedFightId || !fightsList.some(f => f.id === selectedFightId)) {
    selectedFightId = fightsList[0] ? fightsList[0].id : null;
  }

  renderFightsSelect();
  renderFightPreview();
  renderFightsDeck();
});

const fightsDeckGrid = document.getElementById('fights-deck-grid');
const fightsDeckCountBadge = document.getElementById('fights-deck-count-badge');
const inputSearchFights = document.getElementById('input-search-fights');
const btnDeckCreateFight = document.getElementById('btn-deck-create-fight');
let fightsSearchQuery = '';

function escapeFightHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function bindHoverVideoPreviews(rootEl) {
  if (!rootEl) return;
  rootEl.querySelectorAll('.hover-video-preview-box').forEach((box) => {
    if (box.dataset.hoverBound) return;
    box.dataset.hoverBound = '1';
    const vid = box.querySelector('video');
    if (!vid) return;
    box.addEventListener('mouseenter', () => {
      vid.loop = true;
      vid.muted = true;
      vid.play().catch(() => {});
    });
    box.addEventListener('mouseleave', () => {
      try {
        vid.pause();
        vid.currentTime = 0;
      } catch (e) {}
    });
  });
}

function renderFightMiniThumb(photoUrl, name) {
  const safeName = escapeFightHtml(name || '');
  if (isFighterVideoUrl(photoUrl)) {
    return `
      <div class="hover-video-preview-box relative w-12 h-14 bg-black/80 rounded-lg border border-cyber-border hover:border-cyber-green/70 overflow-hidden flex items-center justify-center shrink-0" title="Pasá el mouse para ver el video">
        <video src="${escapeFightHtml(photoUrl)}" class="w-full h-full object-cover" preload="metadata" loop muted playsinline></video>
        <span class="absolute bottom-0.5 right-0.5 px-1 rounded bg-black/80 text-[8px] font-mono font-bold text-cyber-green border border-cyber-green/40 pointer-events-none">▶ VID</span>
      </div>
    `;
  }
  return `
    <div class="w-12 h-14 bg-black/80 rounded-lg border border-cyber-border overflow-hidden flex items-center justify-center shrink-0">
      <img src="${escapeFightHtml(photoUrl || '/assets/boxer-placeholder.svg')}" class="w-full h-full object-contain" alt="${safeName}">
    </div>
  `;
}

function renderFightsDeck() {
  if (!fightsDeckGrid) return;

  if (fightsDeckCountBadge) {
    const total = fightsList.length;
    fightsDeckCountBadge.textContent = `${total} ${total === 1 ? 'pelea' : 'peleas'}`;
  }

  const q = fightsSearchQuery.trim().toLowerCase();
  const filtered = fightsList.filter((fight) => {
    if (!q) return true;
    const hay = [
      fight.title,
      fight.category,
      fight.rounds,
      fight.fighter1?.name,
      fight.fighter1?.nickname,
      fight.fighter2?.name,
      fight.fighter2?.nickname
    ].join(' ').toLowerCase();
    return hay.includes(q);
  });

  if (filtered.length === 0) {
    fightsDeckGrid.innerHTML = `
      <div class="col-span-full text-center py-6 bg-black/30 border border-dashed border-cyber-border rounded-xl text-gray-400 text-xs font-chakra">
        ${fightsList.length === 0
          ? 'No hay peleas preparadas todavía. Tocá "Nueva" para crear tu primera pelea.'
          : 'No se encontraron peleas que coincidan con tu búsqueda.'}
      </div>
    `;
    return;
  }

  const liveFightId = (currentLiveState.vs && currentLiveState.vs.isActive && currentLiveState.vs.fight)
    ? currentLiveState.vs.fight.id
    : null;

  fightsDeckGrid.innerHTML = '';

  filtered.forEach((fight) => {
    const realIndex = fightsList.findIndex(f => f.id === fight.id);
    const isLive = liveFightId && liveFightId === fight.id;
    const isSelected = selectedFightId === fight.id;
    const f1 = fight.fighter1 || {};
    const f2 = fight.fighter2 || {};

    const card = document.createElement('div');
    card.className = `rounded-xl p-3 flex flex-col justify-between gap-2.5 transition-all cursor-pointer border ${
      isLive
        ? 'bg-cyber-green/10 border-cyber-green ring-2 ring-cyber-green/40 shadow-[0_0_18px_rgba(0,255,102,0.2)]'
        : isSelected
          ? 'bg-cyber-card/95 border-yellow-500/70 shadow-[0_0_12px_rgba(234,179,8,0.12)]'
          : 'bg-cyber-dark/90 border-cyber-border hover:border-cyber-green/50'
    }`;

    card.innerHTML = `
      <div class="space-y-2.5">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <div class="flex items-center gap-1.5">
              <span class="px-1.5 py-0.5 rounded bg-black/70 border border-cyber-border text-[10px] font-mono font-bold text-gray-300">#${realIndex + 1}</span>
              <span class="text-xs sm:text-sm font-rajdhani font-extrabold text-white uppercase truncate">${escapeFightHtml(fight.title || 'COMBATE')}</span>
            </div>
            <div class="text-[10px] font-mono text-gray-400 truncate mt-0.5">
              ${escapeFightHtml(fight.category || 'PESO MEDIO')} • ${escapeFightHtml(fight.rounds || '3 ROUNDS')}
            </div>
          </div>
          ${isLive
            ? '<span class="px-2 py-0.5 rounded bg-cyber-green text-black text-[9px] font-chakra font-extrabold uppercase animate-pulse shrink-0">EN VIVO OBS</span>'
            : (isSelected
              ? '<span class="px-2 py-0.5 rounded bg-yellow-500/15 text-yellow-300 border border-yellow-500/40 text-[9px] font-chakra font-bold uppercase shrink-0">PREPARADA</span>'
              : '')}
        </div>

        <div class="flex items-center justify-between gap-2 bg-black/45 border border-cyber-border/60 rounded-lg p-2">
          <div class="flex items-center gap-2 min-w-0 flex-1">
            ${renderFightMiniThumb(f1.photo, f1.name)}
            <div class="min-w-0">
              <div class="text-xs font-rajdhani font-bold text-white uppercase truncate">${escapeFightHtml(f1.name || 'P1')}</div>
              <div class="text-[10px] font-mono text-red-400 truncate">${f1.nickname ? `“${escapeFightHtml(f1.nickname)}”` : `${f1.record?.wins ?? 0}V-${f1.record?.draws ?? 0}E-${f1.record?.losses ?? 0}D`}</div>
            </div>
          </div>

          <span class="px-1.5 py-0.5 rounded bg-cyber-green/15 border border-cyber-green/40 text-cyber-green font-rajdhani font-black text-xs shrink-0">VS</span>

          <div class="flex items-center justify-end gap-2 min-w-0 flex-1 text-right">
            <div class="min-w-0">
              <div class="text-xs font-rajdhani font-bold text-white uppercase truncate">${escapeFightHtml(f2.name || 'P2')}</div>
              <div class="text-[10px] font-mono text-blue-400 truncate">${f2.nickname ? `“${escapeFightHtml(f2.nickname)}”` : `${f2.record?.wins ?? 0}V-${f2.record?.draws ?? 0}E-${f2.record?.losses ?? 0}D`}</div>
            </div>
            ${renderFightMiniThumb(f2.photo, f2.name)}
          </div>
        </div>
      </div>

      <div class="flex items-center gap-1.5 pt-2 border-t border-cyber-border/50">
        ${isLive
          ? `<button type="button" data-fight-action="hide" class="flex-1 px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-chakra font-bold text-[11px] uppercase flex items-center justify-center gap-1 transition-all cursor-pointer">
               <i data-lucide="square" class="w-3 h-3 fill-current"></i>
               <span>Quitar</span>
             </button>`
          : `<button type="button" data-fight-action="launch" class="flex-1 px-2.5 py-1.5 rounded-lg bg-cyber-green hover:bg-emerald-400 text-black font-chakra font-extrabold text-[11px] uppercase flex items-center justify-center gap-1 transition-all cursor-pointer">
               <i data-lucide="play" class="w-3 h-3 fill-black"></i>
               <span>Lanzar</span>
             </button>`}
        <button type="button" data-fight-action="edit" class="px-2.5 py-1.5 rounded-lg bg-cyber-card border border-cyber-border hover:border-yellow-400 text-yellow-300 text-[11px] font-chakra font-bold flex items-center justify-center transition-all cursor-pointer" title="Editar pelea">
          <i data-lucide="edit-3" class="w-3.5 h-3.5"></i>
        </button>
        <button type="button" data-fight-action="duplicate" class="px-2.5 py-1.5 rounded-lg bg-cyber-card border border-cyber-border hover:border-cyan-400 text-cyan-300 text-[11px] font-chakra font-bold flex items-center justify-center transition-all cursor-pointer" title="Duplicar pelea">
          <i data-lucide="copy" class="w-3.5 h-3.5"></i>
        </button>
        <button type="button" data-fight-action="delete" class="px-2.5 py-1.5 rounded-lg bg-cyber-card border border-cyber-border hover:border-red-500 text-red-400 hover:bg-red-500/20 text-[11px] font-chakra font-bold flex items-center justify-center transition-all cursor-pointer" title="Eliminar pelea">
          <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
        </button>
      </div>
    `;

    card.addEventListener('click', (evt) => {
      const actionBtn = evt.target.closest('[data-fight-action]');
      if (actionBtn) {
        evt.stopPropagation();
        const action = actionBtn.getAttribute('data-fight-action');
        if (action === 'launch') {
          selectedFightId = fight.id;
          renderFightsSelect();
          renderFightPreview();
          if (typeof renderFightsDeck === 'function') renderFightsDeck();
          socket.emit('show-vs', { fight });
          showToast(`🥊 Pelea lanzada a OBS: ${f1.name || 'P1'} vs ${f2.name || 'P2'}`);
        } else if (action === 'hide') {
          socket.emit('hide-vs');
          showToast('👁️‍🗨️ Tabla VS de combate retirada de pantalla');
        } else if (action === 'edit') {
          selectedFightId = fight.id;
          renderFightsSelect();
          renderFightPreview();
          if (typeof renderFightsDeck === 'function') renderFightsDeck();
          openFightModal(fight.id);
        } else if (action === 'duplicate') {
          const clone = JSON.parse(JSON.stringify(fight));
          clone.id = `fight-${Date.now()}`;
          clone.title = `${fight.title || 'COMBATE'} (COPIA)`;
          socket.emit('save-fight', clone);
          selectedFightId = clone.id;
          showToast(`📋 Pelea duplicada: "${clone.title}"`);
        } else if (action === 'delete') {
          if (confirm(`¿Eliminar la pelea "${fight.title || 'COMBATE'}" (${f1.name || 'P1'} vs ${f2.name || 'P2'})?`)) {
            socket.emit('delete-fight', fight.id);
            showToast(`🗑️ Pelea eliminada: "${fight.title || 'COMBATE'}"`);
          }
        }
        return;
      }

      selectedFightId = fight.id;
      renderFightsSelect();
      renderFightPreview();
      renderFightsDeck();
    });

    fightsDeckGrid.appendChild(card);
  });

  bindHoverVideoPreviews(fightsDeckGrid);
  refreshIcons();
}

if (inputSearchFights) {
  inputSearchFights.addEventListener('input', (e) => {
    fightsSearchQuery = e.target.value || '';
    renderFightsDeck();
  });
}

if (btnDeckCreateFight) {
  btnDeckCreateFight.addEventListener('click', () => openFightModal(null));
}

// ============================================================
// CONTROL INTEGRADO: RULETA DEL CAOS & CRONÓMETRO EN VIVO (1V1)
// ============================================================
(function initVeladaCombatAdmin() {
  const btnToggleOverlay = document.getElementById('btn-velada-toggle-overlay');
  const textToggleOverlay = document.getElementById('text-velada-toggle-overlay');
  const hudBadge = document.getElementById('velada-live-hud-badge');
  const btnSyncSelected = document.getElementById('btn-velada-sync-selected');

  const inputTimerLink = document.getElementById('input-velada-timer-link');
  const btnCopyTimer = document.getElementById('btn-copy-velada-timer');
  const inputPuntosLink = document.getElementById('input-velada-puntos-link');
  const btnCopyPuntos = document.getElementById('btn-copy-velada-puntos');

  const phaseEl = document.getElementById('velada-admin-phase');
  const roundEl = document.getElementById('velada-admin-round');
  const clockEl = document.getElementById('velada-admin-clock');
  const spinCountdownEl = document.getElementById('velada-admin-spin-countdown');
  const ruleTitleEl = document.getElementById('velada-admin-rule-title');
  const ruleDescEl = document.getElementById('velada-admin-rule-desc');

  const redLabelEl = document.getElementById('velada-admin-red-label');
  const blueLabelEl = document.getElementById('velada-admin-blue-label');
  const redScoreEl = document.getElementById('velada-admin-red-score');
  const blueScoreEl = document.getElementById('velada-admin-blue-score');
  const inputRedName = document.getElementById('input-velada-red-name');
  const inputBlueName = document.getElementById('input-velada-blue-name');

  const selectManualRule = document.getElementById('select-velada-manual-rule');
  const selectVictoryMethod = document.getElementById('select-velada-victory-method');

  if (!btnToggleOverlay) return;

  const baseOrigin = window.location.origin;
  if (inputTimerLink) inputTimerLink.value = `${baseOrigin}/velada-timer`;
  if (inputPuntosLink) inputPuntosLink.value = `${baseOrigin}/velada-puntos`;

  function copyLinkValue(inputEl, label) {
    if (!inputEl) return;
    navigator.clipboard.writeText(inputEl.value).then(() => {
      showToast(`📋 Link de ${label} copiado`);
    }).catch(() => {
      inputEl.select();
      document.execCommand('copy');
      showToast(`📋 Link de ${label} copiado`);
    });
  }

  if (btnCopyTimer) btnCopyTimer.addEventListener('click', () => copyLinkValue(inputTimerLink, 'Cronómetro TV'));
  if (btnCopyPuntos) btnCopyPuntos.addEventListener('click', () => copyLinkValue(inputPuntosLink, 'Contador de Puntos'));

  function sendVeladaAction(action, payload = {}) {
    socket.emit('velada-action', { action, payload });
  }

  let selectedWinnerSide = 'red';
  let latestVeladaState = null;

  function fmtVeladaTime(sec) {
    const s = Math.max(0, Number(sec) || 0);
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  function renderVeladaAdmin(st) {
    if (!st) return;
    latestVeladaState = st;

    const active = Boolean(st.isOverlayActive);
    if (hudBadge) {
      hudBadge.textContent = active ? 'EN VIVO OBS' : 'HUD OCULTO';
      hudBadge.className = active
        ? 'px-2 py-0.5 rounded bg-cyber-green text-black text-[10px] font-mono font-bold uppercase animate-pulse'
        : 'px-2 py-0.5 rounded bg-gray-800 text-gray-400 border border-gray-700 text-[10px] font-mono font-bold uppercase';
    }
    if (textToggleOverlay) {
      textToggleOverlay.textContent = active ? 'OCULTAR RULETA & RELOJ DE OBS' : 'ACTIVAR RULETA & RELOJ EN OBS';
    }
    btnToggleOverlay.className = active
      ? 'flex-1 lg:flex-initial px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white font-chakra font-extrabold text-xs uppercase transition-all flex items-center justify-center gap-1.5 shadow-[0_0_16px_rgba(239,68,68,0.35)] cursor-pointer'
      : 'flex-1 lg:flex-initial px-4 py-2 rounded-lg bg-cyber-green text-black hover:bg-emerald-400 font-chakra font-extrabold text-xs uppercase transition-all flex items-center justify-center gap-1.5 shadow-[0_0_16px_rgba(0,255,102,0.3)] cursor-pointer';

    if (redLabelEl) redLabelEl.textContent = `🔴 ${st.redFighter || 'ROJO'}`;
    if (blueLabelEl) blueLabelEl.textContent = `🔵 ${st.blueFighter || 'AZUL'}`;
    if (redScoreEl) redScoreEl.textContent = st.scores ? st.scores.red : 0;
    if (blueScoreEl) blueScoreEl.textContent = st.scores ? st.scores.blue : 0;
    if (inputRedName && document.activeElement !== inputRedName) inputRedName.value = st.redFighter || '';
    if (inputBlueName && document.activeElement !== inputBlueName) inputBlueName.value = st.blueFighter || '';

    const phaseMap = {
      idle: 'EN ESPERA',
      fighting: 'COMBATE ACTIVO',
      paused: 'PAUSA (¡STOP!)',
      rest: 'DESCANSO 1:00',
      protection: 'CUENTA 8s',
      recovery: 'RECUPERACIÓN 1M',
      finished: 'FINALIZADO'
    };
    if (phaseEl) phaseEl.textContent = phaseMap[st.phase] || st.phase;
    if (roundEl) roundEl.textContent = st.phase === 'rest' ? `DESCANSO • R${st.currentRound}` : `ROUND ${st.currentRound} / ${st.maxRounds}`;
    if (clockEl) {
      if (st.phase === 'rest') clockEl.textContent = fmtVeladaTime(st.restTimeLeft);
      else if (st.phase === 'protection') clockEl.textContent = `00:0${st.protectionCount}`;
      else if (st.phase === 'recovery') clockEl.textContent = fmtVeladaTime(st.recoveryTimeLeft);
      else clockEl.textContent = fmtVeladaTime(st.roundTimeLeft);
    }

    if (spinCountdownEl) {
      spinCountdownEl.textContent = st.rouletteSpinning ? 'GIRANDO...' : `${st.rouletteTimeLeft}s`;
    }
    if (st.currentRule) {
      if (ruleTitleEl) ruleTitleEl.textContent = `${st.currentRule.icon || '🥊'} ${st.currentRule.name}`;
      if (ruleDescEl) ruleDescEl.textContent = st.currentRule.description;
    } else {
      if (ruleTitleEl) ruleTitleEl.textContent = '🥊 Sin desafío activo';
      if (ruleDescEl) ruleDescEl.textContent = 'El primer giro se activa a los 30s de empezar cada round y luego gira cada 30s.';
    }
  }

  btnToggleOverlay.addEventListener('click', () => {
    const nextActive = !(latestVeladaState && latestVeladaState.isOverlayActive);
    sendVeladaAction('toggle_overlay', { active: nextActive });
    showToast(nextActive ? '📡 Ruleta y Cronómetro ACTIVADOS en /overlay' : '👁️ Ruleta y Cronómetro ocultados de /overlay');
  });

  if (btnSyncSelected) {
    btnSyncSelected.addEventListener('click', () => {
      const f = fightsList.find(item => item.id === selectedFightId) || fightsList[0];
      if (!f) {
        showToast('⚠️ No hay pelea seleccionada', 'error');
        return;
      }
      const rName = f.fighter1?.name || 'Esquina Roja';
      const bName = f.fighter2?.name || 'Esquina Azul';
      sendVeladaAction('update_fighters', { redFighter: rName, blueFighter: bName });
      showToast(`🥊 Cargado: ${rName} vs ${bName}`);
    });
  }

  const bindBtn = (id, fn) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', fn);
  };

  bindBtn('btn-velada-start', () => sendVeladaAction('start_combat'));
  bindBtn('btn-velada-pause', () => sendVeladaAction('pause_combat'));
  bindBtn('btn-velada-resume', () => sendVeladaAction('resume_combat'));
  bindBtn('btn-velada-restart-round', () => sendVeladaAction('restart_round'));
  bindBtn('btn-velada-protection', () => sendVeladaAction('start_protection'));
  bindBtn('btn-velada-stop-protection', () => sendVeladaAction('stop_protection'));
  bindBtn('btn-velada-recovery', () => sendVeladaAction('start_recovery'));
  bindBtn('btn-velada-bell', () => sendVeladaAction('test_sound', { sound: 'bell' }));
  bindBtn('btn-velada-tablillas', () => sendVeladaAction('test_sound', { sound: 'tablillas' }));
  bindBtn('btn-velada-force-spin', () => sendVeladaAction('trigger_spin'));
  bindBtn('btn-velada-apply-rule', () => sendVeladaAction('trigger_spin', { ruleId: selectManualRule ? selectManualRule.value : 'el_manco' }));
  bindBtn('btn-velada-add-red', () => sendVeladaAction('score_delta', { side: 'red', delta: 1 }));
  bindBtn('btn-velada-sub-red', () => {
    if (confirm('¿Restar 1 punto a la Esquina Roja?')) sendVeladaAction('score_delta', { side: 'red', delta: -1 });
  });
  bindBtn('btn-velada-add-blue', () => sendVeladaAction('score_delta', { side: 'blue', delta: 1 }));
  bindBtn('btn-velada-sub-blue', () => {
    if (confirm('¿Restar 1 punto a la Esquina Azul?')) sendVeladaAction('score_delta', { side: 'blue', delta: -1 });
  });
  bindBtn('btn-velada-save-names', () => {
    sendVeladaAction('update_fighters', {
      redFighter: inputRedName ? inputRedName.value.trim() : 'Esquina Roja',
      blueFighter: inputBlueName ? inputBlueName.value.trim() : 'Esquina Azul'
    });
    showToast('✅ Nombres de esquinas actualizados');
  });

  document.querySelectorAll('.btn-velada-round').forEach((btn) => {
    btn.addEventListener('click', () => {
      sendVeladaAction('set_round', { roundNum: parseInt(btn.getAttribute('data-velada-round'), 10) });
    });
  });

  document.querySelectorAll('.btn-velada-pick-winner').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedWinnerSide = btn.getAttribute('data-velada-winner') || 'red';
      document.querySelectorAll('.btn-velada-pick-winner').forEach(b => b.classList.remove('ring-2', 'ring-amber-400', 'bg-amber-400/20'));
      btn.classList.add('ring-2', 'ring-amber-400', 'bg-amber-400/20');
    });
  });

  bindBtn('btn-velada-proclaim', () => {
    sendVeladaAction('proclaim_winner', {
      winner: selectedWinnerSide,
      method: selectVictoryMethod ? selectVictoryMethod.value : 'Decisión de los Jueces'
    });
    showToast('👑 Ganador oficial proclamado en vivo');
  });

  bindBtn('btn-velada-clear-winner', () => sendVeladaAction('clear_winner'));
  bindBtn('btn-velada-reset', () => {
    if (confirm('¿Reiniciar cronómetro, ruleta y marcador a 0 - 0?')) {
      sendVeladaAction('reset_all');
      showToast('🔄 Combate reiniciado');
    }
  });

  socket.on('velada-state', renderVeladaAdmin);
  fetch('/api/velada/state').then(r => r.ok ? r.json() : null).then(st => { if (st) renderVeladaAdmin(st); }).catch(() => {});
})();

function renderFightsSelect() {
  if (labelFightsCount) {
    const len = fightsList.length;
    labelFightsCount.textContent = `${len} ${len === 1 ? 'combate listo' : 'combates listos'}`;
  }

  if (!selectFightActive) return;
  selectFightActive.innerHTML = '';

  if (fightsList.length === 0) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = '(Sin combates configurados)';
    selectFightActive.appendChild(opt);
    return;
  }

  fightsList.forEach((fight, idx) => {
    const opt = document.createElement('option');
    opt.value = fight.id;
    const f1 = fight.fighter1?.name || 'Peleador 1';
    const f2 = fight.fighter2?.name || 'Peleador 2';
    opt.textContent = `${idx + 1}. [${fight.title || 'COMBATE'}] ${f1} VS ${f2}`;
    if (fight.id === selectedFightId) {
      opt.selected = true;
    }
    selectFightActive.appendChild(opt);
  });
}

function isFighterVideoUrl(rawUrl) {
  const s = String(rawUrl || '').trim().toLowerCase();
  if (!s) return false;
  if (s.startsWith('data:video/')) return true;
  const clean = s.split('#')[0].split('?')[0];
  return /\.(mp4|webm|mov|m4v|ogv)$/.test(clean);
}

function updateFighterModalPreview(imgEl, videoEl, rawUrl, forceVideo = false) {
  const url = String(rawUrl || '').trim();
  const isVid = forceVideo || isFighterVideoUrl(url);
  if (isVid && videoEl) {
    if (imgEl) imgEl.classList.add('hidden');
    videoEl.classList.remove('hidden');
    if (videoEl.getAttribute('data-src') !== url) {
      videoEl.setAttribute('data-src', url);
      videoEl.src = url;
      videoEl.preload = 'metadata';
      videoEl.load();
    }
    videoEl.loop = true;
    videoEl.muted = true;
    videoEl.playsInline = true;
    try { videoEl.pause(); } catch (e) {}

    const box = videoEl.parentElement;
    if (box && !box.dataset.hoverModalBound) {
      box.dataset.hoverModalBound = '1';
      box.addEventListener('mouseenter', () => {
        if (!videoEl.classList.contains('hidden') && videoEl.src) {
          videoEl.play().catch(() => {});
        }
      });
      box.addEventListener('mouseleave', () => {
        try {
          videoEl.pause();
          videoEl.currentTime = 0;
        } catch (e) {}
      });
    }
  } else {
    if (videoEl) {
      try { videoEl.pause(); } catch (e) {}
      videoEl.classList.add('hidden');
      videoEl.removeAttribute('src');
      videoEl.removeAttribute('data-src');
    }
    if (imgEl) {
      imgEl.classList.remove('hidden');
      imgEl.src = url || '/assets/boxer-placeholder.svg';
    }
  }
}

function renderFightPreview() {
  if (!fightPreviewStrip) return;
  const currentFight = fightsList.find(f => f.id === selectedFightId) || fightsList[0];

  if (!currentFight) {
    fightPreviewStrip.innerHTML = `
      <div class="col-span-full text-center py-6 text-gray-500 font-chakra text-xs">
        No hay combates disponibles. Haz clic en "NUEVO COMBATE" para configurar la primera pelea.
      </div>
    `;
    return;
  }

  const f1 = currentFight.fighter1 || {};
  const f2 = currentFight.fighter2 || {};
  const f1IsVid = isFighterVideoUrl(f1.photo);
  const f2IsVid = isFighterVideoUrl(f2.photo);
  const f1MediaHtml = f1IsVid
    ? `<video src="${f1.photo}" class="w-full h-full object-cover" preload="metadata" loop muted playsinline></video><span class="absolute bottom-0.5 right-0.5 px-1 rounded bg-black/80 text-[8px] font-mono font-bold text-cyber-green border border-cyber-green/40 pointer-events-none">▶ VID</span>`
    : `<img src="${f1.photo || '/assets/boxer-placeholder.svg'}" class="w-full h-full object-contain" alt="${f1.name || ''}">`;
  const f2MediaHtml = f2IsVid
    ? `<video src="${f2.photo}" class="w-full h-full object-cover" preload="metadata" loop muted playsinline></video><span class="absolute bottom-0.5 right-0.5 px-1 rounded bg-black/80 text-[8px] font-mono font-bold text-cyber-green border border-cyber-green/40 pointer-events-none">▶ VID</span>`
    : `<img src="${f2.photo || '/assets/boxer-placeholder.svg'}" class="w-full h-full object-contain" alt="${f2.name || ''}">`;

  fightPreviewStrip.innerHTML = `
    <div class="grid grid-cols-1 md:grid-cols-12 gap-3 items-center w-full">
      <!-- Ficha Peleador 1 -->
      <div class="md:col-span-5 bg-black/60 border border-red-500/40 rounded-xl p-3 flex items-center gap-3">
        <div class="${f1IsVid ? 'hover-video-preview-box relative ' : ''}w-16 h-20 bg-black/80 rounded-lg border border-red-500/40 overflow-hidden flex items-center justify-center shrink-0" ${f1IsVid ? 'title="Pasá el mouse para previsualizar el video"' : ''}>
          ${f1MediaHtml}
        </div>
        <div class="flex-1 min-w-0">
          <div class="text-[10px] font-chakra font-bold text-red-400 uppercase tracking-wider">
            ${f1.corner === 'red' ? '🔴 ESQUINA ROJA' : (f1.corner ? `ESQUINA ${f1.corner.toUpperCase()}` : 'ESQUINA 1')}
          </div>
          <div class="text-sm sm:text-base font-bold font-rajdhani text-white uppercase truncate">
            ${f1.name || 'Peleador 1'}
          </div>
          <div class="text-xs font-bold font-rajdhani text-red-400 uppercase truncate">
            ${f1.nickname ? `“${f1.nickname}”` : ''}
          </div>
          <div class="flex items-center gap-2 mt-1 text-[11px] font-chakra">
            <span class="px-1.5 py-0.5 rounded bg-green-500/20 text-cyber-green border border-green-500/40 font-bold">${f1.record?.wins ?? 0}V</span>
            <span class="px-1.5 py-0.5 rounded bg-yellow-500/20 text-yellow-400 border border-yellow-500/40 font-bold">${f1.record?.draws ?? 0}E</span>
            <span class="px-1.5 py-0.5 rounded bg-red-500/20 text-red-400 border border-red-500/40 font-bold">${f1.record?.losses ?? 0}D</span>
            <span class="text-gray-400 font-mono text-[10px] ml-auto">${f1.weight || '--'} • ${f1.height || '--'}</span>
          </div>
        </div>
      </div>

      <!-- Centro VS -->
      <div class="md:col-span-2 flex flex-col items-center justify-center text-center py-1">
        <div class="w-10 h-10 rounded-lg bg-cyber-green/10 border border-cyber-green/50 flex items-center justify-center font-rajdhani font-black text-xl text-cyber-green shadow-[0_0_12px_rgba(0,255,102,0.3)]">
          VS
        </div>
        <div class="text-xs font-rajdhani font-bold text-white uppercase tracking-wider mt-1.5">
          ${currentFight.title || 'PELEA'}
        </div>
        <div class="text-[10px] font-chakra text-gray-400 uppercase truncate">
          ${currentFight.category || currentFight.rounds || 'BOXEO'}
        </div>
      </div>

      <!-- Ficha Peleador 2 -->
      <div class="md:col-span-5 bg-black/60 border border-blue-500/40 rounded-xl p-3 flex items-center gap-3">
        <div class="flex-1 min-w-0 text-right">
          <div class="text-[10px] font-chakra font-bold text-blue-400 uppercase tracking-wider">
            ${f2.corner === 'blue' ? '🔵 ESQUINA AZUL' : (f2.corner ? `ESQUINA ${f2.corner.toUpperCase()}` : 'ESQUINA 2')}
          </div>
          <div class="text-sm sm:text-base font-bold font-rajdhani text-white uppercase truncate">
            ${f2.name || 'Peleador 2'}
          </div>
          <div class="text-xs font-bold font-rajdhani text-blue-400 uppercase truncate">
            ${f2.nickname ? `“${f2.nickname}”` : ''}
          </div>
          <div class="flex items-center justify-end gap-2 mt-1 text-[11px] font-chakra">
            <span class="text-gray-400 font-mono text-[10px] mr-auto">${f2.weight || '--'} • ${f2.height || '--'}</span>
            <span class="px-1.5 py-0.5 rounded bg-green-500/20 text-cyber-green border border-green-500/40 font-bold">${f2.record?.wins ?? 0}V</span>
            <span class="px-1.5 py-0.5 rounded bg-yellow-500/20 text-yellow-400 border border-yellow-500/40 font-bold">${f2.record?.draws ?? 0}E</span>
            <span class="px-1.5 py-0.5 rounded bg-red-500/20 text-red-400 border border-red-500/40 font-bold">${f2.record?.losses ?? 0}D</span>
          </div>
        </div>
        <div class="${f2IsVid ? 'hover-video-preview-box relative ' : ''}w-16 h-20 bg-black/80 rounded-lg border border-blue-500/40 overflow-hidden flex items-center justify-center shrink-0" ${f2IsVid ? 'title="Pasá el mouse para previsualizar el video"' : ''}>
          ${f2MediaHtml}
        </div>
      </div>
    </div>
  `;

  bindHoverVideoPreviews(fightPreviewStrip);
  refreshIcons();
}

// Selector de Combate Activo
if (selectFightActive) {
  selectFightActive.addEventListener('change', (e) => {
    selectedFightId = e.target.value;
    renderFightPreview();
    renderFightsDeck();
  });
}

// Botón Lanzar VS a Pantalla
if (btnLaunchVs) {
  btnLaunchVs.addEventListener('click', () => {
    const targetFight = fightsList.find(f => f.id === selectedFightId) || fightsList[0];
    if (!targetFight) {
      showToast('⚠️ No hay combates configurados para lanzar', 'error');
      return;
    }
    socket.emit('show-vs', { fight: targetFight });
    showToast(`🥊 Tabla VS lanzada en pantalla: ${targetFight.fighter1?.name || 'P1'} vs ${targetFight.fighter2?.name || 'P2'}`);
  });
}

// Botón Quitar VS
if (btnHideVs) {
  btnHideVs.addEventListener('click', () => {
    socket.emit('hide-vs');
    showToast('👁️‍🗨️ Tabla VS de combate retirada de pantalla');
  });
}

// Rastreador de subidas activas en el modal de peleas para evitar guardar antes de que termine el upload del video
const pendingFighterUploads = new Set();

function refreshFightModalUploadButtons() {
  const isUploading = pendingFighterUploads.size > 0;
  if (btnSaveFight) {
    btnSaveFight.disabled = isUploading;
    btnSaveFight.classList.toggle('opacity-60', isUploading);
    btnSaveFight.classList.toggle('cursor-wait', isUploading);
  }
  if (btnSaveAndLaunchFight) {
    btnSaveAndLaunchFight.disabled = isUploading;
    btnSaveAndLaunchFight.classList.toggle('opacity-60', isUploading);
    btnSaveAndLaunchFight.classList.toggle('cursor-wait', isUploading);
  }
}

function uploadFighterMediaWithProgress(file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/upload-media', true);
    xhr.withCredentials = true;
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
    xhr.setRequestHeader('X-Filename', encodeURIComponent(file.name || 'fighter.mp4'));
    xhr.setRequestHeader('X-Mime-Type', file.type || 'application/octet-stream');

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && typeof onProgress === 'function') {
        const pct = Math.min(99, Math.round((evt.loaded / evt.total) * 100));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      let data = {};
      try { data = JSON.parse(xhr.responseText || '{}'); } catch (e) {}
      if (xhr.status >= 200 && xhr.status < 300 && data && data.url) {
        resolve(data);
      } else {
        reject(new Error((data && data.error) || `Error HTTP ${xhr.status}`));
      }
    };

    xhr.onerror = () => reject(new Error('Error de red al subir el archivo'));
    xhr.ontimeout = () => reject(new Error('Tiempo de espera agotado al subir el archivo'));
    xhr.send(file);
  });
}

// Función para subir archivos PNG/imágenes o videos (.mp4, .webm, .mov, .ogv) de peleadores a /api/upload-media
function setupFighterImageUpload(inputEl, previewImgEl, previewVideoEl, urlInputEl) {
  if (!inputEl) return;
  const labelEl = inputEl.closest('label');
  const labelSpan = labelEl ? labelEl.querySelector('span') : null;
  const defaultLabelText = labelSpan ? labelSpan.textContent : 'Subir PNG o Video';

  inputEl.addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    const prevUrl = urlInputEl ? urlInputEl.value.trim() : '';
    const isVideo = (file.type && file.type.startsWith('video/')) || isFighterVideoUrl(file.name);
    const objectUrl = URL.createObjectURL(file);
    updateFighterModalPreview(previewImgEl, previewVideoEl, objectUrl, isVideo);

    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    if (isVideo) {
      showToast(`⏳ Subiendo video (${sizeMb} MB)... esperá a que llegue al 100% antes de guardar`, 'info');
    }

    const uploadPromise = uploadFighterMediaWithProgress(file, (pct) => {
      if (labelSpan) labelSpan.textContent = isVideo ? `Subiendo video... ${pct}%` : `Subiendo... ${pct}%`;
    });

    pendingFighterUploads.add(uploadPromise);
    refreshFightModalUploadButtons();

    try {
      const result = await uploadPromise;
      if (urlInputEl) urlInputEl.value = result.url;
      updateFighterModalPreview(previewImgEl, previewVideoEl, result.url, Boolean(result.isVideo || isVideo));
      showToast(isVideo
        ? '✅ Video subido al 100%. Ya podés guardar o lanzar la pelea'
        : '✅ Foto PNG del peleador subida con éxito');
    } catch (err) {
      console.warn('Error subiendo archivo del peleador:', err);
      updateFighterModalPreview(previewImgEl, previewVideoEl, prevUrl);
      showToast(`⚠️ ${err.message || 'No se pudo subir el archivo'}`, 'error');
    } finally {
      pendingFighterUploads.delete(uploadPromise);
      refreshFightModalUploadButtons();
      if (labelSpan) labelSpan.textContent = defaultLabelText;
      try { URL.revokeObjectURL(objectUrl); } catch (e) {}
      inputEl.value = '';
    }
  });
}

setupFighterImageUpload(fightF1File, fightF1PreviewImg, fightF1PreviewVideo, fightF1PhotoUrl);
setupFighterImageUpload(fightF2File, fightF2PreviewImg, fightF2PreviewVideo, fightF2PhotoUrl);

if (fightF1PhotoUrl) {
  fightF1PhotoUrl.addEventListener('input', (e) => {
    updateFighterModalPreview(fightF1PreviewImg, fightF1PreviewVideo, e.target.value);
  });
}

if (fightF2PhotoUrl) {
  fightF2PhotoUrl.addEventListener('input', (e) => {
    updateFighterModalPreview(fightF2PreviewImg, fightF2PreviewVideo, e.target.value);
  });
}

// Abrir Modal de Combate
function openFightModal(fightId = null) {
  if (!fightModal) return;

  const target = fightId ? fightsList.find(f => f.id === fightId) : null;

  if (target) {
    if (fightModalTitle) fightModalTitle.textContent = `EDITAR: ${target.title || 'COMBATE'}`;
    fightFormId.value = target.id;
    fightFormTitle.value = target.title || '';
    fightFormCategory.value = target.category || '';
    fightFormRounds.value = target.rounds || '3 ROUNDS x 3 MIN';

    // Fighter 1
    const f1 = target.fighter1 || {};
    fightF1Name.value = f1.name || '';
    fightF1Nick.value = f1.nickname || '';
    fightF1Corner.value = f1.corner || 'red';
    fightF1Wins.value = f1.record?.wins ?? 0;
    fightF1Draws.value = f1.record?.draws ?? 0;
    fightF1Losses.value = f1.record?.losses ?? 0;
    fightF1Weight.value = f1.weight || '';
    fightF1Height.value = f1.height || '';
    fightF1PhotoUrl.value = f1.photo || '';
    updateFighterModalPreview(fightF1PreviewImg, fightF1PreviewVideo, f1.photo || '');

    // Fighter 2
    const f2 = target.fighter2 || {};
    fightF2Name.value = f2.name || '';
    fightF2Nick.value = f2.nickname || '';
    fightF2Corner.value = f2.corner || 'blue';
    fightF2Wins.value = f2.record?.wins ?? 0;
    fightF2Draws.value = f2.record?.draws ?? 0;
    fightF2Losses.value = f2.record?.losses ?? 0;
    fightF2Weight.value = f2.weight || '';
    fightF2Height.value = f2.height || '';
    fightF2PhotoUrl.value = f2.photo || '';
    updateFighterModalPreview(fightF2PreviewImg, fightF2PreviewVideo, f2.photo || '');
  } else {
    if (fightModalTitle) fightModalTitle.textContent = 'CONFIGURAR NUEVO COMBATE • LA VELADA DEL CAOS';
    fightFormId.value = '';
    fightFormTitle.value = `COMBATE ${fightsList.length + 1}`;
    fightFormCategory.value = 'PESO MEDIO';
    fightFormRounds.value = '3 ROUNDS x 3 MIN';

    fightF1Name.value = '';
    fightF1Nick.value = '';
    fightF1Corner.value = 'red';
    fightF1Wins.value = 0;
    fightF1Draws.value = 0;
    fightF1Losses.value = 0;
    fightF1Weight.value = '';
    fightF1Height.value = '';
    fightF1PhotoUrl.value = '';
    updateFighterModalPreview(fightF1PreviewImg, fightF1PreviewVideo, '');

    fightF2Name.value = '';
    fightF2Nick.value = '';
    fightF2Corner.value = 'blue';
    fightF2Wins.value = 0;
    fightF2Draws.value = 0;
    fightF2Losses.value = 0;
    fightF2Weight.value = '';
    fightF2Height.value = '';
    fightF2PhotoUrl.value = '';
    updateFighterModalPreview(fightF2PreviewImg, fightF2PreviewVideo, '');
  }

  fightModal.classList.remove('hidden');
  fightModal.classList.add('flex');
}

function closeFightModal() {
  if (!fightModal) return;
  if (fightF1PreviewVideo) { try { fightF1PreviewVideo.pause(); } catch (e) {} }
  if (fightF2PreviewVideo) { try { fightF2PreviewVideo.pause(); } catch (e) {} }
  fightModal.classList.remove('flex');
  fightModal.classList.add('hidden');
}

if (btnOpenCreateFight) {
  btnOpenCreateFight.addEventListener('click', () => openFightModal(null));
}

if (btnOpenEditFight) {
  btnOpenEditFight.addEventListener('click', () => {
    if (!selectedFightId && fightsList.length > 0) selectedFightId = fightsList[0].id;
    openFightModal(selectedFightId);
  });
}

if (btnCloseFightModal) btnCloseFightModal.addEventListener('click', closeFightModal);
if (btnCancelFightModal) btnCancelFightModal.addEventListener('click', closeFightModal);

// Recolectar datos y guardar combate
function collectFightFormData() {
  const fightId = fightFormId.value.trim() || `fight-${Date.now()}`;
  return {
    id: fightId,
    title: fightFormTitle.value.trim() || 'PELEA ESTELAR',
    category: fightFormCategory.value.trim() || 'PESO MEDIO',
    rounds: fightFormRounds.value.trim() || '3 ROUNDS x 3 MIN',
    fighter1: {
      name: fightF1Name.value.trim() || 'PELEADOR 1',
      nickname: fightF1Nick.value.trim() || '',
      corner: fightF1Corner.value || 'red',
      weight: fightF1Weight.value.trim() || '-- KG',
      height: fightF1Height.value.trim() || '-- M',
      record: {
        wins: parseInt(fightF1Wins.value, 10) || 0,
        draws: parseInt(fightF1Draws.value, 10) || 0,
        losses: parseInt(fightF1Losses.value, 10) || 0
      },
      photo: fightF1PhotoUrl.value.trim() || '/assets/boxer-placeholder.svg'
    },
    fighter2: {
      name: fightF2Name.value.trim() || 'PELEADOR 2',
      nickname: fightF2Nick.value.trim() || '',
      corner: fightF2Corner.value || 'blue',
      weight: fightF2Weight.value.trim() || '-- KG',
      height: fightF2Height.value.trim() || '-- M',
      record: {
        wins: parseInt(fightF2Wins.value, 10) || 0,
        draws: parseInt(fightF2Draws.value, 10) || 0,
        losses: parseInt(fightF2Losses.value, 10) || 0
      },
      photo: fightF2PhotoUrl.value.trim() || '/assets/boxer-placeholder.svg'
    }
  };
}

if (fightForm) {
  fightForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (pendingFighterUploads.size > 0) {
      showToast('⏳ Esperando a que termine de subir el video...', 'info');
      await Promise.allSettled(Array.from(pendingFighterUploads));
    }
    const fightData = collectFightFormData();

    socket.emit('save-fight', fightData, (res) => {
      // Confirmado
    });

    selectedFightId = fightData.id;
    showToast(`🥊 Combate "${fightData.title}" guardado con éxito`);
    closeFightModal();
  });
}

if (btnSaveAndLaunchFight) {
  btnSaveAndLaunchFight.addEventListener('click', async () => {
    if (!fightForm.checkValidity()) {
      fightForm.reportValidity();
      return;
    }
    if (pendingFighterUploads.size > 0) {
      showToast('⏳ Esperando a que termine de subir el video...', 'info');
      await Promise.allSettled(Array.from(pendingFighterUploads));
    }
    const fightData = collectFightFormData();

    socket.emit('save-fight', fightData);
    socket.emit('show-vs', { fight: fightData });

    selectedFightId = fightData.id;
    showToast(`🚀 Combate guardado y lanzado a pantalla en vivo`);
    closeFightModal();
  });
}

// ============================================================
// RENDERIZAR DECK DE PRESENTADORES (CON BUSCADOR Y PAGINACIÓN 9 EN 9)
// ============================================================
const PRESENTERS_PER_PAGE = 9;
let presentersSearchQuery = '';
let presentersCurrentPage = 1;

function normalizePresenterSearchText(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function getFilteredPresenters() {
  const normalizedQuery = normalizePresenterSearchText(presentersSearchQuery);
  if (!normalizedQuery) return presentersList;

  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
  return presentersList.filter((p) => {
    const haystack = normalizePresenterSearchText(
      `${p.name || ''} ${p.nickname || ''} ${p.handle || ''} ${p.role || ''} ${p.platformName || ''}`
    );
    return tokens.every(token => haystack.includes(token));
  });
}

function buildPaginationSequence(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  if (start > 2) pages.push('...');
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < totalPages - 1) pages.push('...');
  pages.push(totalPages);
  return pages;
}

function goToPresentersPage(nextPage, shouldScroll = false) {
  const filtered = getFilteredPresenters();
  const totalPages = Math.max(1, Math.ceil(filtered.length / PRESENTERS_PER_PAGE));
  presentersCurrentPage = Math.max(1, Math.min(totalPages, nextPage));
  renderPresentersGrid();

  if (shouldScroll && inputPresentersSearch) {
    const rect = inputPresentersSearch.getBoundingClientRect();
    if (rect.top < 70) {
      inputPresentersSearch.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
}

function updatePresentersDeckControls(totalAll, totalFiltered, startIdx, endIdx, totalPages) {
  if (btnClearPresentersSearch) {
    btnClearPresentersSearch.classList.toggle('hidden', !presentersSearchQuery.trim());
  }

  if (presentersDeckCounter) {
    if (totalAll === 0) {
      presentersDeckCounter.textContent = '0 presentadores';
    } else if (presentersSearchQuery.trim()) {
      presentersDeckCounter.textContent = totalFiltered === 0
        ? `0 coincidencias de ${totalAll}`
        : `Mostrando ${startIdx + 1}–${endIdx} de ${totalFiltered} (total ${totalAll})`;
    } else {
      presentersDeckCounter.textContent = `Mostrando ${startIdx + 1}–${endIdx} de ${totalAll}`;
    }
  }

  if (!presentersPagination) return;

  if (totalFiltered === 0 || totalPages <= 1) {
    presentersPagination.classList.add('hidden');
    presentersPagination.classList.remove('flex');
    return;
  }

  presentersPagination.classList.remove('hidden');
  presentersPagination.classList.add('flex');

  if (presentersPaginationInfo) {
    presentersPaginationInfo.textContent = `Página ${presentersCurrentPage} de ${totalPages} • ${PRESENTERS_PER_PAGE} por página`;
  }

  if (btnPresentersPrev) {
    btnPresentersPrev.disabled = presentersCurrentPage <= 1;
  }
  if (btnPresentersNext) {
    btnPresentersNext.disabled = presentersCurrentPage >= totalPages;
  }

  if (presentersPageNumbers) {
    presentersPageNumbers.innerHTML = '';
    const sequence = buildPaginationSequence(presentersCurrentPage, totalPages);
    sequence.forEach((item) => {
      if (item === '...') {
        const dots = document.createElement('span');
        dots.className = 'px-1.5 text-xs font-mono text-gray-500 select-none';
        dots.textContent = '…';
        presentersPageNumbers.appendChild(dots);
        return;
      }

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = String(item);
      const isActive = item === presentersCurrentPage;
      btn.className = isActive
        ? 'min-w-[30px] h-8 px-2 rounded-lg bg-cyber-green text-black font-chakra font-extrabold text-xs shadow-[0_0_12px_rgba(0,255,102,0.35)] transition-all cursor-default'
        : 'min-w-[30px] h-8 px-2 rounded-lg bg-cyber-card border border-cyber-border hover:border-cyber-green text-gray-300 hover:text-white font-chakra font-bold text-xs transition-all cursor-pointer';
      if (!isActive) {
        btn.addEventListener('click', () => goToPresentersPage(item, true));
      }
      presentersPageNumbers.appendChild(btn);
    });
  }
}

if (inputPresentersSearch) {
  inputPresentersSearch.addEventListener('input', (e) => {
    presentersSearchQuery = e.target.value || '';
    presentersCurrentPage = 1;
    renderPresentersGrid();
  });
}

if (btnClearPresentersSearch) {
  btnClearPresentersSearch.addEventListener('click', () => {
    presentersSearchQuery = '';
    presentersCurrentPage = 1;
    if (inputPresentersSearch) {
      inputPresentersSearch.value = '';
      inputPresentersSearch.focus();
    }
    renderPresentersGrid();
  });
}

if (btnPresentersPrev) {
  btnPresentersPrev.addEventListener('click', () => {
    if (presentersCurrentPage > 1) {
      goToPresentersPage(presentersCurrentPage - 1, true);
    }
  });
}

if (btnPresentersNext) {
  btnPresentersNext.addEventListener('click', () => {
    const totalPages = Math.max(1, Math.ceil(getFilteredPresenters().length / PRESENTERS_PER_PAGE));
    if (presentersCurrentPage < totalPages) {
      goToPresentersPage(presentersCurrentPage + 1, true);
    }
  });
}

function renderPresentersGrid() {
  presentersGrid.innerHTML = '';

  if (presentersList.length === 0) {
    updatePresentersDeckControls(0, 0, 0, 0, 1);
    presentersGrid.innerHTML = `
      <div class="col-span-full p-8 text-center bg-cyber-dark border border-dashed border-cyber-border rounded-xl text-gray-400">
        <i data-lucide="users" class="w-8 h-8 mx-auto mb-2 text-gray-500"></i>
        <p class="font-chakra text-sm uppercase">No hay overlays guardados.</p>
        <p class="text-xs text-gray-500 mt-1">Haz clic en "CREAR NUEVO" para agregar a tus presentadores o casters.</p>
      </div>
    `;
    refreshIcons();
    return;
  }

  const filteredList = getFilteredPresenters();
  const totalPages = Math.max(1, Math.ceil(filteredList.length / PRESENTERS_PER_PAGE));
  if (presentersCurrentPage > totalPages) presentersCurrentPage = totalPages;
  if (presentersCurrentPage < 1) presentersCurrentPage = 1;

  if (filteredList.length === 0) {
    updatePresentersDeckControls(presentersList.length, 0, 0, 0, 1);
    const emptyDiv = document.createElement('div');
    emptyDiv.className = 'col-span-full p-8 text-center bg-cyber-dark border border-dashed border-cyber-border rounded-xl text-gray-400 space-y-2';
    emptyDiv.innerHTML = `
      <i data-lucide="search-x" class="w-8 h-8 mx-auto text-gray-500"></i>
      <p class="font-chakra text-sm uppercase text-gray-300">No se encontraron presentadores</p>
      <p class="text-xs text-gray-500" id="presenters-empty-query-label"></p>
      <button type="button" id="btn-empty-clear-search" class="mt-2 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-cyber-green/15 hover:bg-cyber-green hover:text-black border border-cyber-green/40 text-cyber-green font-chakra font-bold text-xs uppercase transition-all cursor-pointer">
        <i data-lucide="rotate-ccw" class="w-3.5 h-3.5"></i>
        <span>Limpiar búsqueda</span>
      </button>
    `;
    presentersGrid.appendChild(emptyDiv);
    const queryLabel = emptyDiv.querySelector('#presenters-empty-query-label');
    if (queryLabel) {
      queryLabel.textContent = `Sin coincidencias para "${presentersSearchQuery.trim()}".`;
    }
    const btnReset = emptyDiv.querySelector('#btn-empty-clear-search');
    if (btnReset) {
      btnReset.addEventListener('click', () => {
        presentersSearchQuery = '';
        presentersCurrentPage = 1;
        if (inputPresentersSearch) inputPresentersSearch.value = '';
        renderPresentersGrid();
      });
    }
    refreshIcons();
    return;
  }

  const startIdx = (presentersCurrentPage - 1) * PRESENTERS_PER_PAGE;
  const endIdx = Math.min(startIdx + PRESENTERS_PER_PAGE, filteredList.length);
  const pageItems = filteredList.slice(startIdx, endIdx);

  updatePresentersDeckControls(presentersList.length, filteredList.length, startIdx, endIdx, totalPages);

  pageItems.forEach((p) => {
    const isLiveLeft = currentLiveState.left && currentLiveState.left.isVisible && currentLiveState.left.presenter && currentLiveState.left.presenter.id === p.id;
    const isLiveRight = currentLiveState.right && currentLiveState.right.isVisible && currentLiveState.right.presenter && currentLiveState.right.presenter.id === p.id;
    const isQueuedLeft = currentLiveState.queue && currentLiveState.queue.left && currentLiveState.queue.left.id === p.id;
    const isQueuedRight = currentLiveState.queue && currentLiveState.queue.right && currentLiveState.queue.right.id === p.id;

    const card = document.createElement('div');
    card.className = `bg-cyber-dark border rounded-xl p-4 flex flex-col justify-between transition-all relative overflow-hidden group shadow-lg ${
      isLiveLeft || isLiveRight
        ? 'border-cyber-green ring-2 ring-cyber-green/40 shadow-[0_0_15px_rgba(0,255,102,0.2)]'
        : (isQueuedLeft || isQueuedRight)
          ? 'border-yellow-500/70'
          : 'border-cyber-border hover:border-gray-600'
    }`;

    card.innerHTML = `
      <div>
        <div class="flex items-center justify-between mb-2">
          <div class="flex items-center gap-2">
            <span class="px-2 py-0.5 rounded border border-cyber-green/40 bg-cyber-green/10 flex items-center gap-1.5 shadow-[0_0_8px_rgba(0,255,102,0.15)]">
              <img src="/assets/logo-kick.png" class="h-3 w-auto object-contain" alt="KICK">
              <span class="w-px h-3 bg-white/25"></span>
              <img src="/assets/logo-youtube.svg" class="h-3 w-auto object-contain" alt="YOUTUBE">
            </span>
            <span class="text-xs text-gray-300 font-mono">${p.handle || ''}</span>
          </div>

          <!-- Badges de estado -->
          <div class="flex items-center gap-1">
            ${isLiveLeft ? `
              <span class="text-[10px] font-chakra font-bold text-cyber-green bg-cyber-green/20 px-2 py-0.5 rounded border border-cyber-green/50 animate-pulse">
                EN VIVO (IZQ)
              </span>
            ` : ''}
            ${isLiveRight ? `
              <span class="text-[10px] font-chakra font-bold text-purple-400 bg-purple-500/20 px-2 py-0.5 rounded border border-purple-500/50 animate-pulse">
                EN VIVO (DER)
              </span>
            ` : ''}
            ${(!isLiveLeft && isQueuedLeft) ? `
              <span class="text-[10px] font-chakra font-semibold text-yellow-400 bg-yellow-500/10 px-2 py-0.5 rounded border border-yellow-500/40">
                PREPARADO (IZQ)
              </span>
            ` : ''}
            ${(!isLiveRight && isQueuedRight) ? `
              <span class="text-[10px] font-chakra font-semibold text-yellow-400 bg-yellow-500/10 px-2 py-0.5 rounded border border-yellow-500/40">
                PREPARADO (DER)
              </span>
            ` : ''}
          </div>
        </div>

        <div class="mb-2">
          <h4 class="text-lg font-bold font-rajdhani text-white uppercase tracking-wide leading-tight">
            ${p.name || 'Sin Nombre'}
          </h4>
          <div class="text-sm font-bold font-rajdhani uppercase tracking-wider" style="color: ${p.accentColor || '#00ff66'};">
            ${p.nickname || ''}
          </div>
        </div>

        <div class="flex items-center gap-2 text-xs text-gray-400 mb-3">
          <span class="px-2 py-0.5 rounded bg-black/40 border border-cyber-border font-mono">${p.role || 'HOST'}</span>
        </div>
      </div>

      <!-- BOTONES DE ACCIÓN: PREPARAR Y LANZAR DIRECTO -->
      <div class="pt-3 border-t border-cyber-border/70 space-y-2">
        <!-- Fila 1: Botones de Preparación (Sin salir en stream aún) -->
        <div class="text-[10px] text-gray-400 font-chakra font-semibold uppercase tracking-wider">
          Preparar para el próximo cambio:
        </div>
        <div class="grid grid-cols-2 gap-1.5">
          <button class="btn-queue-left py-1.5 px-2 rounded-lg font-chakra font-bold text-xs uppercase transition-all flex items-center justify-center gap-1 ${
            isQueuedLeft
              ? 'bg-yellow-500 text-black font-extrabold shadow-[0_0_10px_rgba(234,179,8,0.4)]'
              : 'bg-cyber-card border border-cyber-border hover:border-cyber-green text-gray-300 hover:text-white'
          }">
            <i data-lucide="clock" class="w-3 h-3"></i>
            <span>${isQueuedLeft ? '✓ Listo Izq' : '👈 Preparar Izq'}</span>
          </button>

          <button class="btn-queue-right py-1.5 px-2 rounded-lg font-chakra font-bold text-xs uppercase transition-all flex items-center justify-center gap-1 ${
            isQueuedRight
              ? 'bg-yellow-500 text-black font-extrabold shadow-[0_0_10px_rgba(234,179,8,0.4)]'
              : 'bg-cyber-card border border-cyber-border hover:border-purple-400 text-gray-300 hover:text-white'
          }">
            <span>${isQueuedRight ? '✓ Listo Der' : 'Preparar Der 👉'}</span>
            <i data-lucide="clock" class="w-3 h-3"></i>
          </button>
        </div>

        <!-- Fila 2: Acciones Rápidas (Lanzamiento Inmediato) y Gestión -->
        <div class="pt-1.5 flex items-center justify-between text-xs">
          <!-- Disparo Directo -->
          <div class="flex items-center gap-1">
            <button class="btn-direct-left px-2 py-1 rounded bg-cyber-green/10 hover:bg-cyber-green hover:text-black border border-cyber-green/30 text-cyber-green font-chakra font-bold text-[11px] transition-colors" title="Lanzar en vivo ya">
              ⚡ En Vivo Izq
            </button>
            <button class="btn-direct-right px-2 py-1 rounded bg-purple-500/10 hover:bg-purple-500 hover:text-white border border-purple-500/30 text-purple-400 font-chakra font-bold text-[11px] transition-colors" title="Lanzar en vivo ya">
              ⚡ En Vivo Der
            </button>
          </div>

          <div class="flex items-center gap-1">
            <button type="button" class="btn-card-export-video px-2 py-1 rounded bg-black/70 border border-cyber-green/45 hover:border-cyber-green hover:bg-cyber-green hover:text-black text-cyber-green font-chakra font-bold text-[11px] transition-all flex items-center gap-1 cursor-pointer" title="Descargar video animado con entrada/salida y fondo negro para edición">
              <i data-lucide="film" class="w-3.5 h-3.5"></i>
              <span>Video</span>
            </button>
            <button class="btn-card-edit p-1.5 rounded bg-cyber-card border border-cyber-border hover:border-gray-500 text-gray-400 hover:text-white" title="Editar">
              <i data-lucide="edit-3" class="w-3.5 h-3.5"></i>
            </button>
            <button class="btn-card-delete p-1.5 rounded bg-cyber-card border border-cyber-border hover:border-red-500 hover:text-red-400 text-gray-400" title="Eliminar">
              <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        </div>
      </div>
    `;

    // Listeners
    const btnQLeft = card.querySelector('.btn-queue-left');
    btnQLeft.addEventListener('click', () => {
      currentLiveState.queue.left = p;
      saveToLocalStorage();
      socket.emit('prepare-slot', { slot: 'left', presenter: p });
      showToast(`👈 Preparado en lado izquierdo: ${p.name}`);
    });

    const btnQRight = card.querySelector('.btn-queue-right');
    btnQRight.addEventListener('click', () => {
      currentLiveState.queue.right = p;
      saveToLocalStorage();
      socket.emit('prepare-slot', { slot: 'right', presenter: p });
      showToast(`👉 Preparado en lado derecho: ${p.name}`);
    });

    const btnDLeft = card.querySelector('.btn-direct-left');
    btnDLeft.addEventListener('click', () => {
      socket.emit('show-slot', { slot: 'left', presenter: p, autoHideSeconds: currentAutoHide });
    });

    const btnDRight = card.querySelector('.btn-direct-right');
    btnDRight.addEventListener('click', () => {
      socket.emit('show-slot', { slot: 'right', presenter: p, autoHideSeconds: currentAutoHide });
    });

    const btnExportVideo = card.querySelector('.btn-card-export-video');
    if (btnExportVideo) {
      btnExportVideo.addEventListener('click', () => {
        openSocialVideoExportModal(p, 'center-left');
      });
    }

    const btnEdit = card.querySelector('.btn-card-edit');
    btnEdit.addEventListener('click', () => openEditModal(p));

    const btnDelete = card.querySelector('.btn-card-delete');
    btnDelete.addEventListener('click', () => {
      if (confirm(`¿Eliminar definitivamente a "${p.name}"?`)) {
        presentersList = presentersList.filter(x => x.id !== p.id);
        saveToLocalStorage();
        socket.emit('delete-presenter', p.id, (res) => {
          showToast(`🗑️ Presentador "${p.name}" eliminado`);
        });
        fetch(`/api/presenters/${p.id}`, { method: 'DELETE' }).catch(err => console.warn('REST delete presenter:', err));
        renderPresentersGrid();
        updateSelectOptions();
      }
    });

    presentersGrid.appendChild(card);
  });

  refreshIcons();
}

// ============================================================
// MODAL: CREAR / EDITAR PRESENTADOR
// ============================================================
function openCreateModal() {
  modalTitle.innerHTML = `<i data-lucide="user-plus" class="w-5 h-5 text-cyber-green"></i> CREAR NUEVO PRESENTADOR`;
  formId.value = '';
  formName.value = '';
  formNick.value = '';
  formHandle.value = '@';
  formRole.value = 'HOST';
  formAccentColor.value = '#00ff66';
  formDefaultSide.value = 'left';

  presenterModal.classList.remove('hidden');
  presenterModal.classList.add('flex');
  refreshIcons();
  formName.focus();
}

function openEditModal(p) {
  modalTitle.innerHTML = `<i data-lucide="edit-3" class="w-5 h-5 text-cyber-green"></i> EDITAR PRESENTADOR`;
  formId.value = p.id || '';
  formName.value = p.name || '';
  formNick.value = (p.nickname || '').replace(/[“”"]/g, '');
  formHandle.value = p.handle || '';
  formRole.value = p.role || '';
  formAccentColor.value = p.accentColor || '#00ff66';
  formDefaultSide.value = p.defaultSide || 'left';

  presenterModal.classList.remove('hidden');
  presenterModal.classList.add('flex');
  refreshIcons();
  formName.focus();
}

function closeModal() {
  presenterModal.classList.add('hidden');
  presenterModal.classList.remove('flex');
}

btnOpenCreateModal.addEventListener('click', openCreateModal);
btnCloseModal.addEventListener('click', closeModal);
btnCancelModal.addEventListener('click', closeModal);

presenterForm.addEventListener('submit', (e) => {
  e.preventDefault();

  let nick = formNick.value.trim();
  if (nick && !nick.startsWith('“') && !nick.startsWith('"')) {
    nick = `“${nick}”`;
  }

  const presenterData = {
    id: formId.value || `pres-${Date.now()}`,
    name: formName.value.trim().toUpperCase(),
    nickname: nick.toUpperCase(),
    platform: 'kick',
    platformName: 'KICK',
    handle: formHandle.value.trim(),
    role: formRole.value.trim().toUpperCase(),
    accentColor: formAccentColor.value,
    defaultSide: formDefaultSide.value
  };

  // 1. Guardar de inmediato en estado local y LocalStorage
  const existingIdx = presentersList.findIndex(p => p.id === presenterData.id);
  if (existingIdx !== -1) {
    presentersList[existingIdx] = presenterData;
  } else {
    presentersList.push(presenterData);
    if (!presentersSearchQuery.trim()) {
      presentersCurrentPage = Math.max(1, Math.ceil(presentersList.length / PRESENTERS_PER_PAGE));
    }
  }
  saveToLocalStorage();
  updateSelectOptions();
  renderPresentersGrid();

  // 2. Emitir a Socket y servidor
  socket.emit('save-presenter', presenterData, (res) => {
    // Confirmación del servidor
  });

  // 3. Respaldo directo REST para persistencia garantizada en base de datos
  fetch(`/api/presenters/${presenterData.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(presenterData)
  }).catch(err => console.warn('REST save presenter:', err));

  showToast(`💾 Presentador "${presenterData.name}" guardado exitosamente`);
  closeModal();
});

// ============================================================
// RESPALDO Y RESTAURACIÓN (EXPORTAR / IMPORTAR JSON)
// ============================================================
if (btnExportBackup) {
  btnExportBackup.addEventListener('click', () => {
    const backupData = {
      version: 1,
      exportedAt: new Date().toISOString(),
      presenters: presentersList,
      settings: {
        scale: currentLiveState.scale,
        defaultAutoHide: currentAutoHide,
        queue: {
          leftId: currentLiveState.queue?.left?.id || null,
          rightId: currentLiveState.queue?.right?.id || null
        }
      }
    };

    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStr = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `birraverde-stream-overlays-${dateStr}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showToast('📦 Respaldo descargado correctamente');
  });
}

if (inputImportBackup) {
  inputImportBackup.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target.result);
        if (!data || !Array.isArray(data.presenters)) {
          throw new Error('El archivo no tiene el formato válido de presentadores.');
        }

        presentersList = data.presenters;
        if (data.settings) {
          if (typeof data.settings.scale === 'number') currentLiveState.scale = data.settings.scale;
          if (typeof data.settings.defaultAutoHide === 'number') currentAutoHide = data.settings.defaultAutoHide;
        }

        saveToLocalStorage();
        updateSelectOptions();
        renderPresentersGrid();
        updateScaleUI(currentLiveState.scale);
        updateAutoHideUI(currentAutoHide);

        socket.emit('import-backup', data, (res) => {
          showToast('✅ Copia de seguridad restaurada y sincronizada en el servidor');
        });
      } catch (err) {
        alert('Error al importar el archivo: ' + err.message);
        showToast('❌ Error al importar respaldo', 'error');
      }
      inputImportBackup.value = '';
    };
    reader.readAsText(file);
  });
}

// ============================================================
// MODAL: OBS URL
// ============================================================
btnCopyObs.addEventListener('click', () => {
  const overlayUrl = `${window.location.protocol}//${window.location.host}/overlay`;
  obsUrlInput.value = overlayUrl;
  obsModal.classList.remove('hidden');
  obsModal.classList.add('flex');
  refreshIcons();
});

btnCloseObsModal.addEventListener('click', () => {
  obsModal.classList.add('hidden');
  obsModal.classList.remove('flex');
});

btnCopyUrlInside.addEventListener('click', () => {
  navigator.clipboard.writeText(obsUrlInput.value).then(() => {
    btnCopyUrlInside.textContent = '¡Copiado!';
    btnCopyUrlInside.className = 'px-4 py-2 rounded-lg bg-emerald-400 text-black font-bold font-chakra shrink-0';
    setTimeout(() => {
      btnCopyUrlInside.textContent = 'Copiar';
      btnCopyUrlInside.className = 'px-4 py-2 rounded-lg bg-cyber-green text-black font-bold font-chakra hover:bg-emerald-400 shrink-0';
    }, 2000);
  });
});

// ============================================================
// NAVEGACIÓN NAVBAR (PESTAÑAS)
// ============================================================
function switchMainTab(tab, options = {}) {
  const fromUserClick = !!(options && options.fromUserClick);
  const inactiveBtnClass = 'nav-tab flex items-center gap-1.5 px-2.5 xl:px-3 py-1.5 rounded-lg text-[11px] xl:text-xs font-chakra font-bold text-gray-300 hover:text-white hover:bg-cyber-card transition-all cursor-pointer whitespace-nowrap shrink-0';
  const activeBtnClass = 'nav-tab active flex items-center gap-1.5 px-2.5 xl:px-3 py-1.5 rounded-lg text-[11px] xl:text-xs font-chakra font-bold transition-all bg-cyber-green text-black shadow-[0_0_12px_rgba(0,255,102,0.3)] cursor-pointer whitespace-nowrap shrink-0';

  // Ocultar todos los paneles
  if (tabPanelMain) tabPanelMain.classList.add('hidden');
  if (tabPanelMulticam) tabPanelMulticam.classList.add('hidden');
  if (tabPanelAnimations) tabPanelAnimations.classList.add('hidden');
  if (tabPanelAnnouncements) tabPanelAnnouncements.classList.add('hidden');
  if (tabPanelMusic) tabPanelMusic.classList.add('hidden');
  if (tabPanelMods) tabPanelMods.classList.add('hidden');
  if (tabPanelConfig) tabPanelConfig.classList.add('hidden');

  // Resetear estados visuales de botones
  if (navTabMain) navTabMain.className = inactiveBtnClass;
  if (navTabMulticam) navTabMulticam.className = inactiveBtnClass;
  if (navTabAnimations) navTabAnimations.className = inactiveBtnClass;
  if (navTabAnnouncements) navTabAnnouncements.className = inactiveBtnClass;
  if (navTabMusic) navTabMusic.className = inactiveBtnClass;
  if (navTabMods) navTabMods.className = inactiveBtnClass;
  if (navTabConfig) navTabConfig.className = inactiveBtnClass;

  if (tab === 'config' || tab === 'settings') {
    if (tabPanelConfig) tabPanelConfig.classList.remove('hidden');
    if (navTabConfig) navTabConfig.className = activeBtnClass;
    localStorage.setItem('birraverde_active_tab', 'config');
  } else if (tab === 'music' || tab === 'musica') {
    if (tabPanelMusic) tabPanelMusic.classList.remove('hidden');
    if (navTabMusic) navTabMusic.className = activeBtnClass;
    localStorage.setItem('birraverde_active_tab', 'music');
  } else if (tab === 'mods') {
    if (tabPanelMods) tabPanelMods.classList.remove('hidden');
    if (navTabMods) navTabMods.className = activeBtnClass;
    localStorage.setItem('birraverde_active_tab', 'mods');
    if (typeof onEnterModsTab === 'function') {
      onEnterModsTab({ fromUserClick });
    }
  } else if (tab === 'announcements' || tab === 'anuncios') {
    if (tabPanelAnnouncements) tabPanelAnnouncements.classList.remove('hidden');
    if (navTabAnnouncements) navTabAnnouncements.className = activeBtnClass;
    localStorage.setItem('birraverde_active_tab', 'announcements');
  } else if (tab === 'animations' || tab === 'scenes' || tab === 'multicam') {
    if (tabPanelAnimations) tabPanelAnimations.classList.remove('hidden');
    if (navTabAnimations) navTabAnimations.className = activeBtnClass;

    // Actualizar URLs de Multicam con el host actual
    if (multicamGuestLink) multicamGuestLink.value = window.location.origin + '/guest';
    if (multicamObsLink) multicamObsLink.value = window.location.origin + '/overlay';

    if (tab === 'multicam') {
      setTimeout(() => toggleMulticamModule(true), 50);
    }
    setTimeout(adjustPreviewScale, 60);
    localStorage.setItem('birraverde_active_tab', 'scenes');
  } else {
    if (tabPanelMain) tabPanelMain.classList.remove('hidden');
    if (navTabMain) navTabMain.className = activeBtnClass;
    localStorage.setItem('birraverde_active_tab', 'main');
    setTimeout(adjustPreviewScale, 50);
  }
  if (typeof reportAdminPresenceNow === 'function') {
    reportAdminPresenceNow();
  }
  refreshIcons();
}

if (navTabMain) {
  navTabMain.addEventListener('click', () => switchMainTab('main', { fromUserClick: true }));
}
if (navTabMulticam) {
  navTabMulticam.addEventListener('click', () => switchMainTab('multicam', { fromUserClick: true }));
}
if (navTabAnimations) {
  navTabAnimations.addEventListener('click', () => switchMainTab('animations', { fromUserClick: true }));
}
if (navTabAnnouncements) {
  navTabAnnouncements.addEventListener('click', () => switchMainTab('announcements', { fromUserClick: true }));
}
if (navTabMusic) {
  navTabMusic.addEventListener('click', () => switchMainTab('music', { fromUserClick: true }));
}
if (navTabMods) {
  navTabMods.addEventListener('click', () => switchMainTab('mods', { fromUserClick: true }));
}
if (navTabConfig) {
  navTabConfig.addEventListener('click', () => switchMainTab('config', { fromUserClick: true }));
}

window.setQuickTestMessage = function(text) {
  if (inputAnnouncementText) {
    inputAnnouncementText.value = text;
    inputAnnouncementText.focus();
  }
};

// ============================================================
// BANCO DE ANIMACIONES: DESPLEGAR/CONTRAER ESCENA
// ============================================================
let isVeladaPanelOpen = false;

function toggleVeladaModule(forceState) {
  if (typeof forceState === 'boolean') {
    isVeladaPanelOpen = forceState;
  } else {
    isVeladaPanelOpen = !isVeladaPanelOpen;
  }

  if (sceneModuleVelada) {
    if (isVeladaPanelOpen) {
      sceneModuleVelada.classList.remove('hidden');
      if (textToggleVeladaPanel) textToggleVeladaPanel.textContent = 'OCULTAR';
      if (iconToggleVeladaPanel) iconToggleVeladaPanel.setAttribute('data-lucide', 'chevron-up');
      if (cardSceneVelada) {
        cardSceneVelada.classList.add('border-cyber-green', 'shadow-[0_0_20px_rgba(0,255,102,0.2)]');
      }
      setTimeout(() => {
        sceneModuleVelada.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 50);
    } else {
      sceneModuleVelada.classList.add('hidden');
      if (textToggleVeladaPanel) textToggleVeladaPanel.textContent = 'ABRIR CONSOLA';
      if (iconToggleVeladaPanel) iconToggleVeladaPanel.setAttribute('data-lucide', 'chevron-down');
      if (cardSceneVelada) {
        cardSceneVelada.classList.remove('border-cyber-green', 'shadow-[0_0_20px_rgba(0,255,102,0.2)]');
      }
    }
    refreshIcons();
  }
}

if (btnToggleVeladaPanel) {
  btnToggleVeladaPanel.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleVeladaModule();
  });
}

if (cardSceneVelada) {
  cardSceneVelada.addEventListener('click', (e) => {
    if (e.target.closest('#btn-toggle-velada-panel')) return;
    toggleVeladaModule();
  });
}

if (btnCollapseVeladaPanel) {
  btnCollapseVeladaPanel.addEventListener('click', () => {
    toggleVeladaModule(false);
  });
}

// ============================================================
// BANCO DE ANIMACIONES: ESCENA MULTICAM
// ============================================================
let isMulticamPanelOpen = false;

function toggleMulticamModule(forceState) {
  if (typeof forceState === 'boolean') {
    isMulticamPanelOpen = forceState;
  } else {
    isMulticamPanelOpen = !isMulticamPanelOpen;
  }

  if (sceneModuleMulticam) {
    if (isMulticamPanelOpen) {
      sceneModuleMulticam.classList.remove('hidden');
      if (textToggleMulticamPanel) textToggleMulticamPanel.textContent = 'OCULTAR';
      if (iconToggleMulticamPanel) iconToggleMulticamPanel.setAttribute('data-lucide', 'chevron-up');
      if (cardSceneMulticam) {
        cardSceneMulticam.classList.add('border-cyan-400', 'shadow-[0_0_20px_rgba(6,182,212,0.2)]');
      }
      setTimeout(() => {
        adjustPreviewScale();
        sceneModuleMulticam.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 50);
    } else {
      sceneModuleMulticam.classList.add('hidden');
      if (textToggleMulticamPanel) textToggleMulticamPanel.textContent = 'ABRIR CONSOLA';
      if (iconToggleMulticamPanel) iconToggleMulticamPanel.setAttribute('data-lucide', 'chevron-down');
      if (cardSceneMulticam) {
        cardSceneMulticam.classList.remove('border-cyan-400', 'shadow-[0_0_20px_rgba(6,182,212,0.2)]');
      }
    }
    refreshIcons();
  }
}

if (btnToggleMulticamPanel) {
  btnToggleMulticamPanel.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleMulticamModule();
  });
}

if (cardSceneMulticam) {
  cardSceneMulticam.addEventListener('click', (e) => {
    if (e.target.closest('#btn-toggle-multicam-panel')) return;
    toggleMulticamModule();
  });
}

if (btnCollapseMulticamPanel) {
  btnCollapseMulticamPanel.addEventListener('click', () => {
    toggleMulticamModule(false);
  });
}

// Lanzar Multicam a la misma fuente /overlay de OBS
if (btnLaunchMulticamScene) {
  btnLaunchMulticamScene.addEventListener('click', () => {
    const sceneMode = selectMulticamSceneQuick ? selectMulticamSceneQuick.value : 'pip-corner-tr';
    socket.emit('show-multicam', { scene: sceneMode });
    showToast('🎬 Cámaras Multicam lanzadas al stream en /overlay');
  });
}

if (btnHideMulticamScene) {
  btnHideMulticamScene.addEventListener('click', () => {
    socket.emit('hide-multicam');
    showToast('✕ Cámaras Multicam retiradas de /overlay');
  });
}

if (selectMulticamSceneQuick) {
  selectMulticamSceneQuick.addEventListener('change', () => {
    const scene = selectMulticamSceneQuick.value;
    socket.emit('multicam-change-scene', { scene });
    showToast(`📐 Modo cambiado a: ${scene}`);
  });
}

// ============================================================
// OVERLAY SUPERIOR DINÁMICO (HUD BIRRAVERDE Y BARRA DE EVENTOS)
// ============================================================
function syncTopHudSpectrumAdminUI(isEnabled) {
  const on = isEnabled !== false;
  if (btnToggleTopHudSpectrum && textTopHudSpectrum) {
    if (on) {
      btnToggleTopHudSpectrum.className = 'px-3.5 py-2 rounded-xl bg-cyber-green text-black border border-cyber-green font-chakra font-extrabold text-xs uppercase hover:bg-emerald-400 transition-all flex items-center gap-1.5 shadow-[0_0_14px_rgba(0,255,102,0.35)] cursor-pointer';
      textTopHudSpectrum.textContent = 'ESPECTRO EN HUD: ON';
    } else {
      btnToggleTopHudSpectrum.className = 'px-3.5 py-2 rounded-xl bg-cyber-card border border-cyber-border hover:border-gray-500 text-gray-400 font-chakra font-bold text-xs uppercase transition-all flex items-center gap-1.5 cursor-pointer';
      textTopHudSpectrum.textContent = 'ESPECTRO EN HUD: OFF';
    }
  }
  if (topHudSpectrumStatusBadge) {
    if (on) {
      topHudSpectrumStatusBadge.className = 'px-2 py-0.5 rounded bg-cyber-green/20 text-cyber-green text-[10px] font-mono font-bold border border-cyber-green/40 uppercase';
      topHudSpectrumStatusBadge.textContent = 'ESPECTRO ACTIVO';
    } else {
      topHudSpectrumStatusBadge.className = 'px-2 py-0.5 rounded bg-gray-800 text-gray-400 text-[10px] font-mono font-bold border border-gray-700 uppercase';
      topHudSpectrumStatusBadge.textContent = 'ESPECTRO APAGADO';
    }
  }
  if (btnCfgCardTopHudSpectrum && textCfgCardTopHudSpectrum) {
    if (on) {
      btnCfgCardTopHudSpectrum.className = 'w-full sm:w-auto px-4 py-2.5 rounded-xl bg-cyber-green text-black font-chakra font-extrabold text-xs uppercase hover:bg-emerald-400 transition-all flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(0,255,102,0.3)] cursor-pointer shrink-0';
      textCfgCardTopHudSpectrum.textContent = 'ESPECTRO ACTIVO (APAGAR)';
    } else {
      btnCfgCardTopHudSpectrum.className = 'w-full sm:w-auto px-4 py-2.5 rounded-xl bg-cyber-card border border-cyber-border hover:border-cyber-green text-gray-300 hover:text-cyber-green font-chakra font-extrabold text-xs uppercase transition-all flex items-center justify-center gap-2 cursor-pointer shrink-0';
      textCfgCardTopHudSpectrum.textContent = 'ACTIVAR ESPECTRO EN HUD';
    }
  }
}

function handleToggleTopHudSpectrum() {
  const isCurrentOn = (currentLiveState && currentLiveState.topHud)
    ? currentLiveState.topHud.spectrumEnabled !== false
    : true;
  const nextOn = !isCurrentOn;
  if (currentLiveState && currentLiveState.topHud) {
    currentLiveState.topHud.spectrumEnabled = nextOn;
  }
  syncTopHudSpectrumAdminUI(nextOn);
  socket.emit('toggle-top-hud-spectrum', { enabled: nextOn });
  showToast(nextOn
    ? '🟢 Espectro musical en HUD Superior ACTIVADO (Bajos • Medios • Agudos)'
    : '⏸️ Espectro musical en HUD Superior DESACTIVADO');
}

if (btnToggleTopHudSpectrum) {
  btnToggleTopHudSpectrum.addEventListener('click', handleToggleTopHudSpectrum);
}

if (btnToggleTopHud) {
  btnToggleTopHud.addEventListener('click', () => {
    const isCurrentVisible = currentLiveState.topHud ? currentLiveState.topHud.isVisible !== false : true;
    socket.emit('toggle-top-hud', { isVisible: !isCurrentVisible });
    showToast(!isCurrentVisible ? '👁️ Overlay Superior Activado' : '🕶️ Overlay Superior Ocultado');
  });
}

if (btnSaveTopHudText && inputTopHudText) {
  btnSaveTopHudText.addEventListener('click', () => {
    const text = inputTopHudText.value.trim();
    socket.emit('update-top-hud-text', { text });
    showToast('✅ Texto de marquesina actualizado en OBS');
  });

  inputTopHudText.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      btnSaveTopHudText.click();
    }
  });
}

// Simulador de Eventos (Follows, Donaciones, Comentarios)
if (btnTestFollow) {
  btnTestFollow.addEventListener('click', () => {
    const testUsers = ['@alex_gamer', '@valen_kick', '@cyber_streamer', '@birra_fan', '@rodrigo_live'];
    const user = testUsers[Math.floor(Math.random() * testUsers.length)];
    socket.emit('trigger-hud-alert', {
      type: 'follow',
      user: user,
      detail: 'se acaba de suscribir / seguir al stream'
    });
    showToast(`⭐ Simulación enviada: Follow de ${user}`);
  });
}

if (btnTestDonation) {
  btnTestDonation.addEventListener('click', () => {
    const amounts = ['$5.00', '$10.00', '$25.00', '$50.00', '$100.00'];
    const testUsers = ['@el_donador', '@luismishit_fan', '@santi_birra', '@vip_kick'];
    const msgs = ['¡Gran transmisión!', 'Para las birras del stream 🍻', 'Apoyando el directo 🔥', '¡Vamos con todo el hype!'];
    const user = testUsers[Math.floor(Math.random() * testUsers.length)];
    const amount = amounts[Math.floor(Math.random() * amounts.length)];
    const msg = msgs[Math.floor(Math.random() * msgs.length)];
    socket.emit('trigger-hud-alert', {
      type: 'donation',
      user: user,
      amount: amount,
      detail: msg
    });
    showToast(`💎 Simulación enviada: Donación de ${user} (${amount})`);
  });
}

if (btnTestComment) {
  btnTestComment.addEventListener('click', () => {
    const testComments = [
      { user: '@facu_kick', msg: '¡Qué buen overlay se armaron!' },
      { user: '@marian_99', msg: '¿A qué hora empieza la pelea estelar?' },
      { user: '@nico_birra', msg: '¡El mejor stream de Kick de lejos!' }
    ];
    const item = testComments[Math.floor(Math.random() * testComments.length)];
    socket.emit('trigger-hud-alert', {
      type: 'comment',
      user: item.user,
      detail: item.msg
    });
    showToast(`💬 Simulación enviada: Comentario de ${item.user}`);
  });
}

// ============================================================
// RECUADRO INFERIOR DE CHAT Y LECTURA TTS
// ============================================================
if (btnToggleTts) {
  btnToggleTts.addEventListener('click', () => {
    const isCurrentlyOn = currentLiveState.chatOverlay ? currentLiveState.chatOverlay.ttsEnabled !== false : true;
    socket.emit('toggle-chat-tts', { enabled: !isCurrentlyOn });
    showToast(!isCurrentlyOn ? '🔊 Voz TTS Activada' : '🔇 Voz TTS Silenciada');
  });
}

if (inputChatPrefix) {
  inputChatPrefix.addEventListener('change', () => {
    const prefix = inputChatPrefix.value.trim() || '!anuncio';
    inputChatPrefix.value = prefix;
    socket.emit('update-chat-prefix', { prefix });
    showToast(`⚙️ Prefijo de chat actualizado: ${prefix}`);
  });
}

// Catálogo limpio de 4 voces neuronales reales (2 Masculinas + 2 Femeninas)
const ADMIN_CURATED_TTS_VOICES = [
  { id: 'es-ES-AlvaroNeural', label: '🎩 Masculino — Álvaro (España • Locutor)', gender: 'male' },
  { id: 'es-AR-TomasNeural', label: '🇦🇷 Masculino — Tomás (Argentina)', gender: 'male' },
  { id: 'es-AR-ElenaNeural', label: '🇦🇷 Femenino — Elena (Argentina)', gender: 'female' },
  { id: 'es-MX-DaliaNeural', label: '🇲🇽 Femenino — Dalia (Latino)', gender: 'female' }
];

function resolveAdminCuratedTtsVoice(rawName = '') {
  const val = String(rawName || '').trim();
  if (ADMIN_CURATED_TTS_VOICES.some(v => v.id === val)) return val;
  const lower = val.toLowerCase();
  if (lower.includes('tomas') || lower.includes('tomás')) return 'es-AR-TomasNeural';
  if (lower.includes('elena')) return 'es-AR-ElenaNeural';
  if (lower.includes('dalia') || lower.includes('sabina') || lower.includes('elvira') || lower.includes('female') || lower.includes('femenin')) {
    return 'es-MX-DaliaNeural';
  }
  return 'es-ES-AlvaroNeural';
}

function populateVoiceDropdown() {
  if (!selectTtsVoice) return;

  const currentRaw = (currentLiveState.chatOverlay && currentLiveState.chatOverlay.ttsVoiceName) || selectTtsVoice.value || 'es-ES-AlvaroNeural';
  const selectedId = resolveAdminCuratedTtsVoice(currentRaw);

  selectTtsVoice.innerHTML = '';

  const groupMale = document.createElement('optgroup');
  groupMale.label = '🎙️ Voces Masculinas';
  ADMIN_CURATED_TTS_VOICES.filter(v => v.gender === 'male').forEach(v => {
    const opt = document.createElement('option');
    opt.value = v.id;
    opt.textContent = v.label;
    groupMale.appendChild(opt);
  });
  selectTtsVoice.appendChild(groupMale);

  const groupFemale = document.createElement('optgroup');
  groupFemale.label = '🎙️ Voces Femeninas';
  ADMIN_CURATED_TTS_VOICES.filter(v => v.gender === 'female').forEach(v => {
    const opt = document.createElement('option');
    opt.value = v.id;
    opt.textContent = v.label;
    groupFemale.appendChild(opt);
  });
  selectTtsVoice.appendChild(groupFemale);

  selectTtsVoice.value = selectedId;

  if (voiceDetectedCount) {
    voiceDetectedCount.textContent = '4 voces neuronales reales (2 Masculinas • 2 Femeninas)';
  }
}

populateVoiceDropdown();

function emitChatTtsConfig() {
  const style = selectTtsStyle ? selectTtsStyle.value : 'equipo';
  const rate = selectTtsRate ? parseFloat(selectTtsRate.value) : 0.93;
  const pitch = selectTtsPitch ? parseFloat(selectTtsPitch.value) : 0.82;
  const voiceName = selectTtsVoice ? resolveAdminCuratedTtsVoice(selectTtsVoice.value) : 'es-ES-AlvaroNeural';

  socket.emit('update-chat-tts-config', { style, rate, pitch, voiceName });
}

if (selectTtsVoice) {
  selectTtsVoice.addEventListener('change', () => {
    emitChatTtsConfig();
    playAdminButlerPreview('Voz configurada y lista para el stream', 'Equipo');
    const selectedLabel = selectTtsVoice.options[selectTtsVoice.selectedIndex]
      ? selectTtsVoice.options[selectTtsVoice.selectedIndex].text
      : selectTtsVoice.value;
    showToast(`🎙️ Voz seleccionada: ${selectedLabel}`);
  });
}

if (selectTtsPitch) {
  selectTtsPitch.addEventListener('change', () => {
    emitChatTtsConfig();
    playAdminButlerPreview('Tono calibrado', 'Equipo');
    showToast(`🎚️ Tono de voz actualizado: ${selectTtsPitch.options[selectTtsPitch.selectedIndex].text}`);
  });
}

if (selectTtsRate) {
  selectTtsRate.addEventListener('change', () => {
    emitChatTtsConfig();
    showToast(`⚡ Cadencia de voz actualizada: ${selectTtsRate.value}x`);
  });
}

if (selectTtsStyle) {
  selectTtsStyle.addEventListener('change', () => {
    emitChatTtsConfig();
    showToast(`🎙️ Estilo de locución: ${selectTtsStyle.options[selectTtsStyle.selectedIndex].text}`);
  });
}

// El Panel de Host es 100% silencioso (solo control) para evitar eco con OBS (/overlay)
function playAdminButlerPreview(text, user) {
  if ('speechSynthesis' in window) {
    try { window.speechSynthesis.cancel(); } catch (e) {}
  }
}

if (btnPreviewVoiceSample) {
  btnPreviewVoiceSample.addEventListener('click', () => {
    socket.emit('trigger-chat-announcement', {
      user: 'BirraVerde',
      text: 'Prueba de voz en el overlay de OBS',
      tts: true,
      isTest: true,
      ttsStyle: selectTtsStyle ? selectTtsStyle.value : 'equipo',
      ttsRate: selectTtsRate ? parseFloat(selectTtsRate.value) : 0.93,
      ttsPitch: selectTtsPitch ? parseFloat(selectTtsPitch.value) : 0.82,
      ttsVoiceName: selectTtsVoice ? selectTtsVoice.value : ''
    });
    showToast('🎙️ Muestra de voz enviada únicamente al Overlay de OBS (Panel sin sonido)');
  });
}

if (btnSendAnnouncement) {
  btnSendAnnouncement.addEventListener('click', () => {
    const user = (inputAnnouncementUser ? inputAnnouncementUser.value.trim() : '') || '@espectador';
    const text = (inputAnnouncementText ? inputAnnouncementText.value.trim() : '');
    if (!text) {
      showToast('⚠️ Ingresa un mensaje para el anuncio', 'error');
      return;
    }

    const style = selectTtsStyle ? selectTtsStyle.value : 'equipo';
    const rate = selectTtsRate ? parseFloat(selectTtsRate.value) : 0.93;
    const pitch = selectTtsPitch ? parseFloat(selectTtsPitch.value) : 0.82;
    const voiceName = selectTtsVoice ? selectTtsVoice.value : '';
    const selectPlatform = document.getElementById('select-announcement-platform');
    const platform = selectPlatform ? selectPlatform.value : 'kick';

    socket.emit('trigger-chat-announcement', {
      user: user,
      text: text,
      platform: platform,
      tts: currentLiveState.chatOverlay ? currentLiveState.chatOverlay.ttsEnabled !== false : true,
      isTest: true,
      ttsStyle: style,
      ttsRate: rate,
      ttsPitch: pitch,
      ttsVoiceName: voiceName
    });

    showToast(`📢 Anuncio (${platform === 'youtube' ? 'YouTube' : 'Kick'}) enviado al Overlay de OBS: ${user}`);
  });

  if (inputAnnouncementText) {
    inputAnnouncementText.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        btnSendAnnouncement.click();
      }
    });
  }
}

if (btnHideAnnouncement) {
  btnHideAnnouncement.addEventListener('click', () => {
    socket.emit('hide-chat-announcement');
    showToast('✕ Anuncio retirado de pantalla');
  });
}

// Conexión y Notificaciones de Kick Chat y YouTube Live Chat
socket.on('kick-chat-status', (status) => {
  const kickDot = document.getElementById('kick-chat-dot');
  if (kickDot) {
    if (status && status.connected) {
      kickDot.className = 'w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0';
      kickDot.title = 'Conectado a Kick Chat @birraverde';
    } else {
      kickDot.className = 'w-2.5 h-2.5 rounded-full bg-yellow-500 animate-pulse shrink-0';
      kickDot.title = 'Reconectando a Kick Chat...';
    }
  }
});

socket.on('youtube-chat-status', (status) => {
  const ytDot = document.getElementById('youtube-chat-dot');
  const ytText = document.getElementById('youtube-chat-status-text');
  const ytLink = document.getElementById('link-open-youtube-chat');
  if (ytDot) {
    if (status && status.connected) {
      ytDot.className = 'w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0';
      ytDot.title = `Conectado a YouTube Live (${status.videoId || ''})`;
    } else {
      ytDot.className = 'w-2.5 h-2.5 rounded-full bg-yellow-500 animate-pulse shrink-0';
      ytDot.title = (status && status.statusMessage) || 'Reconectando a YouTube Live Chat...';
    }
  }
  if (ytText && status && status.statusMessage) {
    ytText.textContent = status.statusMessage;
  }
  if (ytLink && status && status.url) {
    ytLink.href = status.url;
  }
});

const btnSaveYoutubeChat = document.getElementById('btn-save-youtube-chat');
const inputYoutubeChatUrl = document.getElementById('input-youtube-chat-url');
if (btnSaveYoutubeChat && inputYoutubeChatUrl) {
  const saveYoutubeChatUrl = () => {
    const url = inputYoutubeChatUrl.value.trim();
    if (!url) {
      showToast('⚠️ Pegá el link del chat o directo de YouTube Live', 'error');
      return;
    }
    btnSaveYoutubeChat.disabled = true;
    socket.emit('update-youtube-chat-url', { url }, (res) => {
      btnSaveYoutubeChat.disabled = false;
      if (res && res.success) {
        showToast(`🔴 YouTube Live Chat actualizado (ID: ${res.videoId})`);
      } else {
        showToast(`⚠️ ${(res && res.error) || 'No se pudo actualizar el link de YouTube'}`, 'error');
      }
    });
  };
  btnSaveYoutubeChat.addEventListener('click', saveYoutubeChatUrl);
  inputYoutubeChatUrl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      saveYoutubeChatUrl();
    }
  });
}

socket.on('chat-announcement', (payload) => {
  if (!payload) return;
  if (payload.source === 'kickbot') {
    const icon = payload.customIcon || '🔔';
    const label = payload.customTitle || payload.prefix || 'ALERTA KICKBOT';
    showToast(`${icon} ${label}: ${payload.user}`);
  } else if (payload.source === 'kick') {
    showToast(`📢 Anuncio de Kick (${payload.user}): "${payload.text}"`);
  } else if (payload.source === 'youtube') {
    showToast(`📢 Anuncio de YouTube (${payload.user}): "${payload.text}"`);
  }
});

// ============================================================
// LÓGICA DEL SISTEMA MULTICAM (HOST ADMIN)
// ============================================================
const SCENE_NAMES = {
  'pip-corner-tl': 'Esquina Sup. Izquierda (Arriba Izq.)',
  'pip-corner-bl': 'Esquina Inf. Izquierda (Abajo Izq.)',
  'pip-corner-tr': 'Esquina Sup. Derecha (Arriba Der.)',
  'pip-corner-br': 'Esquina Inf. Derecha (Abajo Der.)',
  'pip-bottom-bar': 'Barra Inferior (Abajo)',
  'grid': 'Mosaico Completo (Fondo Láser BirraVerde)'
};

const rangeMulticamScale = document.getElementById('range-multicam-scale');
const labelMulticamScaleVal = document.getElementById('label-multicam-scale-val');

function updateScaleUI(scaleVal) {
  if (scaleVal === undefined || scaleVal === null) return;
  const pct = Math.round(Number(scaleVal) * 100);
  if (labelMulticamScaleVal) labelMulticamScaleVal.textContent = pct + '%';
  if (rangeMulticamScale && Math.abs(parseFloat(rangeMulticamScale.value) - Number(scaleVal)) > 0.01) {
    rangeMulticamScale.value = scaleVal;
  }
}

if (rangeMulticamScale) {
  rangeMulticamScale.addEventListener('input', () => {
    const scaleVal = parseFloat(rangeMulticamScale.value);
    updateScaleUI(scaleVal);
    socket.emit('multicam-save-settings', { camScale: scaleVal });
  });
}

document.querySelectorAll('.btn-preset-scale').forEach(btn => {
  btn.addEventListener('click', () => {
    const scaleVal = parseFloat(btn.getAttribute('data-scale'));
    if (!isNaN(scaleVal)) {
      updateScaleUI(scaleVal);
      socket.emit('multicam-save-settings', { camScale: scaleVal });
      showToast(`📏 Escala de cámaras ajustada: ${Math.round(scaleVal * 100)}%`);
    }
  });
});

// 1. Copiar Enlaces
if (btnCopyGuestLink) {
  btnCopyGuestLink.addEventListener('click', () => {
    const url = window.location.origin + '/guest';
    navigator.clipboard.writeText(url).then(() => {
      showToast('🔗 Enlace para invitados copiado al portapapeles');
      btnCopyGuestLink.textContent = '¡Copiado!';
      setTimeout(() => btnCopyGuestLink.textContent = 'Copiar', 2000);
    });
  });
}

if (btnCopyMulticamObs) {
  btnCopyMulticamObs.addEventListener('click', () => {
    const url = window.location.origin + '/multicam';
    navigator.clipboard.writeText(url).then(() => {
      showToast('🎥 Fuente OBS Multicam copiada');
      btnCopyMulticamObs.textContent = '¡Copiado!';
      setTimeout(() => btnCopyMulticamObs.textContent = 'Copiar', 2000);
    });
  });
}

// 2. Selección de Escenas Multicam
document.querySelectorAll('.btn-scene-select').forEach(btn => {
  btn.addEventListener('click', () => {
    const scene = btn.getAttribute('data-scene');
    if (scene) {
      socket.emit('multicam-change-scene', { scene });
      updateActiveSceneUI(scene);
      showToast(`🎬 Escena cambiada: ${SCENE_NAMES[scene] || scene}`);
    }
  });
});

function updateActiveSceneUI(activeScene) {
  document.querySelectorAll('.btn-scene-select').forEach(btn => {
    const s = btn.getAttribute('data-scene');
    if (s === activeScene) {
      btn.className = 'btn-scene-select p-3 rounded-xl border-2 text-left transition-all flex flex-col justify-between gap-2 border-cyber-green bg-cyber-green/10 text-white shadow-[0_0_12px_rgba(0,255,102,0.2)]';
    } else {
      btn.className = 'btn-scene-select p-3 rounded-xl border border-cyber-border bg-cyber-card hover:border-gray-500 text-left transition-all flex flex-col justify-between gap-2 text-gray-300';
    }
  });

  if (currentSceneLabel) {
    currentSceneLabel.textContent = `Escena: ${SCENE_NAMES[activeScene] || activeScene}`;
  }
}

// 3. Recargar Monitor Preview
if (btnReloadMulticamPreview && multicamPreviewIframe) {
  btnReloadMulticamPreview.addEventListener('click', () => {
    multicamPreviewIframe.src = '/multicam?t=' + Date.now();
    showToast('🔄 Monitor OBS Multicam recargado');
  });
}

// 4. Sincronización de Configuración desde el Servidor
socket.on('multicam-settings-updated', (settings) => {
  if (settings) {
    if (settings.activeScene) updateActiveSceneUI(settings.activeScene);
    if (typeof settings.camScale !== 'undefined') updateScaleUI(settings.camScale);
  }
});

// 5. Lista de Participantes en Vivo
socket.on('multicam-admin-peers-updated', ({ peers }) => {
  renderAdminPeersList(peers);
});

socket.on('multicam-peers-updated', ({ peers }) => {
  renderAdminPeersList(peers);
});

function renderAdminPeersList(peers) {
  if (!multicamAdminPeersList) return;

  const validPeers = Array.isArray(peers) ? peers.filter(p => p.role !== 'overlay') : [];
  const count = validPeers.length;

  // Actualizar badges
  if (multicamPeersBadge) multicamPeersBadge.textContent = `${count} ${count === 1 ? 'conectado' : 'conectados'}`;
  if (multicamOnlineCount) multicamOnlineCount.textContent = `${count} PARTICIPANTES`;
  if (labelMulticamActiveCount) labelMulticamActiveCount.textContent = `${count} en llamada`;
  if (navBadgeMulticamCount) {
    if (count > 0) {
      navBadgeMulticamCount.textContent = count;
      navBadgeMulticamCount.classList.remove('hidden');
    } else {
      navBadgeMulticamCount.classList.add('hidden');
    }
  }

  if (count === 0) {
    multicamAdminPeersList.innerHTML = `
      <div id="multicam-peers-empty" class="p-8 text-center bg-cyber-card/40 border border-dashed border-cyber-border rounded-xl space-y-3">
        <div class="w-12 h-12 rounded-full bg-cyber-green/10 border border-cyber-green/40 flex items-center justify-center text-cyber-green mx-auto">
          <i data-lucide="video-off" class="w-6 h-6"></i>
        </div>
        <div>
          <p class="text-sm font-chakra font-bold text-gray-300">Aún no hay participantes en la sala</p>
          <p class="text-xs text-gray-500 mt-0.5">Envía el enlace de invitados o abre una pestaña para probar.</p>
        </div>
        <a href="/guest" target="_blank" class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-cyber-green/20 border border-cyber-green/60 text-cyber-green text-xs font-chakra font-bold hover:bg-cyber-green hover:text-black transition-all">
          <i data-lucide="plus" class="w-3.5 h-3.5"></i> Entrar como Invitado de Prueba
        </a>
      </div>
    `;
    refreshIcons();
    return;
  }

  // Generador de gradiente para iniciales
  function getInitialsGradient(name) {
    const list = [
      'linear-gradient(135deg, #10b981, #047857)',
      'linear-gradient(135deg, #06b6d4, #0e7490)',
      'linear-gradient(135deg, #8b5cf6, #5b21b6)',
      'linear-gradient(135deg, #f59e0b, #b45309)',
      'linear-gradient(135deg, #ec4899, #be185d)'
    ];
    let hash = 0;
    for (let i = 0; i < (name || '').length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
    return list[Math.abs(hash) % list.length];
  }

  let html = '';
  validPeers.forEach(peer => {
    const initials = peer.initials || 'IN';
    const isHidden = !!peer.isHidden;
    const isStreamMuted = !!peer.isStreamMuted;
    const isHost = !!(peer.isHost || peer.role === 'host');
    const gradient = getInitialsGradient(peer.name);

    html += `
      <div class="bg-cyber-card border ${isHost ? 'border-cyan-400 shadow-[0_0_15px_rgba(6,182,212,0.15)]' : (isHidden ? 'border-cyber-border/40 opacity-75' : 'border-cyber-border')} rounded-xl p-3.5 space-y-3 shadow-md transition-all hover:border-cyan-400/50">
        <!-- Fila Superior: Avatar + Info Usuario + Badges -->
        <div class="flex items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-11 h-11 rounded-full border-2 ${isHost ? 'border-cyan-400 shadow-[0_0_10px_rgba(6,182,212,0.4)]' : (peer.hasAudio ? 'border-cyber-green' : 'border-cyber-border')} flex items-center justify-center font-chakra font-bold text-sm text-white shrink-0 overflow-hidden shadow-inner relative" style="background: ${peer.photo ? 'none' : gradient}">
              ${peer.photo ? `<img src="${peer.photo}" class="w-full h-full object-cover" alt="${peer.name}">` : `<span>${initials}</span>`}
              ${isStreamMuted ? '<span class="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-amber-500 border border-black flex items-center justify-center text-[8px]" title="Silenciado en Stream OBS">🔇</span>' : ''}
              ${isHost ? '<span class="absolute top-0 right-0 w-4 h-4 rounded-full bg-cyan-400 border border-black flex items-center justify-center text-[9px]" title="Anfitrión / Streamer">👑</span>' : ''}
            </div>

            <div class="min-w-0">
              <div class="flex items-center gap-2 flex-wrap">
                <h4 class="text-sm font-chakra font-bold text-white truncate max-w-[150px] sm:max-w-[200px]">${peer.name || 'Invitado'}</h4>
                ${isHost ? `<span class="px-1.5 py-0.5 rounded bg-cyan-400/20 text-cyan-300 border border-cyan-400/40 text-[9px] font-mono font-bold">👑 ANFITRIÓN (SIN ECO)</span>` : ''}
                ${isHidden ? `<span class="px-1.5 py-0.5 rounded bg-cyber-red/20 text-cyber-red text-[9px] font-mono font-bold">OCULTO EN OBS</span>` : ''}
                ${isStreamMuted ? `<span class="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/40 text-[9px] font-mono font-bold">MUTE EN STREAM</span>` : ''}
              </div>
              <div class="flex items-center gap-2 text-[11px] font-mono text-gray-400 mt-0.5 flex-wrap">
                <span class="flex items-center gap-1 ${peer.hasVideo ? 'text-cyber-green' : 'text-yellow-500'}">
                  <i data-lucide="${peer.hasVideo ? 'video' : 'video-off'}" class="w-3 h-3"></i> ${peer.hasVideo ? 'Cámara' : 'Sin Video'}
                </span>
                <span>&bull;</span>
                <span class="flex items-center gap-1 ${peer.hasAudio ? 'text-cyber-green' : 'text-cyber-red'}">
                  <i data-lucide="${peer.hasAudio ? 'mic' : 'mic-off'}" class="w-3 h-3"></i> ${peer.hasAudio ? 'Mic ON' : 'Muteado'}
                </span>
                ${peer.clientIp ? `<span>&bull;</span><span class="text-gray-500 font-mono" title="IP del participante">IP: ${peer.clientIp}</span>` : ''}
              </div>
            </div>
          </div>
        </div>

        <!-- Fila Inferior: Botones de Control de Audio, Video y Moderación -->
        <div class="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2 pt-2 border-t border-cyber-border/60">
          
          <!-- 0. Designar / Quitar Anfitrión (Host) -->
          <button type="button" onclick="toggleHostPeer('${peer.id}', ${!isHost})" class="px-2 py-1.5 rounded-lg border text-xs font-chakra font-bold flex items-center justify-center gap-1.5 transition-all ${isHost ? 'bg-cyan-500 text-black border-cyan-400 font-extrabold shadow-[0_0_10px_rgba(6,182,212,0.4)]' : 'bg-cyan-500/10 border-cyan-500/40 text-cyan-300 hover:bg-cyan-500/20'}" title="${isHost ? 'Quitar rol de anfitrión' : 'Asignar como Anfitrión (elimina su eco en OBS)'}">
            <span>👑</span>
            <span class="truncate">${isHost ? 'Es Host' : 'Hacer Host'}</span>
          </button>

          <!-- 1. Mute en Stream (OBS) pero en la llamada privada sí se escucha -->
          <button type="button" onclick="toggleStreamMute('${peer.id}', ${!isStreamMuted})" class="px-2 py-1.5 rounded-lg border text-xs font-chakra font-bold flex items-center justify-center gap-1.5 transition-all ${isStreamMuted ? 'bg-amber-500/20 border-amber-500 text-amber-300 hover:bg-amber-500/30' : 'bg-cyan-500/10 border-cyan-500/50 text-cyan-300 hover:bg-cyan-500/20'}" title="${isStreamMuted ? 'Hacer sonar en Stream OBS' : 'Silenciar en Stream OBS (pero seguir oyendo en la sala privada)'}">
            <i data-lucide="${isStreamMuted ? 'volume-x' : 'volume-2'}" class="w-3.5 h-3.5 shrink-0"></i>
            <span class="truncate">${isStreamMuted ? 'Mudo Stream' : 'Audio Stream'}</span>
          </button>

          <!-- 2. Silenciar Micrófono General (Mute en toda la llamada) -->
          <button type="button" onclick="forceMutePeer('${peer.id}', '${escapeHtml(peer.name)}')" class="px-2 py-1.5 rounded-lg border text-xs font-chakra font-bold flex items-center justify-center gap-1.5 transition-all ${peer.hasAudio ? 'bg-cyber-card border-cyber-border text-gray-300 hover:border-yellow-500 hover:text-yellow-400' : 'bg-cyber-red/20 border-cyber-red text-cyber-red'}" title="Silenciar micrófono de este participante en toda la llamada">
            <i data-lucide="mic-off" class="w-3.5 h-3.5 shrink-0"></i>
            <span class="truncate">${peer.hasAudio ? 'Mute Mic' : 'Mic OFF'}</span>
          </button>

          <!-- 3. Toggle Cámara en OBS (Ocultar/Mostrar) -->
          <button type="button" onclick="togglePeerVisibility('${peer.id}', ${!isHidden})" class="px-2 py-1.5 rounded-lg border text-xs font-chakra font-bold flex items-center justify-center gap-1.5 transition-all ${isHidden ? 'bg-cyber-card border-cyber-border text-gray-400 hover:text-white' : 'bg-cyber-green/10 border-cyber-green text-cyber-green hover:bg-cyber-green hover:text-black'}" title="${isHidden ? 'Mostrar cámara en OBS' : 'Ocultar cámara en OBS'}">
            <i data-lucide="${isHidden ? 'eye-off' : 'eye'}" class="w-3.5 h-3.5 shrink-0"></i>
            <span class="truncate">${isHidden ? 'Oculta' : 'Visible'}</span>
          </button>

          <!-- 4. Acciones de Moderación: Expulsar y Banear IP -->
          <div class="flex items-center gap-1 col-span-2 sm:col-span-2 xl:col-span-1">
            <button type="button" onclick="kickMulticamPeer('${peer.id}', '${escapeHtml(peer.name)}')" class="flex-1 px-2 py-1.5 rounded-lg bg-red-600/20 border border-red-500/40 text-red-300 hover:bg-red-600 hover:text-white text-xs font-chakra font-bold flex items-center justify-center gap-1 transition-all" title="Expulsar de la llamada">
              <i data-lucide="door-open" class="w-3.5 h-3.5"></i>
              <span>Kick</span>
            </button>

            <button type="button" onclick="banPeerIp('${peer.id}', '${escapeHtml(peer.name)}', '${peer.clientIp || ''}')" class="px-2.5 py-1.5 rounded-lg bg-red-950 border border-red-600 text-red-400 hover:bg-red-600 hover:text-white text-xs font-chakra font-bold flex items-center justify-center gap-1 transition-all" title="Expulsar y Banear por IP">
              <i data-lucide="shield-alert" class="w-3.5 h-3.5"></i>
              <span>Ban</span>
            </button>
          </div>

        </div>
      </div>
    `;
  });

  multicamAdminPeersList.innerHTML = html;
  refreshIcons();
}

// 0. Designar / Quitar Anfitrión (Host)
window.toggleHostPeer = function(peerId, isHost) {
  socket.emit('multicam-set-host', {
    roomId: 'main',
    peerId: peerId,
    isHost: isHost
  });
  showToast(isHost ? '👑 Asignado como Host (Audio desactivado en OBS para evitar eco)' : 'Rol de Host retirado');
};

// 1. Alternar Mute en Stream (pero en sala se sigue escuchando)
window.toggleStreamMute = function(peerId, isMuted) {
  socket.emit('multicam-toggle-stream-mute', {
    roomId: 'main',
    peerId: peerId,
    isStreamMuted: isMuted
  });
  showToast(isMuted ? '🔇 Invitado silenciado en Stream (sigue en la llamada)' : '🔊 Audio del invitado activo en Stream');
};

// 2. Forzar silenciado de micrófono en la llamada
window.forceMutePeer = function(peerId, name) {
  socket.emit('multicam-force-mute-peer', {
    roomId: 'main',
    peerId: peerId
  });
  showToast(`🔇 Micrófono silenciado para ${name}`);
};

// 3. Alternar visibilidad de cámara en OBS
window.togglePeerVisibility = function(peerId, isHidden) {
  socket.emit('multicam-toggle-peer-visibility', {
    roomId: 'main',
    peerId: peerId,
    isHidden: isHidden
  });
  showToast(isHidden ? '👁️ Cámara ocultada en OBS' : '👁️ Cámara visible en OBS');
};

// 4. Expulsar de la sala (Kick)
window.kickMulticamPeer = function(peerId, name) {
  if (confirm(`¿Expulsar a "${name}" de la sala de videollamada?`)) {
    socket.emit('multicam-kick-peer', {
      roomId: 'main',
      peerId: peerId
    });
    showToast(`🚫 Participante expulsado: ${name}`);
  }
};

// 5. Banear por IP
window.banPeerIp = function(peerId, name, ip) {
  const msg = ip 
    ? `¿EXPULSAR Y BANEAR a "${name}" por IP?\n\nIP: ${ip}\n\nEl participante no podrá volver a ingresar a ninguna sala.`
    : `¿EXPULSAR Y BANEAR a "${name}"?\n\nSu IP será bloqueada automáticamente.`;
  
  if (confirm(msg)) {
    socket.emit('multicam-ban-peer', {
      roomId: 'main',
      peerId: peerId
    });
    showToast(`⛔ Participante baneado por IP: ${name}`);
  }
};

// ============================================================
// GESTIÓN DE IPS BANEADAS (MODAL Y DESBANEO)
// ============================================================
let currentBannedIps = [];
const btnOpenBannedIps = document.getElementById('btn-open-banned-ips');
const btnCloseBannedIpsModal = document.getElementById('btn-close-banned-ips-modal');
const modalBannedIps = document.getElementById('modal-banned-ips');
const bannedIpsCountBadge = document.getElementById('banned-ips-count');
const bannedIpsTotalBadge = document.getElementById('banned-ips-total-badge');
const bannedIpsListContainer = document.getElementById('banned-ips-list-container');
const inputManualBanIp = document.getElementById('input-manual-ban-ip');
const btnManualBanIp = document.getElementById('btn-manual-ban-ip');

function renderBannedIpsList(ips) {
  currentBannedIps = Array.isArray(ips) ? ips : [];
  const count = currentBannedIps.length;
  
  if (bannedIpsCountBadge) bannedIpsCountBadge.textContent = count;
  if (bannedIpsTotalBadge) bannedIpsTotalBadge.textContent = `${count} registradas`;

  if (!bannedIpsListContainer) return;

  if (count === 0) {
    bannedIpsListContainer.innerHTML = `
      <div class="p-4 text-center bg-black/40 border border-cyber-border/60 rounded-xl text-gray-500 font-chakra">
        No hay ninguna dirección IP bloqueada actualmente
      </div>
    `;
    return;
  }

  let html = '';
  currentBannedIps.forEach(ip => {
    html += `
      <div class="flex items-center justify-between gap-3 p-2.5 bg-black/60 border border-red-500/30 rounded-lg">
        <div class="flex items-center gap-2">
          <span class="w-2 h-2 rounded-full bg-red-500"></span>
          <span class="font-mono text-xs text-white">${escapeHtml(ip)}</span>
        </div>
        <button type="button" onclick="unbanIp('${escapeHtml(ip)}')" class="px-2.5 py-1 rounded bg-cyber-card border border-cyber-border hover:border-cyber-green text-gray-300 hover:text-cyber-green font-chakra font-bold text-[11px] transition-all flex items-center gap-1">
          <i data-lucide="unlock" class="w-3 h-3"></i>
          <span>Desbloquear</span>
        </button>
      </div>
    `;
  });

  bannedIpsListContainer.innerHTML = html;
  refreshIcons();
}

window.unbanIp = function(ip) {
  if (confirm(`¿Desbloquear la IP "${ip}"? Podrá volver a ingresar a las llamadas.`)) {
    socket.emit('multicam-unban-ip', { ip });
    showToast(`✅ IP desbloqueada: ${ip}`);
  }
};

socket.on('multicam-banned-ips-updated', ({ bannedIps }) => {
  renderBannedIpsList(bannedIps);
});

if (btnOpenBannedIps) {
  btnOpenBannedIps.addEventListener('click', () => {
    socket.emit('multicam-get-banned-ips', ({ bannedIps }) => {
      renderBannedIpsList(bannedIps);
    });
    if (modalBannedIps) {
      modalBannedIps.classList.remove('hidden');
      modalBannedIps.classList.add('flex');
    }
    refreshIcons();
  });
}

if (btnCloseBannedIpsModal) {
  btnCloseBannedIpsModal.addEventListener('click', () => {
    if (modalBannedIps) {
      modalBannedIps.classList.add('hidden');
      modalBannedIps.classList.remove('flex');
    }
  });
}

if (modalBannedIps) {
  modalBannedIps.addEventListener('click', (e) => {
    if (e.target === modalBannedIps) {
      modalBannedIps.classList.add('hidden');
      modalBannedIps.classList.remove('flex');
    }
  });
}

if (btnManualBanIp && inputManualBanIp) {
  btnManualBanIp.addEventListener('click', () => {
    const ip = inputManualBanIp.value.trim();
    if (!ip) return;
    socket.emit('multicam-unban-ip', { ip: '__none__' });
    inputManualBanIp.value = '';
  });
}

function escapeHtml(str) {
  return (str || '').replace(/[&<>"']/g, function(m) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
  });
}

// ============================================================
// CONTROL DE MUTE MAESTRO GLOBAL EN OBS (ESQUINA / HEADER)
// ============================================================
let currentMasterMuted = false;
const btnMasterMute = document.getElementById('btn-master-mute');
const iconMasterMute = document.getElementById('icon-master-mute');
const textMasterMute = document.getElementById('text-master-mute');

const btnMasterMuteFloating = document.getElementById('btn-master-mute-floating');
const dotMasterMuteFloating = document.getElementById('dot-master-mute-floating');
const iconMasterMuteFloating = document.getElementById('icon-master-mute-floating');
const textMasterMuteFloating = document.getElementById('text-master-mute-floating');

function updateMasterMuteUI(isMuted) {
  currentMasterMuted = !!isMuted;

  if (currentMasterMuted && 'speechSynthesis' in window) {
    try { window.speechSynthesis.cancel(); } catch (e) {}
  }

  // Asegurar que los iframes de vista previa del panel nunca emitan audio
  [previewIframe, multicamPreviewIframe].forEach(iframe => {
    try {
      if (iframe && iframe.contentDocument) {
        iframe.contentDocument.querySelectorAll('audio, video').forEach(el => {
          el.muted = true;
          el.volume = 0;
          if (el.tagName === 'AUDIO') {
            el.pause();
            el.srcObject = null;
          }
        });
      }
    } catch (e) {}
  });

  // Botón superior en Header
  if (btnMasterMute) {
    if (currentMasterMuted) {
      btnMasterMute.className = 'flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 border border-red-400 text-white text-[11px] font-chakra font-extrabold uppercase tracking-wide transition-all shadow-[0_0_18px_rgba(239,68,68,0.65)] animate-pulse shrink-0 whitespace-nowrap cursor-pointer';
      if (textMasterMute) textMasterMute.textContent = 'OBS MUTEADO';
      if (iconMasterMute) iconMasterMute.setAttribute('data-lucide', 'volume-x');
    } else {
      btnMasterMute.className = 'flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-cyber-card border border-cyber-green/50 hover:border-cyber-green text-cyber-green text-[11px] font-chakra font-bold uppercase tracking-wide transition-all shadow-[0_0_12px_rgba(0,255,102,0.15)] shrink-0 whitespace-nowrap cursor-pointer';
      if (textMasterMute) textMasterMute.textContent = 'MUTEAR OBS';
      if (iconMasterMute) iconMasterMute.setAttribute('data-lucide', 'volume-2');
    }
  }

  // Botón en Configuración (Primero de la fila)
  if (btnMasterMuteFloating) {
    if (currentMasterMuted) {
      btnMasterMuteFloating.className = 'flex-1 sm:flex-initial flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-500 border border-red-300 text-white font-chakra font-extrabold text-xs uppercase tracking-wider shadow-[0_0_20px_rgba(239,68,68,0.65)] transition-all cursor-pointer';
      if (dotMasterMuteFloating) dotMasterMuteFloating.className = 'w-2 h-2 rounded-full bg-white animate-ping shrink-0';
      if (textMasterMuteFloating) textMasterMuteFloating.textContent = 'OBS MUTEADO (REACTIVAR)';
      if (iconMasterMuteFloating) iconMasterMuteFloating.setAttribute('data-lucide', 'volume-x');
    } else {
      btnMasterMuteFloating.className = 'flex-1 sm:flex-initial flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-cyber-card border border-cyber-green/60 hover:border-cyber-green text-cyber-green font-chakra font-extrabold text-xs uppercase tracking-wider shadow-[0_0_15px_rgba(0,255,102,0.2)] transition-all cursor-pointer';
      if (dotMasterMuteFloating) dotMasterMuteFloating.className = 'w-2 h-2 rounded-full bg-cyber-green animate-pulse shrink-0';
      if (textMasterMuteFloating) textMasterMuteFloating.textContent = 'MUTEAR TODO EN OBS';
      if (iconMasterMuteFloating) iconMasterMuteFloating.setAttribute('data-lucide', 'volume-2');
    }
  }

  refreshIcons();
}

function toggleMasterMute() {
  const nextMuted = !currentMasterMuted;
  updateMasterMuteUI(nextMuted);

  socket.emit('toggle-master-mute', { muted: nextMuted });
  fetch('/api/master-mute', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ muted: nextMuted })
  }).catch(() => {});

  if (nextMuted) {
    showToast('🔇 TODO EL AUDIO DE OBS SILENCIADO (TTS + Cámaras)', 'error');
  } else {
    showToast('🔊 AUDIO DE OBS REACTIVADO NORMALMENTE');
  }
}

if (btnMasterMute) {
  btnMasterMute.addEventListener('click', toggleMasterMute);
}
if (btnMasterMuteFloating) {
  btnMasterMuteFloating.addEventListener('click', toggleMasterMute);
}

socket.on('master-mute-changed', (data) => {
  if (data && typeof data.muted === 'boolean') {
    updateMasterMuteUI(data.muted);
  }
});

// ============================================================
// SALA DE ESPERA Y VERIFICACIÓN DE INGRESO A /GUEST (TTS + NOTIFICACIÓN EN ESCENAS)
// ============================================================
const multicamWaitingSection = document.getElementById('multicam-waiting-section');
const multicamWaitingBadge = document.getElementById('multicam-waiting-badge');
const multicamWaitingList = document.getElementById('multicam-waiting-list');
const btnApproveAllWaiting = document.getElementById('btn-approve-all-waiting');
const navBadgeWaiting = document.getElementById('nav-badge-waiting');

const floatingWaitingPanel = document.getElementById('floating-waiting-panel');
const floatingWaitingCount = document.getElementById('floating-waiting-count');
const floatingWaitingList = document.getElementById('floating-waiting-list');
const btnApproveAllFloating = document.getElementById('btn-approve-all-floating');
const btnGotoScenesWaiting = document.getElementById('btn-goto-scenes-waiting');

if (btnGotoScenesWaiting) {
  btnGotoScenesWaiting.addEventListener('click', () => {
    switchMainTab('multicam');
    setTimeout(() => {
      if (multicamWaitingSection) {
        multicamWaitingSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 120);
  });
}

// Coordinación de TTS de ingreso entre OBS Overlay y Panel de Host (evita eco doble y asegura voz si OBS no está abierto)
const joinRequestAckedPeers = new Set();

socket.on('join-request-tts-ack', (data) => {
  if (data && data.peerId) {
    joinRequestAckedPeers.add(data.peerId);
  }
});

socket.on('multicam-join-request-tts-start', (payload) => {
  if (!payload || !payload.peer) return;
  const peer = payload.peer;
  const roomId = payload.roomId || 'main';
  joinRequestAckedPeers.delete(peer.id);

  // El Panel de Host no emite voz TTS (solo lo hace /overlay en OBS).
  // Si OBS no está abierto para acusar recibo en 800ms, completamos silenciosamente para mostrar la notificación visual.
  setTimeout(() => {
    if (joinRequestAckedPeers.has(peer.id)) return;
    socket.emit('multicam-join-request-tts-complete', { roomId, peerId: peer.id });
  }, 800);
});

function renderWaitingPeersList(waitingPeers) {
  const list = Array.isArray(waitingPeers) ? waitingPeers : [];
  const count = list.length;

  if (multicamWaitingBadge) multicamWaitingBadge.textContent = count;
  if (floatingWaitingCount) floatingWaitingCount.textContent = count;
  if (navBadgeWaiting) {
    if (count > 0) {
      navBadgeWaiting.textContent = `🔔 ${count} ${count === 1 ? 'SOLICITUD' : 'SOLICITUDES'}`;
      navBadgeWaiting.classList.remove('hidden');
    } else {
      navBadgeWaiting.classList.add('hidden');
    }
  }

  if (count === 0) {
    if (multicamWaitingSection) multicamWaitingSection.classList.add('hidden');
    if (floatingWaitingPanel) floatingWaitingPanel.classList.add('hidden');
    if (multicamWaitingList) multicamWaitingList.innerHTML = '';
    if (floatingWaitingList) floatingWaitingList.innerHTML = '';
    return;
  }

  // Asegurar que la sección de Escenas -> Multicam esté desplegada para ver la notificación en Escenas
  if (typeof toggleMulticamModule === 'function') {
    toggleMulticamModule(true);
  }
  if (multicamWaitingSection) multicamWaitingSection.classList.remove('hidden');
  if (floatingWaitingPanel) floatingWaitingPanel.classList.remove('hidden');

  let html = '';
  list.forEach(peer => {
    const initials = peer.initials || 'BV';
    const wantsHost = !!(peer.isHost || peer.role === 'host');
    const safeName = escapeHtml(peer.name || 'Invitado');
    const safeIp = escapeHtml(peer.clientIp || '');

    html += `
      <div class="bg-cyber-card/95 border border-amber-400/50 rounded-xl p-3 space-y-2.5 shadow-md">
        <div class="flex items-center justify-between gap-2.5">
          <div class="flex items-center gap-2.5 min-w-0">
            <div class="w-10 h-10 rounded-full border-2 border-amber-400 flex items-center justify-center font-chakra font-bold text-xs text-white shrink-0 overflow-hidden bg-emerald-700">
              ${peer.photo ? `<img src="${peer.photo}" class="w-full h-full object-cover" alt="${safeName}">` : `<span>${escapeHtml(initials)}</span>`}
            </div>
            <div class="min-w-0">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="text-xs sm:text-sm font-chakra font-bold text-white truncate max-w-[160px]">${safeName}</span>
                ${wantsHost ? '<span class="px-1.5 py-0.5 rounded bg-cyan-400/20 text-cyan-300 border border-cyan-400/40 text-[9px] font-mono font-bold">👑 PIDE HOST</span>' : ''}
              </div>
              <div class="flex items-center gap-2 text-[10px] font-mono text-gray-400 mt-0.5">
                <span class="${peer.hasVideo ? 'text-cyber-green' : 'text-yellow-500'}">${peer.hasVideo ? '📹 Cam ON' : '📹 Sin Cam'}</span>
                <span>&bull;</span>
                <span class="${peer.hasAudio ? 'text-cyber-green' : 'text-red-400'}">${peer.hasAudio ? '🎙️ Mic ON' : '🎙️ Mic OFF'}</span>
                ${safeIp ? `<span>&bull;</span><span class="text-gray-500">IP: ${safeIp}</span>` : ''}
              </div>
            </div>
          </div>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1.5 border-t border-cyber-border/60">
          <button type="button" onclick="approveWaitingPeer('${peer.id}', false, '${safeName}')" class="px-2.5 py-1.5 rounded-lg bg-cyber-green text-black font-chakra font-extrabold text-[11px] uppercase hover:bg-emerald-400 transition-all flex items-center justify-center gap-1 shadow-[0_0_10px_rgba(0,255,102,0.3)]">
            <i data-lucide="check" class="w-3.5 h-3.5"></i>
            <span>Aceptar</span>
          </button>

          <button type="button" onclick="approveWaitingPeer('${peer.id}', true, '${safeName}')" class="px-2 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400 text-cyan-300 hover:bg-cyan-400 hover:text-black font-chakra font-bold text-[11px] uppercase transition-all flex items-center justify-center gap-1" title="Aceptar asignándole directamente rol de Host (Sin eco en OBS)">
            <span>👑</span>
            <span>Como Host</span>
          </button>

          <button type="button" onclick="rejectWaitingPeer('${peer.id}', false, '${safeName}')" class="px-2 py-1.5 rounded-lg bg-red-600/20 border border-red-500/50 text-red-300 hover:bg-red-600 hover:text-white font-chakra font-bold text-[11px] uppercase transition-all flex items-center justify-center gap-1">
            <i data-lucide="x" class="w-3.5 h-3.5"></i>
            <span>Rechazar</span>
          </button>

          <button type="button" onclick="rejectWaitingPeer('${peer.id}', true, '${safeName}')" class="px-2 py-1.5 rounded-lg bg-red-950 border border-red-600 text-red-400 hover:bg-red-600 hover:text-white font-chakra font-bold text-[11px] uppercase transition-all flex items-center justify-center gap-1" title="Rechazar y bloquear IP">
            <i data-lucide="shield-alert" class="w-3.5 h-3.5"></i>
            <span>Ban IP</span>
          </button>
        </div>
      </div>
    `;
  });

  if (multicamWaitingList) multicamWaitingList.innerHTML = html;
  if (floatingWaitingList) floatingWaitingList.innerHTML = html;
  refreshIcons();
}

window.approveWaitingPeer = function(peerId, asHost, name) {
  socket.emit('multicam-approve-join', {
    roomId: 'main',
    peerId,
    asHost: !!asHost
  });
  showToast(asHost ? `👑 Ingreso aprobado como Host: ${name}` : `✅ Ingreso aprobado a la sala: ${name}`);
};

window.rejectWaitingPeer = function(peerId, banIp, name) {
  if (banIp && !confirm(`¿Rechazar y BANEAR por IP a "${name}"?`)) {
    return;
  }
  socket.emit('multicam-reject-join', {
    roomId: 'main',
    peerId,
    banIp: !!banIp
  });
  showToast(banIp ? `⛔ Solicitud rechazada e IP bloqueada: ${name}` : `❌ Solicitud de ingreso rechazada: ${name}`, 'error');
};

function approveAllWaitingPeers() {
  socket.emit('multicam-approve-all-waiting', { roomId: 'main' });
  showToast('✅ Todos los participantes en espera fueron aceptados');
}

if (btnApproveAllWaiting) {
  btnApproveAllWaiting.addEventListener('click', approveAllWaitingPeers);
}
if (btnApproveAllFloating) {
  btnApproveAllFloating.addEventListener('click', approveAllWaitingPeers);
}

socket.on('multicam-waiting-updated', ({ waiting }) => {
  renderWaitingPeersList(waiting);
});

socket.on('multicam-join-request-alert', (peer) => {
  if (peer && peer.name) {
    if (typeof toggleMulticamModule === 'function') {
      toggleMulticamModule(true);
    }
    showToast(`🔔 "${peer.name}" solicita ingresar a la sala (Verificación en Escenas)`);
  }
});

// ============================================================
// CONTADOR Y TARJETA DE PRÓXIMO EVENTO EN PANTALLAS DE ESPERA
// ============================================================
const mainEventCdStatusBadge = document.getElementById('main-event-cd-status-badge');
const mainEventCdLiveTimer = document.getElementById('main-event-cd-live-timer');
const btnMainToggleEventCd = document.getElementById('btn-main-toggle-event-cd');
const btnGotoAnnouncementsTab = document.getElementById('btn-goto-announcements-tab');
if (btnGotoAnnouncementsTab) {
  btnGotoAnnouncementsTab.addEventListener('click', () => switchMainTab('announcements'));
}
const iconMainEventCdToggle = document.getElementById('icon-main-event-cd-toggle');
const textMainEventCdToggle = document.getElementById('text-main-event-cd-toggle');
const btnToggleMainEventForm = document.getElementById('btn-toggle-main-event-form');
const textToggleMainEventForm = document.getElementById('text-toggle-main-event-form');
const iconToggleMainEventForm = document.getElementById('icon-toggle-main-event-form');
const mainEventCdFormPanel = document.getElementById('main-event-cd-form-panel');

const inputMainEventId = document.getElementById('input-main-event-id');
const inputMainEventTitle = document.getElementById('input-main-event-title');
const inputMainEventDate = document.getElementById('input-main-event-date');
const inputMainEventTime = document.getElementById('input-main-event-time');
const inputMainEventDesc = document.getElementById('input-main-event-desc');
const inputMainEventImage = document.getElementById('input-main-event-image');
const inputMainEventPublished = document.getElementById('input-main-event-published');
const fileMainEventImage = document.getElementById('file-main-event-image');
const imgMainEventPreview = document.getElementById('img-main-event-preview');
const btnMainClearEventImage = document.getElementById('btn-main-clear-event-image');
const btnMainResetEvent = document.getElementById('btn-main-reset-event');
const btnMainSaveEvent = document.getElementById('btn-main-save-event');
const textBtnMainSaveEvent = document.getElementById('text-btn-main-save-event');
const btnMainSaveActivateEvent = document.getElementById('btn-main-save-activate-event');
const textBtnMainSaveActivateEvent = document.getElementById('text-btn-main-save-activate-event');

const eventEditorHeading = document.getElementById('event-editor-heading');
const eventEditorModeBadge = document.getElementById('event-editor-mode-badge');
const eventsScheduleTotalBadge = document.getElementById('events-schedule-total-badge');
const eventsScheduleOnscreenBadge = document.getElementById('events-schedule-onscreen-badge');
const eventsScheduleQueuedBadge = document.getElementById('events-schedule-queued-badge');
const eventsScheduleList = document.getElementById('events-schedule-list');

// Elementos en la Pestaña de Configuración
const cfgEventCdStatusBadge = document.getElementById('cfg-event-cd-status-badge');
const cfgEventCdLiveTimer = document.getElementById('cfg-event-cd-live-timer');
const btnCfgToggleEventCd = document.getElementById('btn-cfg-toggle-event-cd');
const iconCfgEventCdToggle = document.getElementById('icon-cfg-event-cd-toggle');
const textCfgEventCdToggle = document.getElementById('text-cfg-event-cd-toggle');

const inputCfgEventTitle = document.getElementById('input-cfg-event-title');
const inputCfgEventDate = document.getElementById('input-cfg-event-date');
const inputCfgEventTime = document.getElementById('input-cfg-event-time');
const inputCfgEventDesc = document.getElementById('input-cfg-event-desc');
const inputCfgEventImage = document.getElementById('input-cfg-event-image');
const fileCfgEventImage = document.getElementById('file-cfg-event-image');
const imgCfgEventPreview = document.getElementById('img-cfg-event-preview');
const btnCfgClearEventImage = document.getElementById('btn-cfg-clear-event-image');
const btnCfgResetEvent = document.getElementById('btn-cfg-reset-event');
const btnCfgSaveEvent = document.getElementById('btn-cfg-save-event');
const btnCfgSaveActivateEvent = document.getElementById('btn-cfg-save-activate-event');

let isMainEventFormExpanded = true;
let hasInitializedEventEditor = false;
let isCreatingNewEventDraft = false;

function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function computeTargetTimestampFromDateTime(dateStr, timeStr) {
  if (!timeStr || typeof timeStr !== 'string' || !timeStr.includes(':')) return null;
  const [hStr, mStr] = timeStr.split(':');
  const h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  if (isNaN(h) || isNaN(m)) return null;

  if (dateStr && typeof dateStr === 'string' && dateStr.includes('-')) {
    const [yStr, moStr, dStr] = dateStr.split('-');
    const y = parseInt(yStr, 10);
    const mo = parseInt(moStr, 10);
    const d = parseInt(dStr, 10);
    if (!isNaN(y) && !isNaN(mo) && !isNaN(d)) {
      return new Date(y, mo - 1, d, h, m, 0, 0).getTime();
    }
  }

  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0, 0);
  if (target.getTime() < now.getTime() - 6 * 60 * 60 * 1000) {
    target.setDate(target.getDate() + 1);
  }
  return target.getTime();
}

function getSortedEventsSchedule(evState) {
  const raw = (evState && Array.isArray(evState.events)) ? evState.events : [];
  const list = raw.map((item, idx) => {
    const tDate = item.targetDate || getTodayDateString();
    const tTime = item.targetTime || '22:00';
    const ts = (typeof item.targetTimestamp === 'number' && !isNaN(item.targetTimestamp))
      ? item.targetTimestamp
      : computeTargetTimestampFromDateTime(tDate, tTime);
    return {
      ...item,
      id: item.id || `event-item-${idx}`,
      title: item.title || 'EVENTO ESPECIAL',
      description: item.description || '',
      image: item.image || '',
      targetDate: tDate,
      targetTime: tTime,
      targetTimestamp: ts,
      published: item.published !== false
    };
  });

  list.sort((a, b) => {
    const tsA = typeof a.targetTimestamp === 'number' ? a.targetTimestamp : Number.MAX_SAFE_INTEGER;
    const tsB = typeof b.targetTimestamp === 'number' ? b.targetTimestamp : Number.MAX_SAFE_INTEGER;
    if (tsA !== tsB) return tsA - tsB;
    return (a.createdAt || 0) - (b.createdAt || 0);
  });

  return list;
}

function updateEventEditorModeBadges(editingEvent) {
  if (editingEvent && editingEvent.id) {
    if (eventEditorHeading) {
      eventEditorHeading.textContent = `EDITANDO EVENTO: ${editingEvent.title || 'SIN TÍTULO'}`;
    }
    if (eventEditorModeBadge) {
      eventEditorModeBadge.className = 'px-2 py-0.5 rounded bg-amber-400/20 text-amber-300 border border-amber-400/50 text-[10px] font-mono font-bold uppercase';
      eventEditorModeBadge.textContent = 'MODO: EDITANDO EVENTO';
    }
    if (textBtnMainSaveEvent) {
      textBtnMainSaveEvent.textContent = 'Guardar Cambios del Evento';
    }
    if (textBtnMainSaveActivateEvent) {
      textBtnMainSaveActivateEvent.textContent = 'GUARDAR, PUBLICAR Y ACTIVAR EN ESPERA';
    }
  } else {
    if (eventEditorHeading) {
      eventEditorHeading.textContent = 'CREAR NUEVO EVENTO PARA EL CRONOGRAMA';
    }
    if (eventEditorModeBadge) {
      eventEditorModeBadge.className = 'px-2 py-0.5 rounded bg-cyber-green/20 text-cyber-green border border-cyber-green/40 text-[10px] font-mono font-bold uppercase';
      eventEditorModeBadge.textContent = 'MODO: NUEVO EVENTO';
    }
    if (textBtnMainSaveEvent) {
      textBtnMainSaveEvent.textContent = 'Agregar al Cronograma';
    }
    if (textBtnMainSaveActivateEvent) {
      textBtnMainSaveActivateEvent.textContent = 'CREAR, PUBLICAR Y ACTIVAR EN ESPERA';
    }
  }
}

function loadEventIntoEditor(item) {
  if (!item) return;
  isCreatingNewEventDraft = false;
  if (inputMainEventId) inputMainEventId.value = item.id || '';
  if (inputMainEventTitle) inputMainEventTitle.value = item.title || '';
  if (inputCfgEventTitle) inputCfgEventTitle.value = item.title || '';
  if (inputMainEventDesc) inputMainEventDesc.value = item.description || '';
  if (inputCfgEventDesc) inputCfgEventDesc.value = item.description || '';
  if (inputMainEventDate) inputMainEventDate.value = item.targetDate || getTodayDateString();
  if (inputCfgEventDate) inputCfgEventDate.value = item.targetDate || getTodayDateString();
  if (inputMainEventTime) inputMainEventTime.value = item.targetTime || '22:00';
  if (inputCfgEventTime) inputCfgEventTime.value = item.targetTime || '22:00';
  if (inputMainEventImage) inputMainEventImage.value = item.image || '';
  if (inputCfgEventImage) inputCfgEventImage.value = item.image || '';
  if (inputMainEventPublished) inputMainEventPublished.checked = item.published !== false;

  const previewSrc = item.image || '/assets/logo-birraverde.png';
  if (imgMainEventPreview) imgMainEventPreview.src = previewSrc;
  if (imgCfgEventPreview) imgCfgEventPreview.src = previewSrc;

  updateEventEditorModeBadges(item);
  renderEventsScheduleList();
}

function formatAdminScheduleCountdown(targetTs) {
  if (typeof targetTs !== 'number' || isNaN(targetTs)) return '⏳ --:--:--';
  const remainingMs = targetTs - Date.now();
  if (remainingMs <= 0) {
    return '⚡ ¡TIEMPO COMPLETADO! (ESTAMOS POR EMPEZAR)';
  }
  const totalSec = Math.ceil(remainingMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hrs = String(Math.floor((totalSec % 86400) / 3600)).padStart(2, '0');
  const mins = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const secs = String(totalSec % 60).padStart(2, '0');
  const daysPrefix = days > 0 ? `${days}d ` : '';
  return `⏳ Faltan ${daysPrefix}${hrs}:${mins}:${secs}`;
}

function renderEventsScheduleList() {
  if (!eventsScheduleList) return;
  const evState = currentLiveState.eventCountdown || {};
  const sorted = getSortedEventsSchedule(evState);
  const publishedEvents = sorted.filter(e => e.published !== false);
  const onScreenCount = Math.min(2, publishedEvents.length);
  const queuedCount = Math.max(0, publishedEvents.length - 2);

  if (eventsScheduleTotalBadge) {
    eventsScheduleTotalBadge.textContent = `${sorted.length} ${sorted.length === 1 ? 'Evento' : 'Eventos'}`;
  }
  if (eventsScheduleOnscreenBadge) {
    eventsScheduleOnscreenBadge.textContent = `🟢 ${onScreenCount}/2 en Pantalla`;
  }
  if (eventsScheduleQueuedBadge) {
    eventsScheduleQueuedBadge.textContent = `⏳ ${queuedCount} en Cola`;
  }

  if (sorted.length === 0) {
    eventsScheduleList.innerHTML = `
      <div class="p-5 text-center bg-cyber-dark/60 border border-dashed border-cyber-border rounded-xl text-gray-400 text-xs font-chakra">
        No hay eventos registrados en el cronograma. Completa el formulario de arriba y pulsa <strong class="text-cyber-green">"Agregar al Cronograma"</strong>.
      </div>
    `;
    return;
  }

  const currentEditingId = inputMainEventId ? inputMainEventId.value : '';
  let publishedRank = 0;

  eventsScheduleList.innerHTML = '';
  sorted.forEach((item, idx) => {
    const isPublished = item.published !== false;
    let statusBadgeHtml = '';
    let cardBorderClass = 'border-cyber-border hover:border-cyber-green/50 bg-cyber-dark/75';

    if (isPublished) {
      publishedRank++;
      if (publishedRank <= 2) {
        statusBadgeHtml = `
          <span class="px-2 py-0.5 rounded bg-cyber-green text-black text-[10px] font-mono font-extrabold uppercase shadow-[0_0_10px_rgba(0,255,102,0.5)]">
            🟢 EN PANTALLA #${publishedRank} (PUBLICADO)
          </span>
        `;
        cardBorderClass = 'border-cyber-green/70 bg-cyber-green/5 shadow-[0_0_15px_rgba(0,255,102,0.08)]';
      } else {
        const queuePos = publishedRank - 2;
        statusBadgeHtml = `
          <span class="px-2 py-0.5 rounded bg-amber-400/20 text-amber-300 border border-amber-400/60 text-[10px] font-mono font-extrabold uppercase">
            ⏳ EN COLA #${queuePos} (PUBLICADO • ORDEN #${publishedRank})
          </span>
        `;
        cardBorderClass = 'border-amber-400/50 bg-amber-500/5';
      }
    } else {
      statusBadgeHtml = `
        <span class="px-2 py-0.5 rounded bg-gray-800 text-gray-400 border border-gray-700 text-[10px] font-mono font-bold uppercase">
          ⏸️ OCULTO / BORRADOR
        </span>
      `;
    }

    if (currentEditingId && currentEditingId === item.id) {
      cardBorderClass += ' ring-2 ring-cyber-green';
    }

    const imgSrc = item.image || '/assets/logo-birraverde.png';
    const countdownLabel = formatAdminScheduleCountdown(item.targetTimestamp);

    const row = document.createElement('div');
    row.className = `p-3.5 rounded-xl border transition-all flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 ${cardBorderClass}`;
    row.innerHTML = `
      <div class="flex items-center gap-3.5 min-w-0 flex-1">
        <div class="w-14 h-14 rounded-xl bg-black/70 border border-cyber-border flex items-center justify-center overflow-hidden shrink-0">
          <img src="${escapeHtml(imgSrc)}" alt="" class="w-full h-full object-contain p-1">
        </div>
        <div class="min-w-0 flex-1 space-y-1">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="px-2 py-0.5 rounded bg-black/70 border border-cyber-border text-cyber-green text-[10px] font-mono font-bold">
              CRONOGRAMA #${idx + 1}
            </span>
            ${statusBadgeHtml}
            <span class="px-2 py-0.5 rounded bg-cyber-card border border-cyber-border text-gray-200 text-[10px] font-mono font-bold">
              📅 ${escapeHtml(item.targetDate || 'HOY')} • 🕒 ${escapeHtml(item.targetTime || '22:00')} HS
            </span>
            <span class="schedule-item-live-cd px-2 py-0.5 rounded bg-black/60 border border-cyber-green/30 text-cyber-green text-[10px] font-mono font-bold" data-target-ts="${item.targetTimestamp || ''}">
              ${countdownLabel}
            </span>
          </div>
          <h4 class="text-sm sm:text-base font-rajdhani font-extrabold text-white uppercase tracking-wide truncate">
            ${escapeHtml(item.title || 'EVENTO ESPECIAL')}
          </h4>
          ${item.description ? `<p class="text-xs text-gray-400 truncate">${escapeHtml(item.description)}</p>` : ''}
        </div>
      </div>

      <div class="flex items-center gap-2 w-full lg:w-auto justify-end flex-wrap sm:flex-nowrap shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-cyber-border/50">
        <button type="button" class="btn-sched-toggle-pub px-3 py-1.5 rounded-lg font-chakra font-extrabold text-[11px] uppercase transition-all flex items-center gap-1.5 cursor-pointer ${
          isPublished
            ? 'bg-amber-500/15 border border-amber-400/50 text-amber-300 hover:bg-amber-400 hover:text-black'
            : 'bg-cyber-green text-black hover:bg-emerald-400 shadow-[0_0_10px_rgba(0,255,102,0.3)]'
        }">
          <i data-lucide="${isPublished ? 'eye-off' : 'eye'}" class="w-3.5 h-3.5"></i>
          <span>${isPublished ? 'Quitar de Pantalla/Cola' : 'Publicar en Pantalla'}</span>
        </button>

        <button type="button" class="btn-sched-edit px-3 py-1.5 rounded-lg bg-cyber-card border border-cyber-border hover:border-cyber-green text-gray-200 hover:text-cyber-green font-chakra font-bold text-[11px] uppercase transition-all flex items-center gap-1.5 cursor-pointer">
          <i data-lucide="edit-3" class="w-3.5 h-3.5"></i>
          <span>Editar</span>
        </button>

        <button type="button" class="btn-sched-delete px-2.5 py-1.5 rounded-lg bg-red-600/15 border border-red-500/40 hover:bg-red-600 text-red-300 hover:text-white font-chakra font-bold text-[11px] uppercase transition-all flex items-center gap-1 cursor-pointer" title="Eliminar evento del cronograma">
          <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
        </button>
      </div>
    `;

    const btnTogglePub = row.querySelector('.btn-sched-toggle-pub');
    btnTogglePub.addEventListener('click', () => {
      const nextPublished = !isPublished;
      const payload = {
        togglePublishEventId: item.id,
        published: nextPublished
      };
      socket.emit('update-event-countdown', payload);
      fetch('/api/event-countdown', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }).catch(() => {});
      showToast(nextPublished
        ? `🟢 Evento publicado en el cronograma: "${item.title}"`
        : `⏸️ Evento pasado a oculto/borrador: "${item.title}"`);
    });

    const btnEdit = row.querySelector('.btn-sched-edit');
    btnEdit.addEventListener('click', () => {
      loadEventIntoEditor(item);
      if (mainEventCdFormPanel) {
        mainEventCdFormPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      showToast(`📝 Editando evento: "${item.title}"`);
    });

    const btnDel = row.querySelector('.btn-sched-delete');
    btnDel.addEventListener('click', () => {
      if (!confirm(`¿Eliminar el evento "${item.title}" del cronograma?`)) return;
      const payload = { deleteEventId: item.id };
      socket.emit('update-event-countdown', payload);
      fetch('/api/event-countdown', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }).catch(() => {});
      if (inputMainEventId && inputMainEventId.value === item.id) {
        resetForNewEvent(false);
      }
      showToast(`🗑️ Evento eliminado: "${item.title}"`);
    });

    eventsScheduleList.appendChild(row);
  });

  refreshIcons();
}

function syncEventCountdownUI(ev) {
  if (!ev) return;
  currentLiveState.eventCountdown = {
    ...(currentLiveState.eventCountdown || {}),
    ...ev
  };

  const isEnabled = !!ev.enabled;
  const sorted = getSortedEventsSchedule(currentLiveState.eventCountdown);
  const publishedEvents = sorted.filter(e => e.published !== false);

  if (navBadgeEventCd) {
    if (isEnabled) navBadgeEventCd.classList.remove('hidden');
    else navBadgeEventCd.classList.add('hidden');
  }

  // Badges y Botones de Activación (Menú Anuncios)
  if (mainEventCdStatusBadge) {
    if (isEnabled) {
      mainEventCdStatusBadge.className = 'px-2 py-0.5 rounded bg-cyber-green/20 text-cyber-green text-[10px] font-mono font-bold border border-cyber-green/50 uppercase shadow-[0_0_10px_rgba(0,255,102,0.3)]';
      const visCount = Math.min(2, publishedEvents.length);
      const qCount = Math.max(0, publishedEvents.length - 2);
      mainEventCdStatusBadge.textContent = qCount > 0
        ? `ACTIVO (${visCount} EN PANTALLA • ${qCount} EN COLA)`
        : `ACTIVO EN PANTALLAS DE ESPERA (${visCount} PUBLICADOS)`;
    } else {
      mainEventCdStatusBadge.className = 'px-2 py-0.5 rounded bg-gray-800 text-gray-400 text-[10px] font-mono font-bold border border-gray-700 uppercase';
      mainEventCdStatusBadge.textContent = 'DESACTIVADO';
    }
  }

  if (btnMainToggleEventCd) {
    if (isEnabled) {
      btnMainToggleEventCd.className = 'flex-1 sm:flex-initial px-3.5 py-2 rounded-lg bg-cyber-green text-black font-chakra font-extrabold text-xs uppercase hover:bg-emerald-400 transition-all flex items-center justify-center gap-1.5 shadow-[0_0_12px_rgba(0,255,102,0.35)] cursor-pointer';
      if (textMainEventCdToggle) textMainEventCdToggle.textContent = 'CONTADOR ACTIVO (CLIC PARA DESACTIVAR)';
    } else {
      btnMainToggleEventCd.className = 'flex-1 sm:flex-initial px-3.5 py-2 rounded-lg bg-cyber-card border border-cyber-border hover:border-cyber-green text-gray-300 font-chakra font-bold text-xs uppercase transition-all flex items-center justify-center gap-1.5 cursor-pointer';
      if (textMainEventCdToggle) textMainEventCdToggle.textContent = 'ACTIVAR CONTADOR';
    }
  }

  // Badges y Botones de Activación (Pestaña Configuración)
  if (cfgEventCdStatusBadge) {
    if (isEnabled) {
      cfgEventCdStatusBadge.className = 'px-2 py-0.5 rounded bg-cyber-green/20 text-cyber-green text-[10px] font-mono font-bold border border-cyber-green/50 uppercase shadow-[0_0_10px_rgba(0,255,102,0.3)]';
      cfgEventCdStatusBadge.textContent = 'CONTADOR ACTIVO EN PANTALLAS DE CARGA';
    } else {
      cfgEventCdStatusBadge.className = 'px-2 py-0.5 rounded bg-gray-800 text-gray-400 text-[10px] font-mono font-bold border border-gray-700 uppercase';
      cfgEventCdStatusBadge.textContent = 'CONTADOR DESACTIVADO';
    }
  }

  if (btnCfgToggleEventCd) {
    if (isEnabled) {
      btnCfgToggleEventCd.className = 'px-4 py-2.5 rounded-xl bg-cyber-green text-black font-chakra font-extrabold text-xs uppercase hover:bg-emerald-400 transition-all flex items-center gap-2 shadow-[0_0_15px_rgba(0,255,102,0.35)] cursor-pointer';
      if (textCfgEventCdToggle) textCfgEventCdToggle.textContent = 'CONTADOR ACTIVO (DESACTIVAR)';
    } else {
      btnCfgToggleEventCd.className = 'px-4 py-2.5 rounded-xl bg-cyber-card border border-cyber-border hover:border-cyber-green text-gray-200 font-chakra font-extrabold text-xs uppercase transition-all flex items-center gap-2 cursor-pointer';
      if (textCfgEventCdToggle) textCfgEventCdToggle.textContent = 'ACTIVAR CONTADOR EN ESPERA';
    }
  }

  // Cargar el primer evento en el editor solo al iniciar o si el evento en edición sigue existiendo
  const currentId = inputMainEventId ? inputMainEventId.value : '';
  const editingMatch = currentId ? sorted.find(item => item.id === currentId) : null;

  if (!hasInitializedEventEditor && sorted.length > 0) {
    hasInitializedEventEditor = true;
    loadEventIntoEditor(sorted[0]);
  } else if (editingMatch && !isCreatingNewEventDraft) {
    const activeEl = document.activeElement;
    if (inputMainEventTitle && activeEl !== inputMainEventTitle) inputMainEventTitle.value = editingMatch.title || '';
    if (inputMainEventDesc && activeEl !== inputMainEventDesc) inputMainEventDesc.value = editingMatch.description || '';
    if (inputMainEventDate && activeEl !== inputMainEventDate) inputMainEventDate.value = editingMatch.targetDate || getTodayDateString();
    if (inputMainEventTime && activeEl !== inputMainEventTime) inputMainEventTime.value = editingMatch.targetTime || '22:00';
    if (inputMainEventImage && activeEl !== inputMainEventImage) inputMainEventImage.value = editingMatch.image || '';
    if (inputMainEventPublished) inputMainEventPublished.checked = editingMatch.published !== false;
    const previewSrc = editingMatch.image || '/assets/logo-birraverde.png';
    if (imgMainEventPreview) imgMainEventPreview.src = previewSrc;
    updateEventEditorModeBadges(editingMatch);
  }

  renderEventsScheduleList();
  tickAdminEventCountdown();
}

function tickAdminEventCountdown() {
  const ev = currentLiveState.eventCountdown;
  if (!ev) return;

  const sorted = getSortedEventsSchedule(ev);
  const published = sorted.filter(e => e.published !== false);
  const nextPrimary = published[0] || sorted[0] || ev;

  let targetTs = (typeof nextPrimary.targetTimestamp === 'number' && !isNaN(nextPrimary.targetTimestamp))
    ? nextPrimary.targetTimestamp
    : computeTargetTimestampFromDateTime(nextPrimary.targetDate, nextPrimary.targetTime);

  const remainingMs = targetTs !== null ? (targetTs - Date.now()) : 0;
  let timerText = '';

  if (remainingMs > 0) {
    const totalSec = Math.ceil(remainingMs / 1000);
    const days = Math.floor(totalSec / 86400);
    const hrs = String(Math.floor((totalSec % 86400) / 3600)).padStart(2, '0');
    const mins = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
    const secs = String(totalSec % 60).padStart(2, '0');
    const daysPrefix = days > 0 ? `${days}d ` : '00d ';
    const dateLabel = nextPrimary.targetDate ? `${nextPrimary.targetDate} • ` : '';
    timerText = `⏳ PRÓXIMO (${nextPrimary.title || 'EVENTO'}): FALTAN ${daysPrefix}${hrs}:${mins}:${secs} (${dateLabel}${nextPrimary.targetTime || '--:--'} HS)`;
  } else {
    timerText = `⚡ ¡TIEMPO COMPLETADO! (${nextPrimary.title || 'EVENTO'}) → MOSTRANDO "ESTAMOS POR EMPEZAR"`;
  }

  if (mainEventCdLiveTimer) mainEventCdLiveTimer.textContent = timerText;
  if (cfgEventCdLiveTimer) cfgEventCdLiveTimer.textContent = timerText;

  // Actualizar contadores en vivo de cada tarjeta del cronograma
  if (eventsScheduleList) {
    eventsScheduleList.querySelectorAll('.schedule-item-live-cd').forEach((badge) => {
      const ts = Number(badge.getAttribute('data-target-ts'));
      if (!isNaN(ts) && ts > 0) {
        badge.textContent = formatAdminScheduleCountdown(ts);
      }
    });
  }
}

setInterval(tickAdminEventCountdown, 1000);

// Mantener ambos formularios sincronizados entre sí al escribir
function bindDualInputSync(inputA, inputB, onUpdate) {
  if (inputA && inputB) {
    inputA.addEventListener('input', () => {
      inputB.value = inputA.value;
      if (typeof onUpdate === 'function') onUpdate(inputA.value);
    });
    inputB.addEventListener('input', () => {
      inputA.value = inputB.value;
      if (typeof onUpdate === 'function') onUpdate(inputB.value);
    });
  }
}

bindDualInputSync(inputMainEventTitle, inputCfgEventTitle);
bindDualInputSync(inputMainEventDesc, inputCfgEventDesc);
bindDualInputSync(inputMainEventDate, inputCfgEventDate);
bindDualInputSync(inputMainEventTime, inputCfgEventTime);
bindDualInputSync(inputMainEventImage, inputCfgEventImage, (val) => {
  const src = (val || '').trim() || '/assets/logo-birraverde.png';
  if (imgMainEventPreview) imgMainEventPreview.src = src;
  if (imgCfgEventPreview) imgCfgEventPreview.src = src;
});

// Subida de imagen para el Evento
function setupEventImageUpload(fileInput) {
  if (!fileInput) return;
  fileInput.addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      const dataUrl = evt.target.result;
      if (imgMainEventPreview) imgMainEventPreview.src = dataUrl;
      if (imgCfgEventPreview) imgCfgEventPreview.src = dataUrl;

      try {
        const res = await fetch('/api/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dataUrl, filename: file.name })
        });
        const result = await res.json();
        const finalUrl = (result && result.url) ? result.url : dataUrl;
        if (inputMainEventImage) inputMainEventImage.value = finalUrl;
        if (inputCfgEventImage) inputCfgEventImage.value = finalUrl;
        if (imgMainEventPreview) imgMainEventPreview.src = finalUrl;
        if (imgCfgEventPreview) imgCfgEventPreview.src = finalUrl;
        saveEventCountdownData(null);
        showToast('🖼️ Imagen del evento guardada en el servidor y base de datos');
      } catch (err) {
        if (inputMainEventImage) inputMainEventImage.value = dataUrl;
        if (inputCfgEventImage) inputCfgEventImage.value = dataUrl;
        saveEventCountdownData(null);
      }
    };
    reader.readAsDataURL(file);
  });
}

setupEventImageUpload(fileMainEventImage);
setupEventImageUpload(fileCfgEventImage);

function clearEventImage(persist = true) {
  if (inputMainEventImage) inputMainEventImage.value = '';
  if (inputCfgEventImage) inputCfgEventImage.value = '';
  if (fileMainEventImage) fileMainEventImage.value = '';
  if (fileCfgEventImage) fileCfgEventImage.value = '';
  if (imgMainEventPreview) imgMainEventPreview.src = '/assets/logo-birraverde.png';
  if (imgCfgEventPreview) imgCfgEventPreview.src = '/assets/logo-birraverde.png';
  if (persist) {
    saveEventCountdownData(null);
    showToast('🗑️ Imagen del evento quitada');
  }
}

if (btnMainClearEventImage) btnMainClearEventImage.addEventListener('click', () => clearEventImage(true));
if (btnCfgClearEventImage) btnCfgClearEventImage.addEventListener('click', () => clearEventImage(true));

// Guardar y emitir datos del Evento (Soporta crear nuevo o actualizar existente en el cronograma)
function saveEventCountdownData(forceEnabled = null, customTargetTs = undefined, forcePublished = null) {
  const existingId = (inputMainEventId && inputMainEventId.value.trim()) ? inputMainEventId.value.trim() : '';
  const eventId = existingId || `event-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  if (inputMainEventId) {
    inputMainEventId.value = eventId;
  }
  isCreatingNewEventDraft = false;

  const title = (inputMainEventTitle ? inputMainEventTitle.value.trim() : '') ||
                (inputCfgEventTitle ? inputCfgEventTitle.value.trim() : '') ||
                'PRÓXIMO EVENTO EN VIVO';
  const description = (inputMainEventDesc ? inputMainEventDesc.value.trim() : '') ||
                      (inputCfgEventDesc ? inputCfgEventDesc.value.trim() : '');
  const targetDate = (inputMainEventDate ? inputMainEventDate.value.trim() : '') ||
                     (inputCfgEventDate ? inputCfgEventDate.value.trim() : '') ||
                     getTodayDateString();
  const targetTime = (inputMainEventTime ? inputMainEventTime.value.trim() : '') ||
                     (inputCfgEventTime ? inputCfgEventTime.value.trim() : '') ||
                     '22:00';
  const image = (inputMainEventImage ? inputMainEventImage.value.trim() : '') ||
                (inputCfgEventImage ? inputCfgEventImage.value.trim() : '');

  const published = (typeof forcePublished === 'boolean')
    ? forcePublished
    : (inputMainEventPublished ? !!inputMainEventPublished.checked : true);
  if (inputMainEventPublished) {
    inputMainEventPublished.checked = published;
  }

  const enabled = (typeof forceEnabled === 'boolean')
    ? forceEnabled
    : !!(currentLiveState.eventCountdown && currentLiveState.eventCountdown.enabled);

  const targetTimestamp = (customTargetTs !== undefined)
    ? customTargetTs
    : computeTargetTimestampFromDateTime(targetDate, targetTime);

  const eventObj = {
    id: eventId,
    title,
    description,
    image,
    targetDate,
    targetTime,
    targetTimestamp,
    published
  };

  const payload = {
    enabled,
    eventId,
    event: eventObj,
    title,
    description,
    image,
    targetDate,
    targetTime,
    targetTimestamp,
    published
  };

  updateEventEditorModeBadges(eventObj);

  socket.emit('update-event-countdown', payload);
  fetch('/api/event-countdown', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  }).catch(() => {});

  return payload;
}

// Botones Guardar y Guardar+Activar
if (btnMainSaveEvent) {
  btnMainSaveEvent.addEventListener('click', () => {
    const wasNew = !(inputMainEventId && inputMainEventId.value.trim());
    const saved = saveEventCountdownData(null);
    showToast(wasNew
      ? `✅ Evento "${saved.title}" agregado al cronograma (${saved.targetDate} • ${saved.targetTime} HS)`
      : `💾 Evento "${saved.title}" actualizado en el cronograma (${saved.targetDate} • ${saved.targetTime} HS)`);
  });
}
if (btnCfgSaveEvent) {
  btnCfgSaveEvent.addEventListener('click', () => {
    const saved = saveEventCountdownData(null);
    showToast(`💾 Evento "${saved.title}" actualizado (${saved.targetDate} • ${saved.targetTime} HS)`);
  });
}

if (btnMainSaveActivateEvent) {
  btnMainSaveActivateEvent.addEventListener('click', () => {
    const saved = saveEventCountdownData(true, undefined, true);
    showToast(`🚀 Evento publicado y contador activado en espera: "${saved.title}"`);
  });
}
if (btnCfgSaveActivateEvent) {
  btnCfgSaveActivateEvent.addEventListener('click', () => {
    const saved = saveEventCountdownData(true, undefined, true);
    showToast(`🚀 Evento publicado y contador activado en espera: "${saved.title}"`);
  });
}

// Botones Toggle Activar / Desactivar Contador
function toggleEventCountdownEnabled() {
  const currentlyEnabled = !!(currentLiveState.eventCountdown && currentLiveState.eventCountdown.enabled);
  const nextEnabled = !currentlyEnabled;
  if (nextEnabled) {
    socket.emit('toggle-event-countdown', { enabled: true });
    fetch('/api/event-countdown', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: true })
    }).catch(() => {});
    showToast('⏱️ Contador de Eventos ACTIVADO en pantallas de espera');
  } else {
    socket.emit('toggle-event-countdown', { enabled: false });
    fetch('/api/event-countdown', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: false })
    }).catch(() => {});
    showToast('👁️‍🗨️ Contador de Eventos DESACTIVADO (oculto en pantallas de carga)');
  }
}

if (btnMainToggleEventCd) btnMainToggleEventCd.addEventListener('click', toggleEventCountdownEnabled);
if (btnCfgToggleEventCd) btnCfgToggleEventCd.addEventListener('click', toggleEventCountdownEnabled);

// Botones de Ajuste Rápido de Días de Preparación (Hoy, +1 día, +2 días, +3 días, +7 días)
document.querySelectorAll('.btn-quick-event-days').forEach(btn => {
  btn.addEventListener('click', () => {
    const addDays = parseInt(btn.getAttribute('data-add-days'), 10) || 0;
    const targetDateObj = new Date();
    targetDateObj.setDate(targetDateObj.getDate() + addDays);
    const y = targetDateObj.getFullYear();
    const m = String(targetDateObj.getMonth() + 1).padStart(2, '0');
    const d = String(targetDateObj.getDate()).padStart(2, '0');
    const formattedDate = `${y}-${m}-${d}`;

    if (inputMainEventDate) inputMainEventDate.value = formattedDate;
    if (inputCfgEventDate) inputCfgEventDate.value = formattedDate;

    if (inputMainEventId && inputMainEventId.value.trim()) {
      saveEventCountdownData(null);
    }
    if (addDays === 0) {
      showToast(`📅 Fecha del evento ajustada a Hoy (${formattedDate})`);
    } else {
      showToast(`📅 Fecha del evento ajustada a +${addDays} ${addDays === 1 ? 'día' : 'días'} (${formattedDate})`);
    }
  });
});

// Botones de Ajuste Rápido de Hora (+15m, +30m, +1h, Completar Ahora)
document.querySelectorAll('.btn-quick-event-time').forEach(btn => {
  btn.addEventListener('click', () => {
    const addMin = parseInt(btn.getAttribute('data-add-min'), 10);
    const targetDate = new Date(Date.now() + addMin * 60 * 1000);
    const y = targetDate.getFullYear();
    const m = String(targetDate.getMonth() + 1).padStart(2, '0');
    const d = String(targetDate.getDate()).padStart(2, '0');
    const formattedDate = `${y}-${m}-${d}`;
    const hh = String(targetDate.getHours()).padStart(2, '0');
    const mm = String(targetDate.getMinutes()).padStart(2, '0');
    const formattedTime = `${hh}:${mm}`;

    if (inputMainEventDate) inputMainEventDate.value = formattedDate;
    if (inputCfgEventDate) inputCfgEventDate.value = formattedDate;
    if (inputMainEventTime) inputMainEventTime.value = formattedTime;
    if (inputCfgEventTime) inputCfgEventTime.value = formattedTime;

    if (inputMainEventId && inputMainEventId.value.trim()) {
      const customTs = addMin === 0 ? (Date.now() - 1000) : targetDate.getTime();
      saveEventCountdownData(null, customTs);
    }

    if (addMin === 0) {
      showToast('⚡ Tiempo completado (00:00) → Mostrando "ESTAMOS POR EMPEZAR"');
    } else {
      showToast(`⏱️ Hora del evento ajustada a ${formattedTime} (+${addMin} min)`);
    }
  });
});

// Botón Limpiar / Nuevo Evento para crear un nuevo evento en el cronograma
function resetForNewEvent(showNotification = true) {
  isCreatingNewEventDraft = true;
  const nextHour = new Date(Date.now() + 60 * 60 * 1000);
  const y = nextHour.getFullYear();
  const m = String(nextHour.getMonth() + 1).padStart(2, '0');
  const d = String(nextHour.getDate()).padStart(2, '0');
  const defaultDate = `${y}-${m}-${d}`;
  const hh = String(nextHour.getHours()).padStart(2, '0');
  const mm = String(nextHour.getMinutes()).padStart(2, '0');
  const defaultTime = `${hh}:${mm}`;

  if (inputMainEventId) inputMainEventId.value = '';
  if (inputMainEventTitle) inputMainEventTitle.value = '';
  if (inputCfgEventTitle) inputCfgEventTitle.value = '';
  if (inputMainEventDesc) inputMainEventDesc.value = '';
  if (inputCfgEventDesc) inputCfgEventDesc.value = '';
  if (inputMainEventDate) inputMainEventDate.value = defaultDate;
  if (inputCfgEventDate) inputCfgEventDate.value = defaultDate;
  if (inputMainEventTime) inputMainEventTime.value = defaultTime;
  if (inputCfgEventTime) inputCfgEventTime.value = defaultTime;
  if (inputMainEventPublished) inputMainEventPublished.checked = true;
  clearEventImage(false);

  updateEventEditorModeBadges(null);
  renderEventsScheduleList();

  if (showNotification !== false) {
    if (inputMainEventTitle) {
      inputMainEventTitle.focus();
    }
    showToast('✨ Editor listo para crear un nuevo evento en el cronograma');
  }
}

if (btnMainResetEvent) btnMainResetEvent.addEventListener('click', () => resetForNewEvent(true));
if (btnCfgResetEvent) btnCfgResetEvent.addEventListener('click', () => resetForNewEvent(true));

// Expandir / Contraer panel de formulario en Control Principal
if (btnToggleMainEventForm && mainEventCdFormPanel) {
  btnToggleMainEventForm.addEventListener('click', () => {
    isMainEventFormExpanded = !isMainEventFormExpanded;
    if (isMainEventFormExpanded) {
      mainEventCdFormPanel.classList.remove('hidden');
      if (textToggleMainEventForm) textToggleMainEventForm.textContent = 'OCULTAR EDITOR';
      if (iconToggleMainEventForm) iconToggleMainEventForm.setAttribute('data-lucide', 'chevron-up');
    } else {
      mainEventCdFormPanel.classList.add('hidden');
      if (textToggleMainEventForm) textToggleMainEventForm.textContent = 'EDITAR EVENTO';
      if (iconToggleMainEventForm) iconToggleMainEventForm.setAttribute('data-lucide', 'chevron-down');
    }
    refreshIcons();
  });
}

// ============================================================
// SISTEMA DE AUTENTICACIÓN, NIVELES DE USUARIO Y BASE DE DATOS
// ============================================================
const headerUserBadge = document.getElementById('header-user-badge');
const headerUserIcon = document.getElementById('header-user-icon');
const headerUserName = document.getElementById('header-user-name');
const headerUserLevel = document.getElementById('header-user-level');
const btnLogoutUser = document.getElementById('btn-logout-user');

const cfgCurrentUserRoleBadge = document.getElementById('cfg-current-user-role-badge');
const usersModsNotice = document.getElementById('users-mods-notice');
const usersAdminControls = document.getElementById('users-admin-controls');
const usersCountBadge = document.getElementById('users-count-badge');
const usersListContainer = document.getElementById('users-list-container');

const userFormTitle = document.getElementById('user-form-title');
const btnUserFormReset = document.getElementById('btn-user-form-reset');
const userDbForm = document.getElementById('user-db-form');
const inputUserId = document.getElementById('input-user-id');
const inputUserUsername = document.getElementById('input-user-username');
const inputUserDisplay = document.getElementById('input-user-display');
const selectUserLevel = document.getElementById('select-user-level');
const labelUserPassword = document.getElementById('label-user-password');
const inputUserPassword = document.getElementById('input-user-password');
const hintUserPassword = document.getElementById('hint-user-password');
const textSaveUserDb = document.getElementById('text-save-user-db');

let currentAuthUser = null;
let dbUsersList = [];

function applyAuthUserUI(user) {
  if (!user) return;
  currentAuthUser = user;
  const isNivel1 = user.level === 'nivel_1';

  if (headerUserIcon) headerUserIcon.textContent = isNivel1 ? '👑' : '🛡️';
  if (headerUserName) headerUserName.textContent = user.username || 'USUARIO';
  if (headerUserLevel) {
    headerUserLevel.textContent = isNivel1 ? 'NIVEL 1' : 'MODS';
    headerUserLevel.className = isNivel1
      ? 'px-1.5 py-0.5 rounded bg-cyber-green/20 text-cyber-green text-[9px] font-mono uppercase'
      : 'px-1.5 py-0.5 rounded bg-cyan-400/20 text-cyan-300 text-[9px] font-mono uppercase';
  }
  if (headerUserBadge) {
    headerUserBadge.className = isNivel1
      ? 'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-cyber-card border border-cyber-green/50 text-xs font-chakra font-bold'
      : 'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-cyber-card border border-cyan-400/50 text-xs font-chakra font-bold';
  }

  if (cfgCurrentUserRoleBadge) {
    cfgCurrentUserRoleBadge.textContent = isNivel1
      ? `SESIÓN: ${user.username.toUpperCase()} (USUARIO NIVEL 1)`
      : `SESIÓN: ${user.username.toUpperCase()} (MODS)`;
    cfgCurrentUserRoleBadge.className = isNivel1
      ? 'px-2 py-0.5 rounded bg-cyber-green/20 text-cyber-green text-[10px] font-mono font-bold border border-cyber-green/40 uppercase'
      : 'px-2 py-0.5 rounded bg-cyan-400/20 text-cyan-300 text-[10px] font-mono font-bold border border-cyan-400/40 uppercase';
  }

  if (isNivel1) {
    if (usersAdminControls) usersAdminControls.classList.remove('hidden');
    if (usersModsNotice) usersModsNotice.classList.add('hidden');
    fetchDbUsersList();
  } else {
    if (usersAdminControls) usersAdminControls.classList.add('hidden');
    if (usersModsNotice) usersModsNotice.classList.remove('hidden');
  }

  // Actualizar identidad en el apartado MODS
  const modsActiveUserName = document.getElementById('mods-active-user-name');
  const modsActiveUserRole = document.getElementById('mods-active-user-role');
  if (modsActiveUserName) {
    modsActiveUserName.textContent = (user.displayName || user.username || 'USUARIO').toUpperCase();
  }
  if (modsActiveUserRole) {
    modsActiveUserRole.textContent = isNivel1 ? '👑 ADMIN NIVEL 1' : '🛡️ MODS';
    modsActiveUserRole.className = isNivel1
      ? 'px-2 py-0.5 rounded bg-cyber-green/20 text-cyber-green border border-cyber-green/40 text-[10px] font-bold uppercase'
      : 'px-2 py-0.5 rounded bg-cyan-400/20 text-cyan-300 border border-cyan-400/40 text-[10px] font-bold uppercase';
  }

  if (typeof renderModsChatMessages === 'function') {
    renderModsChatMessages();
  }

  if (typeof reportAdminPresenceNow === 'function') {
    reportAdminPresenceNow();
  }
}

async function verifyCurrentSession() {
  try {
    const res = await fetch('/api/auth/me');
    if (res.status === 401) {
      window.location.href = '/login';
      return;
    }
    const data = await res.json();
    if (data && data.authenticated && data.user) {
      applyAuthUserUI(data.user);
    } else {
      window.location.href = '/login';
    }
  } catch (e) {
    console.warn('Error verificando sesión:', e);
  }
}

async function fetchDbUsersList() {
  try {
    const res = await fetch('/api/users');
    if (res.ok) {
      const list = await res.json();
      if (Array.isArray(list)) {
        dbUsersList = list;
        renderDbUsersList();
      }
    }
  } catch (e) {
    console.warn('Error cargando lista de usuarios:', e);
  }
}

socket.on('auth-user', (user) => {
  if (user) applyAuthUserUI(user);
});

socket.on('users-updated', (list) => {
  if (Array.isArray(list)) {
    dbUsersList = list;
    renderDbUsersList();
  }
});

if (btnLogoutUser) {
  btnLogoutUser.addEventListener('click', async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch (e) {}
    window.location.href = '/login';
  });
}

function renderDbUsersList() {
  if (!usersListContainer) return;
  if (usersCountBadge) {
    usersCountBadge.textContent = `${dbUsersList.length} ${dbUsersList.length === 1 ? 'usuario' : 'usuarios'}`;
  }

  if (dbUsersList.length === 0) {
    usersListContainer.innerHTML = `<div class="text-xs text-gray-400 font-mono p-4 text-center">No hay usuarios cargados.</div>`;
    return;
  }

  let html = '';
  dbUsersList.forEach(u => {
    const isNivel1 = u.level === 'nivel_1';
    const isSelf = currentAuthUser && currentAuthUser.id === u.id;
    html += `
      <div class="bg-cyber-dark/90 border ${isNivel1 ? 'border-cyber-green/40' : 'border-cyan-400/40'} rounded-xl p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-10 h-10 rounded-xl ${isNivel1 ? 'bg-cyber-green/15 border border-cyber-green text-cyber-green' : 'bg-cyan-400/15 border border-cyan-400 text-cyan-300'} flex items-center justify-center text-base shrink-0">
            ${isNivel1 ? '👑' : '🛡️'}
          </div>
          <div class="min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-sm font-chakra font-bold text-white">${u.displayName || u.username}</span>
              <span class="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${isNivel1 ? 'bg-cyber-green/20 text-cyber-green border border-cyber-green/40' : 'bg-cyan-400/20 text-cyan-300 border border-cyan-400/40'}">
                ${isNivel1 ? 'USUARIO NIVEL 1' : 'MODS'}
              </span>
              ${isSelf ? `<span class="px-1.5 py-0.5 rounded bg-white/10 text-gray-300 text-[9px] font-mono">TÚ</span>` : ''}
            </div>
            <div class="text-xs font-mono text-gray-400 mt-0.5">
              Usuario login: <strong class="text-gray-200">${u.username}</strong>
            </div>
          </div>
        </div>

        <div class="flex items-center gap-1.5 w-full sm:w-auto justify-end shrink-0">
          <button type="button" onclick="editDbUser('${u.id}')" class="px-2.5 py-1.5 rounded-lg bg-cyber-card border border-cyber-border hover:border-cyber-green text-gray-200 hover:text-cyber-green text-xs font-chakra font-bold transition-all flex items-center gap-1 cursor-pointer">
            <i data-lucide="key" class="w-3.5 h-3.5"></i>
            <span>Editar / Clave</span>
          </button>
          <button type="button" onclick="deleteDbUser('${u.id}')" class="px-2.5 py-1.5 rounded-lg bg-red-600/15 border border-red-500/40 hover:bg-red-600 text-red-300 hover:text-white text-xs font-chakra font-bold transition-all flex items-center gap-1 cursor-pointer" title="Eliminar usuario">
            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
          </button>
        </div>
      </div>
    `;
  });

  usersListContainer.innerHTML = html;
  refreshIcons();
}

function resetUserDbForm() {
  if (inputUserId) inputUserId.value = '';
  if (inputUserUsername) inputUserUsername.value = '';
  if (inputUserDisplay) inputUserDisplay.value = '';
  if (selectUserLevel) selectUserLevel.value = 'mods';
  if (inputUserPassword) {
    inputUserPassword.value = '';
    inputUserPassword.required = true;
    inputUserPassword.placeholder = 'Ingresa la contraseña...';
  }
  if (userFormTitle) {
    userFormTitle.innerHTML = `<i data-lucide="user-plus" class="w-4 h-4"></i><span>CREAR NUEVO USUARIO</span>`;
  }
  if (labelUserPassword) labelUserPassword.textContent = 'Contraseña *';
  if (hintUserPassword) hintUserPassword.textContent = 'Se guarda encriptada en PostgreSQL.';
  if (textSaveUserDb) textSaveUserDb.textContent = 'GUARDAR USUARIO EN BD';
  refreshIcons();
}

if (btnUserFormReset) {
  btnUserFormReset.addEventListener('click', resetUserDbForm);
}

window.editDbUser = function(userId) {
  const target = dbUsersList.find(u => u.id === userId);
  if (!target) return;

  if (inputUserId) inputUserId.value = target.id;
  if (inputUserUsername) inputUserUsername.value = target.username || '';
  if (inputUserDisplay) inputUserDisplay.value = target.displayName || target.username || '';
  if (selectUserLevel) selectUserLevel.value = target.level === 'nivel_1' ? 'nivel_1' : 'mods';
  if (inputUserPassword) {
    inputUserPassword.value = '';
    inputUserPassword.required = false;
    inputUserPassword.placeholder = 'Dejar vacío para mantener la actual...';
  }
  if (userFormTitle) {
    userFormTitle.innerHTML = `<i data-lucide="edit-3" class="w-4 h-4"></i><span>EDITAR: ${target.username.toUpperCase()}</span>`;
  }
  if (labelUserPassword) labelUserPassword.textContent = 'Nueva Contraseña (Opcional)';
  if (hintUserPassword) hintUserPassword.textContent = 'Escribe una nueva contraseña solo si deseas cambiarla.';
  if (textSaveUserDb) textSaveUserDb.textContent = 'ACTUALIZAR USUARIO';
  refreshIcons();
  if (inputUserPassword) inputUserPassword.focus();
};

window.deleteDbUser = async function(userId) {
  const target = dbUsersList.find(u => u.id === userId);
  if (!target) return;
  if (!confirm(`¿Eliminar al usuario "${target.username}" (${target.level === 'nivel_1' ? 'Usuario Nivel 1' : 'MODS'}) de la base de datos?`)) {
    return;
  }

  try {
    const res = await fetch(`/api/users/${userId}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) {
      showToast(`❌ ${data.error || 'No se pudo eliminar el usuario'}`, 'error');
      return;
    }
    showToast(`🗑️ Usuario "${target.username}" eliminado de la base de datos`);
    fetchDbUsersList();
  } catch (e) {
    showToast('❌ Error de red al eliminar usuario', 'error');
  }
};

if (userDbForm) {
  userDbForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const editId = inputUserId ? inputUserId.value.trim() : '';
    const username = inputUserUsername ? inputUserUsername.value.trim() : '';
    const displayName = inputUserDisplay ? inputUserDisplay.value.trim() : '';
    const level = selectUserLevel ? selectUserLevel.value : 'mods';
    const password = inputUserPassword ? inputUserPassword.value : '';

    if (!username) {
      showToast('⚠️ El nombre de usuario es obligatorio', 'error');
      return;
    }
    if (!editId && !password) {
      showToast('⚠️ Ingresa una contraseña para el nuevo usuario', 'error');
      return;
    }

    try {
      const url = editId ? `/api/users/${editId}` : '/api/users';
      const method = editId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, displayName, level, password })
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(`❌ ${data.error || 'Error guardando usuario'}`, 'error');
        return;
      }

      showToast(editId ? `✅ Usuario "${username}" actualizado en la base de datos` : `✅ Usuario "${username}" creado con éxito`);
      resetUserDbForm();
      fetchDbUsersList();
    } catch (err) {
      showToast('❌ Error de conexión al guardar usuario', 'error');
    }
  });
}

// ============================================================
// APARTADO MODS: CHAT ACTIVO ADMIN ↔ MODS, ALERTA EN STREAM Y TTS ESPECIAL
// ============================================================
const modsChatMessages = document.getElementById('mods-chat-messages');
const modsChatForm = document.getElementById('mods-chat-form');
const inputModsChatText = document.getElementById('input-mods-chat-text');
const btnClearModsChat = document.getElementById('btn-clear-mods-chat');

const cardModAlertControl = document.getElementById('card-mod-alert-control');
const modAlertStatusBadge = document.getElementById('mod-alert-status-badge');
const btnToggleModAlert = document.getElementById('btn-toggle-mod-alert');
const textToggleModAlert = document.getElementById('text-toggle-mod-alert');

const selectModTtsIntro = document.getElementById('select-mod-tts-intro');
const inputModTtsText = document.getElementById('input-mod-tts-text');
const btnSendModTts = document.getElementById('btn-send-mod-tts');
const btnHideModTts = document.getElementById('btn-hide-mod-tts');

const modsAdminPresenceBadge = document.getElementById('mods-admin-presence-badge');
const modsAdminPresenceDot = document.getElementById('mods-admin-presence-dot');
const modsAdminPresenceText = document.getElementById('mods-admin-presence-text');

let modsChatList = [];
let modsUnreadCount = 0;

// Detección real de presencia y atención del Admin (En línea vs Ausente / Ventana minimizada)
const ADMIN_IDLE_THRESHOLD_MS = 35000; // 35 segundos sin mover ratón ni teclado = Ausente
let lastAdminPhysicalActivityAt = Date.now();
let modAlertRequiresRealInteractionAfter = 0;
let lastPresenceReportHash = '';

function isAdminCurrentlyOnModsTab() {
  return !!(
    localStorage.getItem('birraverde_active_tab') === 'mods' &&
    tabPanelMods &&
    !tabPanelMods.classList.contains('hidden')
  );
}

function isWindowActivelyViewed() {
  const isVisible = document.visibilityState === 'visible' && !document.hidden;
  const isFocused = typeof document.hasFocus === 'function' ? document.hasFocus() : true;
  return isVisible && isFocused;
}

function reportAdminPresenceNow(force = false) {
  if (!currentAuthUser || currentAuthUser.level !== 'nivel_1') return;

  const activeTab = localStorage.getItem('birraverde_active_tab') || 'main';
  const isVisible = document.visibilityState === 'visible' && !document.hidden;
  const isFocused = typeof document.hasFocus === 'function' ? document.hasFocus() : true;
  const isIdle = (Date.now() - lastAdminPhysicalActivityAt) > ADMIN_IDLE_THRESHOLD_MS;

  const hash = `${activeTab}|${isVisible}|${isFocused}|${isIdle}`;
  if (!force && hash === lastPresenceReportHash) return;
  lastPresenceReportHash = hash;

  socket.emit('admin-presence-report', {
    activeTab,
    isVisible,
    isFocused,
    isIdle
  });
}

function renderAdminPresenceBadge(presence) {
  if (!modsAdminPresenceBadge || !modsAdminPresenceDot || !modsAdminPresenceText) return;
  const status = (presence && presence.status) ? presence.status : 'offline';

  if (status === 'online_mods') {
    modsAdminPresenceBadge.className = 'px-3 py-2 rounded-xl bg-cyber-green/10 border border-cyber-green/60 flex items-center gap-2 text-xs font-mono shadow-[0_0_12px_rgba(0,255,102,0.2)]';
    modsAdminPresenceDot.className = 'w-2.5 h-2.5 rounded-full bg-cyber-green animate-ping';
    modsAdminPresenceText.className = 'text-cyber-green font-chakra font-extrabold uppercase';
    modsAdminPresenceText.textContent = 'EN LÍNEA (VIENDO MODS)';
  } else if (status === 'online_panel') {
    modsAdminPresenceBadge.className = 'px-3 py-2 rounded-xl bg-cyan-500/10 border border-cyan-400/50 flex items-center gap-2 text-xs font-mono';
    modsAdminPresenceDot.className = 'w-2.5 h-2.5 rounded-full bg-cyan-400 animate-pulse';
    modsAdminPresenceText.className = 'text-cyan-300 font-chakra font-extrabold uppercase';
    modsAdminPresenceText.textContent = 'EN LÍNEA (EN OTRA PESTAÑA)';
  } else if (status === 'away') {
    modsAdminPresenceBadge.className = 'px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-400/50 flex items-center gap-2 text-xs font-mono';
    modsAdminPresenceDot.className = 'w-2.5 h-2.5 rounded-full bg-amber-400';
    modsAdminPresenceText.className = 'text-amber-300 font-chakra font-extrabold uppercase';
    modsAdminPresenceText.textContent = 'AUSENTE / MINIMIZADO';
  } else {
    modsAdminPresenceBadge.className = 'px-3 py-2 rounded-xl bg-black/50 border border-cyber-border flex items-center gap-2 text-xs font-mono';
    modsAdminPresenceDot.className = 'w-2.5 h-2.5 rounded-full bg-gray-500';
    modsAdminPresenceText.className = 'text-gray-400 font-chakra font-bold uppercase';
    modsAdminPresenceText.textContent = 'DESCONECTADO';
  }
}

socket.on('admin-presence-updated', (presence) => {
  renderAdminPresenceBadge(presence);
});

// Función que confirma que el Admin realmente vio la alerta (solo con ventana visible, con foco e interacción física real)
function tryAcknowledgeModAlertByAdminPhysicalAction() {
  if (!currentAuthUser || currentAuthUser.level !== 'nivel_1') return;
  if (!currentLiveState.modAlert || !currentLiveState.modAlert.isActive) return;
  if (!isAdminCurrentlyOnModsTab()) return;
  if (!isWindowActivelyViewed()) return;

  const now = Date.now();
  if (now < modAlertRequiresRealInteractionAfter) return;

  // El Admin está en línea, con la ventana activa y enfocada en MODS, e interactuó físicamente después de la alerta
  currentLiveState.modAlert.isActive = false;
  socket.emit('admin-entered-mods');
}

function handleAdminPhysicalInteraction() {
  const wasIdle = (Date.now() - lastAdminPhysicalActivityAt) > ADMIN_IDLE_THRESHOLD_MS;
  lastAdminPhysicalActivityAt = Date.now();
  if (wasIdle) {
    reportAdminPresenceNow(true);
  }
  tryAcknowledgeModAlertByAdminPhysicalAction();
}

['mousedown', 'pointerdown', 'keydown', 'wheel', 'touchstart'].forEach((evtName) => {
  window.addEventListener(evtName, handleAdminPhysicalInteraction, { passive: true });
});

// Para movimiento del mouse, solo cuenta si la ventana tiene foco activo del sistema operativo
let lastMouseMoveAckCheck = 0;
window.addEventListener('mousemove', () => {
  if (!isWindowActivelyViewed()) return;
  const now = Date.now();
  if (now - lastMouseMoveAckCheck < 250) return;
  lastMouseMoveAckCheck = now;
  handleAdminPhysicalInteraction();
}, { passive: true });

window.addEventListener('focus', () => {
  lastAdminPhysicalActivityAt = Date.now();
  reportAdminPresenceNow(true);
});

window.addEventListener('blur', () => {
  reportAdminPresenceNow(true);
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    lastAdminPhysicalActivityAt = Date.now();
  }
  reportAdminPresenceNow(true);
});

setInterval(() => {
  reportAdminPresenceNow(false);
}, 5000);

function escapeModsHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function updateModsUnreadBadge() {
  if (!navBadgeModsUnread) return;
  if (modsUnreadCount > 0) {
    navBadgeModsUnread.textContent = modsUnreadCount > 99 ? '99+' : String(modsUnreadCount);
    navBadgeModsUnread.classList.remove('hidden');
  } else {
    navBadgeModsUnread.classList.add('hidden');
  }
}

function onEnterModsTab(options = {}) {
  const fromUserClick = !!(options && options.fromUserClick);
  modsUnreadCount = 0;
  updateModsUnreadBadge();

  if (modsChatMessages) {
    setTimeout(() => {
      modsChatMessages.scrollTop = modsChatMessages.scrollHeight;
    }, 30);
  }

  // Solo desactivar de inmediato si el Admin hizo clic físicamente para entrar a la pestaña MODS con la ventana visible y enfocada
  if (fromUserClick && currentAuthUser && currentAuthUser.level === 'nivel_1' && isWindowActivelyViewed()) {
    lastAdminPhysicalActivityAt = Date.now();
    reportAdminPresenceNow(true);
    socket.emit('admin-entered-mods');
  } else {
    // Si la pestaña ya estaba abierta (ej: al cargar la página), requerir interacción real cuando el Admin mire la ventana
    modAlertRequiresRealInteractionAfter = Date.now() + 800;
    reportAdminPresenceNow(true);
  }
}

function renderModsChatMessages() {
  if (!modsChatMessages) return;

  if (!Array.isArray(modsChatList) || modsChatList.length === 0) {
    modsChatMessages.innerHTML = `
      <div class="h-full flex flex-col items-center justify-center text-center text-gray-500 py-10">
        <i data-lucide="messages-square" class="w-10 h-10 mb-2 text-gray-600"></i>
        <p class="text-xs font-chakra uppercase tracking-wider text-gray-400">Sin mensajes todavía</p>
        <p class="text-[11px] text-gray-500 mt-1 max-w-xs">Escribe abajo para conversar en tiempo real entre MODS y el Admin del stream.</p>
      </div>
    `;
    refreshIcons();
    return;
  }

  let html = '';
  modsChatList.forEach((msg) => {
    const isAdminMsg = msg.level === 'nivel_1';
    const isMine = currentAuthUser
      ? (msg.userId === currentAuthUser.id || msg.username === currentAuthUser.username)
      : false;

    const d = msg.timestamp ? new Date(msg.timestamp) : new Date();
    const timeStr = `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;

    const roleTag = isAdminMsg
      ? `<span class="px-1.5 py-0.5 rounded bg-cyber-green/20 text-cyber-green border border-cyber-green/40 text-[9px] font-mono font-extrabold uppercase">👑 ADMIN</span>`
      : `<span class="px-1.5 py-0.5 rounded bg-cyan-400/20 text-cyan-300 border border-cyan-400/40 text-[9px] font-mono font-extrabold uppercase">🛡️ MODS</span>`;

    const bubbleBorder = isAdminMsg
      ? 'border-cyber-green/45 bg-gradient-to-br from-emerald-950/60 to-cyber-dark/95'
      : 'border-cyan-400/45 bg-gradient-to-br from-cyan-950/60 to-cyber-dark/95';

    const alignClass = isMine ? 'items-end' : 'items-start';

    html += `
      <div class="flex flex-col ${alignClass}">
        <div class="max-w-[86%] sm:max-w-[78%] rounded-2xl border ${bubbleBorder} px-3.5 py-2.5 shadow-md">
          <div class="flex items-center justify-between gap-3 mb-1">
            <div class="flex items-center gap-1.5 flex-wrap">
              ${roleTag}
              <span class="text-xs font-chakra font-extrabold ${isAdminMsg ? 'text-cyber-green' : 'text-cyan-300'}">
                ${escapeModsHtml(msg.displayName || msg.username || (isAdminMsg ? 'Admin' : 'MODS'))}
              </span>
              <span class="text-[10px] font-mono text-gray-400">(@${escapeModsHtml(msg.username || 'user')})</span>
            </div>
            <span class="text-[10px] font-mono text-gray-400 shrink-0">${timeStr}</span>
          </div>
          <p class="text-xs sm:text-sm text-gray-100 font-medium leading-relaxed break-words whitespace-pre-wrap">${escapeModsHtml(msg.text)}</p>
        </div>
      </div>
    `;
  });

  modsChatMessages.innerHTML = html;
  modsChatMessages.scrollTop = modsChatMessages.scrollHeight;
}

socket.on('mods-chat-history', (history) => {
  modsChatList = Array.isArray(history) ? history : [];
  renderModsChatMessages();
});

socket.on('mods-chat-message', (msg) => {
  if (!msg) return;
  modsChatList.push(msg);
  if (modsChatList.length > 200) {
    modsChatList = modsChatList.slice(-200);
  }
  renderModsChatMessages();

  const isOnModsTab = localStorage.getItem('birraverde_active_tab') === 'mods' && tabPanelMods && !tabPanelMods.classList.contains('hidden');
  const isFromMe = currentAuthUser && (msg.userId === currentAuthUser.id || msg.username === currentAuthUser.username);

  if (!isOnModsTab && !isFromMe) {
    modsUnreadCount += 1;
    updateModsUnreadBadge();
    showToast(`💬 Nuevo mensaje en MODS de ${msg.displayName || msg.username}: "${msg.text.slice(0, 45)}${msg.text.length > 45 ? '...' : ''}"`);
  }
});

if (modsChatForm && inputModsChatText) {
  modsChatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = inputModsChatText.value.trim();
    if (!text) return;

    socket.emit('send-mods-chat', { text }, (res) => {
      if (res && res.ok) {
        inputModsChatText.value = '';
        inputModsChatText.focus();
      } else {
        showToast(`❌ ${res?.error || 'No se pudo enviar el mensaje'}`, 'error');
      }
    });
  });
}

if (btnClearModsChat) {
  btnClearModsChat.addEventListener('click', () => {
    if (!confirm('¿Limpiar todo el historial del chat entre Admin y MODS?')) return;
    socket.emit('clear-mods-chat', (res) => {
      if (res && res.ok) {
        showToast('🧹 Historial de chat MODS limpiado');
      }
    });
  });
}

// El panel no reproduce sonido de alerta para evitar eco (solo suena en /overlay de OBS)
function playAdminModAlertOneSecondSound() {
  // Silencioso en el panel de control
}

function syncModAlertAdminUI(modAlert) {
  const isActive = !!(modAlert && modAlert.isActive);

  if (navBadgeModsAlert) {
    if (isActive) {
      navBadgeModsAlert.classList.remove('hidden');
    } else {
      navBadgeModsAlert.classList.add('hidden');
    }
  }

  if (modAlertStatusBadge) {
    if (isActive) {
      modAlertStatusBadge.className = 'px-2.5 py-1 rounded-full bg-cyber-green text-black border border-cyber-green text-[10px] font-mono font-extrabold uppercase animate-pulse shadow-[0_0_12px_rgba(0,255,102,0.8)] shrink-0';
      modAlertStatusBadge.textContent = `🔔 ACTIVA EN STREAM (${modAlert.triggeredBy || 'MODS'})`;
    } else {
      modAlertStatusBadge.className = 'px-2.5 py-1 rounded-full bg-gray-800 text-gray-400 border border-gray-700 text-[10px] font-mono font-extrabold uppercase shrink-0';
      modAlertStatusBadge.textContent = 'APAGADA';
    }
  }

  if (cardModAlertControl) {
    cardModAlertControl.className = isActive
      ? 'bg-cyber-card border-2 border-cyber-green rounded-2xl p-5 shadow-[0_0_25px_rgba(0,255,102,0.25)] space-y-4 relative overflow-hidden'
      : 'bg-cyber-card border border-cyber-green/40 rounded-2xl p-5 shadow-xl space-y-4 relative overflow-hidden';
  }

  if (btnToggleModAlert && textToggleModAlert) {
    const isAdminNivel1 = currentAuthUser && currentAuthUser.level === 'nivel_1';
    if (isActive) {
      if (isAdminNivel1) {
        btnToggleModAlert.className = 'w-full py-3.5 px-5 rounded-xl bg-cyber-green/20 border border-cyber-green text-cyber-green font-chakra font-extrabold text-xs sm:text-sm uppercase tracking-wider transition-all flex items-center justify-center gap-2.5 cursor-default';
        textToggleModAlert.textContent = 'ALERTA ACTIVA (SE APAGA AL ENTRAR A MODS O POR EL MOD)';
      } else {
        btnToggleModAlert.className = 'w-full py-3.5 px-5 rounded-xl bg-red-500 hover:bg-red-400 text-white font-chakra font-extrabold text-sm uppercase tracking-wider transition-all flex items-center justify-center gap-2.5 shadow-[0_0_20px_rgba(239,68,68,0.5)] cursor-pointer';
        textToggleModAlert.textContent = 'DESACTIVAR ALERTA EN EL STREAM';
      }
    } else {
      btnToggleModAlert.className = 'w-full py-3.5 px-5 rounded-xl bg-cyber-green hover:bg-emerald-400 text-black font-chakra font-extrabold text-sm uppercase tracking-wider transition-all flex items-center justify-center gap-2.5 shadow-[0_0_20px_rgba(0,255,102,0.4)] cursor-pointer';
      textToggleModAlert.textContent = 'ACTIVAR ALERTA EN EL STREAM';
    }
  }
}

if (btnToggleModAlert) {
  btnToggleModAlert.addEventListener('click', () => {
    const isCurrentlyActive = !!(currentLiveState.modAlert && currentLiveState.modAlert.isActive);
    const isAdminNivel1 = currentAuthUser && currentAuthUser.level === 'nivel_1';

    if (!isCurrentlyActive) {
      socket.emit('activate-mod-alert', (res) => {
        if (res && res.ok) {
          showToast('🔔 Alerta de MODS activada en la esquina inferior izquierda del stream');
        }
      });
    } else {
      // Si es Admin y está dentro del apartado MODS, emite admin-entered-mods; si es MOD, emite deactivate-mod-alert
      if (isAdminNivel1) {
        socket.emit('admin-entered-mods', (res) => {
          if (res && res.ok) {
            showToast('🔕 Alerta de MODS revisada y desactivada por Admin');
          }
        });
      } else {
        socket.emit('deactivate-mod-alert', (res) => {
          if (res && res.ok) {
            showToast('🔕 Alerta de MODS desactivada del stream');
          }
        });
      }
    }
  });
}

socket.on('mod-alert-triggered', (modAlert) => {
  currentLiveState.modAlert = modAlert || { isActive: true, triggeredAt: Date.now() };
  syncModAlertAdminUI(currentLiveState.modAlert);
  playAdminModAlertOneSecondSound();

  // NUNCA desactivar automáticamente con un timer aunque la pestaña MODS haya quedado abierta.
  // Se requiere interacción física real del Admin con la ventana enfocada y visible después de recibir la alerta.
  modAlertRequiresRealInteractionAfter = Date.now() + 1200;
  showToast(`🔔 ¡ALERTA DE ${modAlert?.triggeredBy || 'MODS'} EN EL STREAM! Revisar apartado MODS`);
});

socket.on('mod-alert-cleared', (info) => {
  if (currentLiveState.modAlert) {
    currentLiveState.modAlert.isActive = false;
  }
  syncModAlertAdminUI({ isActive: false });
  if (info && info.reason === 'admin-entered-mods') {
    showToast('✅ El Admin vio la alerta en el apartado MODS (Alerta desactivada en stream)');
  }
});

// TTS Especial exclusivo de MODS
window.setQuickModTtsMessage = function(text) {
  if (inputModTtsText) {
    inputModTtsText.value = text;
    inputModTtsText.focus();
  }
};

if (btnSendModTts && inputModTtsText) {
  btnSendModTts.addEventListener('click', () => {
    const text = inputModTtsText.value.trim();
    if (!text) {
      showToast('⚠️ Escribe un mensaje para que el TTS de MODS lo lea en el stream', 'error');
      inputModTtsText.focus();
      return;
    }
    const introStyle = selectModTtsIntro ? selectModTtsIntro.value : 'mod_equipo';
    socket.emit('trigger-mod-tts', { text, introStyle }, (res) => {
      if (res && res.ok) {
        showToast('🛡️ TTS Especial de MODS enviado y leyéndose en el stream');
        inputModTtsText.value = '';
      } else {
        showToast(`❌ ${res?.error || 'Error al enviar TTS de MODS'}`, 'error');
      }
    });
  });

  inputModTtsText.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      btnSendModTts.click();
    }
  });
}

if (btnHideModTts) {
  btnHideModTts.addEventListener('click', () => {
    socket.emit('hide-mod-tts');
    showToast('🔇 TTS de MODS detenido y retirado de pantalla');
  });
}

// ============================================================
// BANCO DE ANIMACIONES: SISTEMA DE PREGUNTAS (ESTILO ¿QUIÉN QUIERE SER MILLONARIO?)
// ============================================================
const navBadgeQuiz = document.getElementById('nav-badge-quiz');
const cardSceneQuiz = document.getElementById('card-scene-quiz');
const badgeQuizStatus = document.getElementById('badge-quiz-status');
const labelQuizSavedCount = document.getElementById('label-quiz-saved-count');
const btnToggleQuizPanel = document.getElementById('btn-toggle-quiz-panel');
const textToggleQuizPanel = document.getElementById('text-toggle-quiz-panel');
const iconToggleQuizPanel = document.getElementById('icon-toggle-quiz-panel');
const btnCollapseQuizPanel = document.getElementById('btn-collapse-quiz-panel');
const sceneModuleQuiz = document.getElementById('scene-module-quiz');

const quizActiveIndicator = document.getElementById('quiz-active-indicator');
const quizActiveDot = document.getElementById('quiz-active-dot');
const quizActiveText = document.getElementById('quiz-active-text');
const quizCorrectStatusPill = document.getElementById('quiz-correct-status-pill');

const btnQuizShowHud = document.getElementById('btn-quiz-show-hud');
const textBtnQuizShowHud = document.getElementById('text-btn-quiz-show-hud');
const btnQuizRevealCorrect = document.getElementById('btn-quiz-reveal-correct');
const textBtnQuizRevealCorrect = document.getElementById('text-btn-quiz-reveal-correct');
const btnQuizResetNormal = document.getElementById('btn-quiz-reset-normal');
const btnQuizHideHud = document.getElementById('btn-quiz-hide-hud');

const btnQuizNewClear = document.getElementById('btn-quiz-new-clear');
const quizFormId = document.getElementById('quiz-form-id');
const btnQuizTypeMultiple = document.getElementById('btn-quiz-type-multiple');
const btnQuizTypeBoolean = document.getElementById('btn-quiz-type-boolean');
const quizInputCategory = document.getElementById('quiz-input-category');
const quizSelectSection = document.getElementById('quiz-select-section');
const quizSelectStage = document.getElementById('quiz-select-stage');
const quizSelectCorrect = document.getElementById('quiz-select-correct');
const quizSelectCorrectOptC = document.getElementById('quiz-select-correct-opt-C');
const quizSelectCorrectOptD = document.getElementById('quiz-select-correct-opt-D');
const quizInputQuestion = document.getElementById('quiz-input-question');
const quizInputExplanation = document.getElementById('quiz-input-explanation');
const labelQuizOptionsHeading = document.getElementById('label-quiz-options-heading');
const quizLabelOptA = document.getElementById('quiz-label-opt-A');
const quizLabelOptB = document.getElementById('quiz-label-opt-B');
const btnQuizClearLocked = document.getElementById('btn-quiz-clear-locked');

const quizInputOpts = {
  A: document.getElementById('quiz-input-opt-A'),
  B: document.getElementById('quiz-input-opt-B'),
  C: document.getElementById('quiz-input-opt-C'),
  D: document.getElementById('quiz-input-opt-D')
};

const quizEditorCards = {
  A: document.getElementById('quiz-editor-card-A'),
  B: document.getElementById('quiz-editor-card-B'),
  C: document.getElementById('quiz-editor-card-C'),
  D: document.getElementById('quiz-editor-card-D')
};

const btnQuizSaveBank = document.getElementById('btn-quiz-save-bank');
const btnQuizUpdateOnly = document.getElementById('btn-quiz-update-only');
const btnQuizLaunchNormal = document.getElementById('btn-quiz-launch-normal');

const quizPreviewCorrectBadge = document.getElementById('quiz-preview-correct-badge');
const quizMiniPreviewCat = document.getElementById('quiz-mini-preview-cat');
const quizMiniPreviewQ = document.getElementById('quiz-mini-preview-q');
const quizMiniPreviewExplanationBox = document.getElementById('quiz-mini-preview-explanation-box');
const quizMiniPreviewExplanation = document.getElementById('quiz-mini-preview-explanation');
const quizMiniOpts = {
  A: document.getElementById('quiz-mini-opt-A'),
  B: document.getElementById('quiz-mini-opt-B'),
  C: document.getElementById('quiz-mini-opt-C'),
  D: document.getElementById('quiz-mini-opt-D')
};
const quizMiniTexts = {
  A: document.getElementById('quiz-mini-text-A'),
  B: document.getElementById('quiz-mini-text-B'),
  C: document.getElementById('quiz-mini-text-C'),
  D: document.getElementById('quiz-mini-text-D')
};

const quizBankCountBadge = document.getElementById('quiz-bank-count-badge');
const quizBankList = document.getElementById('quiz-bank-list');
const btnQuizRestoreOfficial = document.getElementById('btn-quiz-restore-official');
const btnQuizPrevQuestion = document.getElementById('btn-quiz-prev-question');
const btnQuizRandomQuestion = document.getElementById('btn-quiz-random-question');
const btnQuizNextQuestion = document.getElementById('btn-quiz-next-question');
const countSectionAnime = document.getElementById('count-section-anime');
const countSectionJuegos = document.getElementById('count-section-juegos');
const quizFiltersAnime = document.getElementById('quiz-filters-anime');
const quizFiltersJuegos = document.getElementById('quiz-filters-juegos');
const quizJuegosGameFilter = document.getElementById('quiz-juegos-game-filter');
const quizJuegosSearch = document.getElementById('quiz-juegos-search');

const QUIZ_GAMES_OPTIONS = [
  { id: 'minecraft', name: 'Minecraft', icon: '⛏️' },
  { id: 'fortnite', name: 'Fortnite', icon: '🚌' },
  { id: 'free-fire', name: 'Free Fire', icon: '🔥' },
  { id: 'lol', name: 'League of Legends', icon: '⚔️' },
  { id: 'cod', name: 'Call of Duty', icon: '🎯' },
  { id: 'assassins-creed', name: "Assassin's Creed", icon: '🦅' },
  { id: 'wow', name: 'World of Warcraft', icon: '🐉' },
  { id: 'dota2', name: 'Dota 2', icon: '🛡️' },
  { id: 'overwatch', name: 'Overwatch', icon: '⚡' },
  { id: 'gtavi', name: 'Grand Theft Auto VI', icon: '🌴' },
  { id: 'warcraft', name: 'Warcraft (saga clásica)', icon: '🪓' },
  { id: 'among-us', name: 'Among Us', icon: '🚨' },
  { id: 'hearthstone', name: 'Hearthstone', icon: '🃏' },
  { id: 'diablo', name: 'Diablo', icon: '😈' },
  { id: 'final-fantasy', name: 'Final Fantasy', icon: '✨' }
];
const QUIZ_GAMES_MAP = Object.fromEntries(QUIZ_GAMES_OPTIONS.map(g => [g.id, g]));

const LS_QUESTIONS_KEY = 'birraverde_quiz_questions_v4';
let questionsBank = [];
let isQuizPanelOpen = false;
let hasInitializedQuizEditor = false;
let currentEditorCorrectOption = 'A';
let currentEditorQuizType = 'multiple'; // 'multiple' | 'boolean'
let currentQuizSectionTab = 'anime'; // 'anime' | 'juegos'
let currentQuizStageFilter = 'all'; // para Anime: 'all' | 'etapa1' | 'etapa2' | 'etapa3'
let currentQuizGameFilter = 'all'; // para Juegos: 'all' | game id
let currentQuizSearchTerm = '';

function populateQuizEditorStageOptions(section, preferredStage = '') {
  if (!quizSelectStage) return;
  const isJuegos = section === 'juegos';
  if (isJuegos) {
    quizSelectStage.innerHTML = QUIZ_GAMES_OPTIONS
      .map(g => `<option value="${g.id}">${g.icon} ${g.name}</option>`)
      .join('') + `<option value="custom-juegos">Personalizada (Juegos)</option>`;
    quizSelectStage.value = (preferredStage && (QUIZ_GAMES_MAP[preferredStage] || preferredStage === 'custom-juegos'))
      ? preferredStage
      : 'minecraft';
  } else {
    quizSelectStage.innerHTML = `
      <option value="etapa1">Etapa 1 (Selección)</option>
      <option value="etapa2">Etapa 2 (V / F)</option>
      <option value="etapa3">Etapa 3 (Frases)</option>
      <option value="custom">Personalizada</option>
    `;
    quizSelectStage.value = ['etapa1', 'etapa2', 'etapa3', 'custom'].includes(preferredStage)
      ? preferredStage
      : 'etapa1';
  }
}

if (quizSelectSection) {
  quizSelectSection.addEventListener('change', () => {
    const sec = quizSelectSection.value === 'juegos' ? 'juegos' : 'anime';
    populateQuizEditorStageOptions(sec);
    if (sec === 'juegos' && quizInputCategory) {
      const g = QUIZ_GAMES_MAP[quizSelectStage?.value];
      quizInputCategory.value = g ? `JUEGOS • ${g.name.toUpperCase()}` : 'JUEGOS • TRIVIA GEEK';
    }
  });
}

function toggleQuizModule(forceState) {
  if (typeof forceState === 'boolean') {
    isQuizPanelOpen = forceState;
  } else {
    isQuizPanelOpen = !isQuizPanelOpen;
  }

  if (sceneModuleQuiz) {
    if (isQuizPanelOpen) {
      sceneModuleQuiz.classList.remove('hidden');
      if (textToggleQuizPanel) textToggleQuizPanel.textContent = 'OCULTAR';
      if (iconToggleQuizPanel) iconToggleQuizPanel.setAttribute('data-lucide', 'chevron-up');
      if (cardSceneQuiz) {
        cardSceneQuiz.classList.add('border-amber-400', 'shadow-[0_0_20px_rgba(251,191,36,0.22)]');
      }
      setTimeout(() => {
        sceneModuleQuiz.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 50);
    } else {
      sceneModuleQuiz.classList.add('hidden');
      if (textToggleQuizPanel) textToggleQuizPanel.textContent = 'ABRIR CONSOLA';
      if (iconToggleQuizPanel) iconToggleQuizPanel.setAttribute('data-lucide', 'chevron-down');
      if (cardSceneQuiz) {
        cardSceneQuiz.classList.remove('border-amber-400', 'shadow-[0_0_20px_rgba(251,191,36,0.22)]');
      }
    }
    refreshIcons();
  }
}

if (btnToggleQuizPanel) {
  btnToggleQuizPanel.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleQuizModule();
  });
}

if (cardSceneQuiz) {
  cardSceneQuiz.addEventListener('click', (e) => {
    if (e.target.closest('#btn-toggle-quiz-panel')) return;
    toggleQuizModule();
  });
}

if (btnCollapseQuizPanel) {
  btnCollapseQuizPanel.addEventListener('click', () => {
    toggleQuizModule(false);
  });
}

function setEditorQuizTypeUI(type, autoFillDefaults = false) {
  currentEditorQuizType = type === 'boolean' ? 'boolean' : 'multiple';
  const isBool = currentEditorQuizType === 'boolean';
  const isEtapa3 = quizSelectStage && quizSelectStage.value === 'etapa3';
  const defaultBoolA = isEtapa3 ? 'NARUTO' : 'VERDADERO';
  const defaultBoolB = isEtapa3 ? 'FILÓSOFO' : 'FALSO';

  if (btnQuizTypeMultiple && btnQuizTypeBoolean) {
    if (isBool) {
      btnQuizTypeBoolean.className = 'px-3 py-2 rounded-lg bg-cyan-400 text-black font-chakra font-extrabold text-xs uppercase transition-all flex items-center justify-center gap-1.5 shadow-[0_0_12px_rgba(6,182,212,0.35)] cursor-pointer';
      btnQuizTypeMultiple.className = 'px-3 py-2 rounded-lg bg-cyber-dark border border-cyber-border hover:border-amber-400 text-gray-300 font-chakra font-bold text-xs uppercase transition-all flex items-center justify-center gap-1.5 cursor-pointer';
    } else {
      btnQuizTypeMultiple.className = 'px-3 py-2 rounded-lg bg-amber-400 text-black font-chakra font-extrabold text-xs uppercase transition-all flex items-center justify-center gap-1.5 shadow-[0_0_12px_rgba(251,191,36,0.3)] cursor-pointer';
      btnQuizTypeBoolean.className = 'px-3 py-2 rounded-lg bg-cyber-dark border border-cyber-border hover:border-cyan-400 text-gray-300 font-chakra font-bold text-xs uppercase transition-all flex items-center justify-center gap-1.5 cursor-pointer';
    }
  }

  if (quizEditorCards.C) quizEditorCards.C.classList.toggle('hidden', isBool);
  if (quizEditorCards.D) quizEditorCards.D.classList.toggle('hidden', isBool);

  if (quizSelectCorrectOptC) quizSelectCorrectOptC.disabled = isBool;
  if (quizSelectCorrectOptD) quizSelectCorrectOptD.disabled = isBool;

  if (isBool) {
    if (autoFillDefaults || !quizInputOpts.A?.value.trim()) {
      if (quizInputOpts.A) quizInputOpts.A.value = defaultBoolA;
    }
    if (autoFillDefaults || !quizInputOpts.B?.value.trim()) {
      if (quizInputOpts.B) quizInputOpts.B.value = defaultBoolB;
    }
    if (currentEditorCorrectOption === 'C' || currentEditorCorrectOption === 'D') {
      setEditorCorrectOptionUI('A');
    }
  }

  const labelA = isBool ? ((quizInputOpts.A && quizInputOpts.A.value.trim()) || defaultBoolA) : 'OPCIÓN A';
  const labelB = isBool ? ((quizInputOpts.B && quizInputOpts.B.value.trim()) || defaultBoolB) : 'OPCIÓN B';

  if (quizSelectCorrect) {
    const optA = quizSelectCorrect.querySelector('option[value="A"]');
    const optB = quizSelectCorrect.querySelector('option[value="B"]');
    if (optA) optA.textContent = isBool ? `✓ A: ${labelA} (Correcta)` : '✓ OPCIÓN A (Correcta)';
    if (optB) optB.textContent = isBool ? `✓ B: ${labelB} (Correcta)` : '✓ OPCIÓN B (Correcta)';
  }

  if (labelQuizOptionsHeading) {
    labelQuizOptionsHeading.textContent = isBool
      ? `Modo 2 Opciones (${labelA} o ${labelB})`
      : 'Las 4 Opciones a Escoger (Haz clic en "Elegir Correcta" en la ganadora)';
  }

  if (quizLabelOptA) quizLabelOptA.textContent = isBool ? `OPCIÓN A (${labelA}):` : 'OPCIÓN A:';
  if (quizLabelOptB) quizLabelOptB.textContent = isBool ? `OPCIÓN B (${labelB}):` : 'OPCIÓN B:';

  setEditorCorrectOptionUI(currentEditorCorrectOption);
}

if (btnQuizTypeMultiple) {
  btnQuizTypeMultiple.addEventListener('click', () => {
    setEditorQuizTypeUI('multiple', false);
    if (
      quizInputOpts.A &&
      (quizInputOpts.A.value === 'VERDADERO' || quizInputOpts.A.value === 'NARUTO') &&
      quizInputOpts.B &&
      (quizInputOpts.B.value === 'FALSO' || quizInputOpts.B.value === 'FILÓSOFO')
    ) {
      quizInputOpts.A.value = '';
      quizInputOpts.B.value = '';
    }
  });
}

if (btnQuizTypeBoolean) {
  btnQuizTypeBoolean.addEventListener('click', () => {
    const isEtapa3 = quizSelectStage && quizSelectStage.value === 'etapa3';
    if (!isEtapa3 && quizSelectStage && quizSelectStage.value === 'etapa1') {
      quizSelectStage.value = 'etapa2';
    }
    setEditorQuizTypeUI('boolean', true);
    if (quizInputCategory && (!quizInputCategory.value.trim() || quizInputCategory.value.includes('SELECCIÓN MÚLTIPLE'))) {
      quizInputCategory.value = (quizSelectStage && quizSelectStage.value === 'etapa3')
        ? 'ETAPA 3 • ¿NARUTO O FILÓSOFO?'
        : 'ETAPA 2 • VERDADERO O FALSO';
    }
  });
}

function setEditorCorrectOptionUI(letter) {
  let valid = ['A', 'B', 'C', 'D'].includes(letter) ? letter : 'A';
  if (currentEditorQuizType === 'boolean' && (valid === 'C' || valid === 'D')) {
    valid = 'A';
  }
  currentEditorCorrectOption = valid;
  if (quizSelectCorrect && quizSelectCorrect.value !== valid) {
    quizSelectCorrect.value = valid;
  }

  ['A', 'B', 'C', 'D'].forEach((opt) => {
    const card = quizEditorCards[opt];
    if (!card) return;
    const isHidden = (currentEditorQuizType === 'boolean' && (opt === 'C' || opt === 'D'));
    const pickBtn = card.querySelector('.btn-quiz-pick-correct');
    if (opt === valid) {
      card.className = `quiz-editor-opt-card bg-[#091b18] border-2 border-cyber-green rounded-xl p-3 space-y-2 transition-all shadow-[0_0_15px_rgba(0,255,102,0.18)] ${isHidden ? 'hidden' : ''}`;
      if (pickBtn) {
        pickBtn.className = 'btn-quiz-pick-correct px-2.5 py-0.5 rounded bg-cyber-green text-black text-[10px] font-chakra font-extrabold uppercase transition-all cursor-pointer';
        pickBtn.textContent = '✓ ES LA CORRECTA';
      }
    } else {
      card.className = `quiz-editor-opt-card bg-[#091526] border border-cyber-border rounded-xl p-3 space-y-2 transition-all ${isHidden ? 'hidden' : ''}`;
      if (pickBtn) {
        pickBtn.className = 'btn-quiz-pick-correct px-2.5 py-0.5 rounded bg-cyber-card border border-cyber-border hover:border-cyber-green text-gray-300 hover:text-white text-[10px] font-chakra font-bold uppercase transition-all cursor-pointer';
        pickBtn.textContent = 'Elegir Correcta';
      }
    }
  });
}

if (quizSelectCorrect) {
  quizSelectCorrect.addEventListener('change', (e) => {
    setEditorCorrectOptionUI(e.target.value);
  });
}

document.querySelectorAll('.btn-quiz-pick-correct').forEach((btn) => {
  btn.addEventListener('click', () => {
    const opt = btn.getAttribute('data-correct-opt');
    setEditorCorrectOptionUI(opt);
  });
});

document.querySelectorAll('.btn-quiz-lock-opt').forEach((btn) => {
  btn.addEventListener('click', () => {
    const opt = btn.getAttribute('data-lock-opt');
    const currentLocked = currentLiveState.quiz ? currentLiveState.quiz.selectedOption : null;
    const nextLocked = currentLocked === opt ? null : opt;
    socket.emit('quiz-select-option', { option: nextLocked }, () => {
      if (nextLocked) {
        showToast(`🟧 Opción ${nextLocked} marcada en naranja en OBS ("Respuesta Definitiva")`);
      } else {
        showToast('↩️ Marca naranja retirada en OBS');
      }
    });
  });
});

if (btnQuizClearLocked) {
  btnQuizClearLocked.addEventListener('click', () => {
    socket.emit('quiz-select-option', { option: null }, () => {
      showToast('↩️ Opción marcada en naranja desactivada');
    });
  });
}

function collectQuizEditorPayload() {
  const isBool = currentEditorQuizType === 'boolean';
  const section = (quizSelectSection && quizSelectSection.value === 'juegos') ? 'juegos' : 'anime';
  const stage = (quizSelectStage ? quizSelectStage.value : (section === 'juegos' ? 'minecraft' : (isBool ? 'etapa2' : 'etapa1')));
  const gameObj = section === 'juegos' ? QUIZ_GAMES_MAP[stage] : null;
  const game = gameObj ? gameObj.name : '';
  const defaultBoolA = stage === 'etapa3' ? 'NARUTO' : 'VERDADERO';
  const defaultBoolB = stage === 'etapa3' ? 'FILÓSOFO' : 'FALSO';
  const defaultCat = section === 'juegos'
    ? (game ? `JUEGOS • ${game.toUpperCase()}` : 'JUEGOS • TRIVIA GEEK')
    : (stage === 'etapa3'
      ? 'ETAPA 3 • ¿NARUTO O FILÓSOFO?'
      : (isBool ? 'ETAPA 2 • VERDADERO O FALSO' : 'ETAPA 1 • SELECCIÓN MÚLTIPLE'));
  const category = (quizInputCategory ? quizInputCategory.value.trim() : '') || defaultCat;
  const question = (quizInputQuestion ? quizInputQuestion.value.trim() : '');
  const explanation = (quizInputExplanation ? quizInputExplanation.value.trim() : '');
  const options = {
    A: isBool ? ((quizInputOpts.A ? quizInputOpts.A.value.trim() : '') || defaultBoolA) : (quizInputOpts.A ? quizInputOpts.A.value.trim() : ''),
    B: isBool ? ((quizInputOpts.B ? quizInputOpts.B.value.trim() : '') || defaultBoolB) : (quizInputOpts.B ? quizInputOpts.B.value.trim() : ''),
    C: isBool ? '' : (quizInputOpts.C ? quizInputOpts.C.value.trim() : ''),
    D: isBool ? '' : (quizInputOpts.D ? quizInputOpts.D.value.trim() : '')
  };
  const correctOption = ['A', 'B', 'C', 'D'].includes(currentEditorCorrectOption) ? currentEditorCorrectOption : 'A';
  const questionId = (quizFormId && quizFormId.value.trim()) ? quizFormId.value.trim() : `quiz-${Date.now()}`;

  return {
    questionId,
    section,
    stage,
    game,
    type: isBool ? 'boolean' : 'multiple',
    category,
    question,
    options,
    correctOption,
    explanation
  };
}

function loadQuestionIntoQuizEditor(q) {
  if (!q) return;
  const qType = q.type === 'boolean' ? 'boolean' : 'multiple';
  const qSection = (q.section === 'juegos' || QUIZ_GAMES_MAP[q.stage]) ? 'juegos' : 'anime';
  const qStage = q.stage || (qSection === 'juegos' ? 'minecraft' : (qType === 'boolean' ? 'etapa2' : 'etapa1'));
  const defaultBoolA = qStage === 'etapa3' ? 'NARUTO' : 'VERDADERO';
  const defaultBoolB = qStage === 'etapa3' ? 'FILÓSOFO' : 'FALSO';
  if (quizFormId) quizFormId.value = q.id || q.questionId || '';
  if (quizSelectSection) quizSelectSection.value = qSection;
  populateQuizEditorStageOptions(qSection, qStage);
  if (quizInputCategory) {
    quizInputCategory.value = q.category || (
      qSection === 'juegos'
        ? `JUEGOS • ${(q.game || QUIZ_GAMES_MAP[qStage]?.name || 'TRIVIA GEEK').toUpperCase()}`
        : (qStage === 'etapa3' ? 'ETAPA 3 • ¿NARUTO O FILÓSOFO?' : (qType === 'boolean' ? 'ETAPA 2 • VERDADERO O FALSO' : 'ETAPA 1 • SELECCIÓN MÚLTIPLE'))
    );
  }
  if (quizInputQuestion) quizInputQuestion.value = q.question || '';
  if (quizInputExplanation) quizInputExplanation.value = q.explanation || '';
  if (quizInputOpts.A) quizInputOpts.A.value = (q.options && q.options.A) || (qType === 'boolean' ? defaultBoolA : '');
  if (quizInputOpts.B) quizInputOpts.B.value = (q.options && q.options.B) || (qType === 'boolean' ? defaultBoolB : '');
  if (quizInputOpts.C) quizInputOpts.C.value = (q.options && q.options.C) || '';
  if (quizInputOpts.D) quizInputOpts.D.value = (q.options && q.options.D) || '';
  setEditorQuizTypeUI(qType, false);
  setEditorCorrectOptionUI(q.correctOption || 'A');
  hasInitializedQuizEditor = true;
}

if (btnQuizNewClear) {
  btnQuizNewClear.addEventListener('click', () => {
    if (quizFormId) quizFormId.value = '';
    if (quizInputQuestion) {
      quizInputQuestion.value = '';
      quizInputQuestion.focus();
    }
    if (quizInputExplanation) quizInputExplanation.value = '';
    const isEtapa3 = quizSelectStage && quizSelectStage.value === 'etapa3';
    if (currentEditorQuizType === 'boolean') {
      if (quizInputCategory) quizInputCategory.value = isEtapa3 ? 'ETAPA 3 • ¿NARUTO O FILÓSOFO?' : 'ETAPA 2 • VERDADERO O FALSO';
      if (quizInputOpts.A) quizInputOpts.A.value = isEtapa3 ? 'NARUTO' : 'VERDADERO';
      if (quizInputOpts.B) quizInputOpts.B.value = isEtapa3 ? 'FILÓSOFO' : 'FALSO';
      if (quizInputOpts.C) quizInputOpts.C.value = '';
      if (quizInputOpts.D) quizInputOpts.D.value = '';
      setEditorQuizTypeUI('boolean', false);
    } else {
      if (quizInputCategory) quizInputCategory.value = 'ETAPA 1 • SELECCIÓN MÚLTIPLE';
      ['A', 'B', 'C', 'D'].forEach((k) => {
        if (quizInputOpts[k]) quizInputOpts[k].value = '';
      });
    }
    setEditorCorrectOptionUI('A');
    showToast('✨ Formulario limpio para escribir una nueva pregunta');
  });
}

function handleLaunchQuizHudNormal() {
  const payload = collectQuizEditorPayload();
  if (!payload.question) {
    showToast('⚠️ Escribe la pregunta antes de mostrarla en OBS', 'error');
    if (quizInputQuestion) quizInputQuestion.focus();
    return;
  }
  if (payload.type === 'multiple' && (!payload.options.A || !payload.options.B || !payload.options.C || !payload.options.D)) {
    showToast('⚠️ Completa las 4 opciones (A, B, C y D) para mostrar el HUD', 'error');
    return;
  }

  payload.showCorrect = false;
  payload.selectedOption = null;

  socket.emit('quiz-show-hud', payload, () => {
    const corrLabel = payload.type === 'boolean'
      ? (payload.correctOption === 'A' ? (payload.options.A || 'VERDADERO') : (payload.options.B || 'FALSO'))
      : `Opción ${payload.correctOption}`;
    showToast(`🎬 Pregunta mostrada en OBS en modo normal (Correcta preparada: ${corrLabel})`);
  });
}

if (btnQuizShowHud) {
  btnQuizShowHud.addEventListener('click', handleLaunchQuizHudNormal);
}

if (btnQuizLaunchNormal) {
  btnQuizLaunchNormal.addEventListener('click', handleLaunchQuizHudNormal);
}

if (btnQuizUpdateOnly) {
  btnQuizUpdateOnly.addEventListener('click', () => {
    const payload = collectQuizEditorPayload();
    if (!payload.question) {
      showToast('⚠️ Escribe la pregunta para actualizar', 'error');
      return;
    }
    socket.emit('quiz-update-data', payload, () => {
      showToast('✅ Datos de la pregunta actualizados en tiempo real');
    });
  });
}

if (btnQuizRevealCorrect) {
  btnQuizRevealCorrect.addEventListener('click', () => {
    const isCurrentlyRevealed = !!(currentLiveState.quiz && currentLiveState.quiz.showCorrect);
    const payload = collectQuizEditorPayload();

    if (!isCurrentlyRevealed) {
      socket.emit('quiz-update-data', {
        ...payload,
        isVisible: true,
        showCorrect: true
      }, () => {
        socket.emit('quiz-toggle-correct', { showCorrect: true, ensureVisible: true });
        const corrLabel = payload.type === 'boolean'
          ? (payload.correctOption === 'A' ? (payload.options.A || 'VERDADERO') : (payload.options.B || 'FALSO'))
          : `Opción ${payload.correctOption}`;
        showToast(`✅ ¡Respuesta Correcta (${corrLabel}) revelada en OBS!`);
      });
    } else {
      socket.emit('quiz-toggle-correct', { showCorrect: false }, () => {
        showToast('↩️ Respuesta correcta ocultada (HUD en modo normal)');
      });
    }
  });
}

if (btnQuizResetNormal) {
  btnQuizResetNormal.addEventListener('click', () => {
    socket.emit('quiz-update-data', { showCorrect: false, selectedOption: null }, () => {
      showToast('↩️ HUD devuelto a estado normal sin revelar respuesta');
    });
  });
}

if (btnQuizHideHud) {
  btnQuizHideHud.addEventListener('click', () => {
    socket.emit('quiz-hide-hud', () => {
      showToast('👁️‍🗨️ HUD de pregunta ocultado de OBS');
    });
  });
}

if (btnQuizSaveBank) {
  btnQuizSaveBank.addEventListener('click', () => {
    const payload = collectQuizEditorPayload();
    if (!payload.question) {
      showToast('⚠️ Escribe una pregunta antes de guardarla en el banco', 'error');
      if (quizInputQuestion) quizInputQuestion.focus();
      return;
    }
    if (payload.type === 'multiple' && (!payload.options.A || !payload.options.B || !payload.options.C || !payload.options.D)) {
      showToast('⚠️ Completa las 4 opciones (A, B, C y D) antes de guardar', 'error');
      return;
    }

    const qData = {
      id: payload.questionId,
      section: payload.section,
      stage: payload.stage,
      game: payload.game,
      type: payload.type,
      category: payload.category,
      question: payload.question,
      options: payload.options,
      correctOption: payload.correctOption,
      explanation: payload.explanation
    };

    socket.emit('save-question', qData, (res) => {
      if (res && res.question && quizFormId) {
        quizFormId.value = res.question.id;
      }
      showToast(`💾 Pregunta guardada en el banco (${payload.section === 'juegos' ? 'Juegos' : 'Anime'})`);
    });
  });
}

if (btnQuizRestoreOfficial) {
  btnQuizRestoreOfficial.addEventListener('click', () => {
    socket.emit('quiz-restore-official', (res) => {
      showToast(`✅ Banco oficial verificado (${res?.count || 180} preguntas: Anime + Juegos)`);
    });
  });
}

function getQuestionSection(q) {
  if (!q) return 'anime';
  if (q.section === 'juegos') return 'juegos';
  if (q.section === 'anime') return 'anime';
  return (QUIZ_GAMES_MAP[q.stage] || String(q.id || '').startsWith('juegos-')) ? 'juegos' : 'anime';
}

function getFilteredQuestionsBank() {
  const inSection = questionsBank.filter(q => getQuestionSection(q) === currentQuizSectionTab);
  if (currentQuizSectionTab === 'juegos') {
    let list = currentQuizGameFilter === 'all'
      ? inSection
      : inSection.filter(q => q.stage === currentQuizGameFilter);
    if (currentQuizSearchTerm) {
      const term = currentQuizSearchTerm.toLowerCase();
      list = list.filter(q =>
        String(q.question || '').toLowerCase().includes(term) ||
        String(q.game || '').toLowerCase().includes(term) ||
        String(q.category || '').toLowerCase().includes(term)
      );
    }
    return list;
  }
  if (currentQuizStageFilter === 'all') return inSection;
  return inSection.filter(q => q.stage === currentQuizStageFilter);
}

// Pestañas Principales de Sección: ANIME vs JUEGOS
function setQuizSectionTab(section) {
  currentQuizSectionTab = section === 'juegos' ? 'juegos' : 'anime';
  document.querySelectorAll('.btn-quiz-section-tab').forEach((btn) => {
    const tab = btn.getAttribute('data-section-tab');
    const isActive = tab === currentQuizSectionTab;
    if (isActive) {
      btn.className = tab === 'juegos'
        ? 'btn-quiz-section-tab py-2 px-3 rounded-xl bg-cyber-green text-black font-chakra font-extrabold text-xs uppercase transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-[0_0_14px_rgba(0,255,102,0.3)]'
        : 'btn-quiz-section-tab py-2 px-3 rounded-xl bg-amber-400 text-black font-chakra font-extrabold text-xs uppercase transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-[0_0_12px_rgba(251,191,36,0.28)]';
    } else {
      btn.className = 'btn-quiz-section-tab py-2 px-3 rounded-xl bg-cyber-card border border-cyber-border hover:border-amber-400 text-gray-200 font-chakra font-extrabold text-xs uppercase transition-all flex items-center justify-center gap-1.5 cursor-pointer';
    }
  });
  if (quizFiltersAnime) quizFiltersAnime.classList.toggle('hidden', currentQuizSectionTab !== 'anime');
  if (quizFiltersJuegos) quizFiltersJuegos.classList.toggle('hidden', currentQuizSectionTab !== 'juegos');
  renderQuestionsBankList();
}

document.querySelectorAll('.btn-quiz-section-tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    setQuizSectionTab(btn.getAttribute('data-section-tab'));
  });
});

if (quizJuegosGameFilter) {
  quizJuegosGameFilter.addEventListener('change', (e) => {
    currentQuizGameFilter = e.target.value || 'all';
    renderQuestionsBankList();
  });
}

if (quizJuegosSearch) {
  quizJuegosSearch.addEventListener('input', (e) => {
    currentQuizSearchTerm = (e.target.value || '').trim();
    renderQuestionsBankList();
  });
}

// Filtros por etapa en la sección ANIME
document.querySelectorAll('.btn-quiz-stage-filter').forEach((btn) => {
  btn.addEventListener('click', () => {
    currentQuizStageFilter = btn.getAttribute('data-stage-filter') || 'all';
    document.querySelectorAll('.btn-quiz-stage-filter').forEach((b) => {
      const f = b.getAttribute('data-stage-filter');
      if (f === currentQuizStageFilter) {
        b.className = 'btn-quiz-stage-filter px-2.5 py-1 rounded-lg bg-amber-400 text-black font-chakra font-extrabold text-[10px] uppercase transition-all cursor-pointer';
      } else {
        b.className = 'btn-quiz-stage-filter px-2.5 py-1 rounded-lg bg-cyber-card border border-cyber-border hover:border-amber-400 text-gray-300 font-chakra font-bold text-[10px] uppercase transition-all cursor-pointer';
      }
    });
    renderQuestionsBankList();
  });
});

function emitLaunchBankQuestion(targetQ, toastLabel) {
  if (!targetQ) return;
  loadQuestionIntoQuizEditor(targetQ);
  socket.emit('quiz-show-hud', {
    questionId: targetQ.id,
    section: getQuestionSection(targetQ),
    stage: targetQ.stage || 'etapa1',
    game: targetQ.game || QUIZ_GAMES_MAP[targetQ.stage]?.name || '',
    type: targetQ.type || 'multiple',
    category: targetQ.category || '¿QUIÉN QUIERE SER MILLONARIO? • BIRRAVERDE',
    question: targetQ.question,
    options: targetQ.options,
    correctOption: targetQ.correctOption || 'A',
    explanation: targetQ.explanation || '',
    selectedOption: null,
    showCorrect: false
  }, () => {
    showToast(toastLabel || `🎬 Lanzada a OBS: ${targetQ.category || 'Pregunta'}`);
  });
}

// Navegación Rápida: Pregunta Anterior / Aleatoria / Siguiente Pregunta
function stepQuestionInBank(direction = 1) {
  const list = getFilteredQuestionsBank();
  if (list.length === 0) return;

  const currentId = (quizFormId && quizFormId.value) || (currentLiveState.quiz && currentLiveState.quiz.questionId);
  let idx = list.findIndex(q => q.id === currentId);
  if (idx === -1) {
    idx = 0;
  } else {
    idx = (idx + direction + list.length) % list.length;
  }
  emitLaunchBankQuestion(list[idx]);
}

function launchRandomQuestionInBank() {
  const list = getFilteredQuestionsBank();
  if (list.length === 0) {
    showToast('⚠️ No hay preguntas en el filtro actual', 'error');
    return;
  }
  const playedIds = new Set(currentLiveState.quizGame?.playedQuestionIds || []);
  const unplayed = list.filter(q => !playedIds.has(q.id));
  const pool = unplayed.length > 0 ? unplayed : list;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  emitLaunchBankQuestion(pick, `🎲 Pregunta aleatoria lanzada: ${pick.game || pick.category}`);
}

if (btnQuizPrevQuestion) {
  btnQuizPrevQuestion.addEventListener('click', () => stepQuestionInBank(-1));
}

if (btnQuizRandomQuestion) {
  btnQuizRandomQuestion.addEventListener('click', () => launchRandomQuestionInBank());
}

if (btnQuizNextQuestion) {
  btnQuizNextQuestion.addEventListener('click', () => stepQuestionInBank(1));
}

function syncQuizAdminUI(quiz) {
  if (!quiz) return;

  // Poblar el editor por primera vez con la pregunta activa del servidor
  if (!hasInitializedQuizEditor && quiz.question) {
    loadQuestionIntoQuizEditor(quiz);
  }

  const isVisible = !!quiz.isVisible;
  const showCorrect = !!quiz.showCorrect;
  const isBool = quiz.type === 'boolean';
  const correctOpt = ['A', 'B', 'C', 'D'].includes(quiz.correctOption) ? quiz.correctOption : 'A';
  const selectedOpt = ['A', 'B', 'C', 'D'].includes(quiz.selectedOption) ? quiz.selectedOption : null;
  const boolLabelA = (quiz.options && quiz.options.A) || (quiz.stage === 'etapa3' ? 'NARUTO' : 'VERDADERO');
  const boolLabelB = (quiz.options && quiz.options.B) || (quiz.stage === 'etapa3' ? 'FILÓSOFO' : 'FALSO');
  const correctDisplayLabel = isBool
    ? (correctOpt === 'A' ? boolLabelA : boolLabelB)
    : `OPCIÓN ${correctOpt}`;

  // Navbar badge
  if (navBadgeQuiz) {
    if (isVisible) navBadgeQuiz.classList.remove('hidden');
    else navBadgeQuiz.classList.add('hidden');
  }

  // Catálogo de escenas badge
  if (badgeQuizStatus) {
    if (isVisible) {
      badgeQuizStatus.className = 'px-2 py-0.5 rounded bg-amber-400 text-black text-[10px] font-mono font-extrabold animate-pulse shadow-[0_0_10px_rgba(251,191,36,0.7)]';
      badgeQuizStatus.textContent = showCorrect ? `EN VIVO (RESP: ${correctDisplayLabel})` : 'EN VIVO OBS';
    } else {
      badgeQuizStatus.className = 'px-2 py-0.5 rounded bg-gray-800 text-gray-400 text-[10px] font-mono border border-gray-700';
      badgeQuizStatus.textContent = 'DISPONIBLE';
    }
  }

  // Indicador superior de la consola
  if (quizActiveIndicator) {
    if (isVisible) {
      quizActiveIndicator.className = showCorrect
        ? 'flex items-center gap-2 px-3 py-1.5 rounded-full bg-cyber-green/20 text-cyber-green border border-cyber-green/60 text-xs font-chakra font-bold uppercase shadow-[0_0_15px_rgba(0,255,102,0.3)] min-w-0 max-w-full'
        : 'flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/60 text-xs font-chakra font-bold uppercase shadow-[0_0_15px_rgba(251,191,36,0.3)] min-w-0 max-w-full';
      if (quizActiveDot) {
        quizActiveDot.className = showCorrect
          ? 'w-2.5 h-2.5 rounded-full bg-cyber-green animate-ping shrink-0'
          : 'w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping shrink-0';
      }
      if (quizActiveText) {
        quizActiveText.textContent = showCorrect
          ? `HUD EN OBS • RESPUESTA REVELADA (${correctDisplayLabel})`
          : 'HUD EN PANTALLA OBS (MODO NORMAL)';
      }
    } else {
      quizActiveIndicator.className = 'flex items-center gap-2 px-3 py-1.5 rounded-full bg-gray-800 text-gray-400 border border-gray-700 text-xs font-chakra font-bold uppercase min-w-0 max-w-full';
      if (quizActiveDot) quizActiveDot.className = 'w-2.5 h-2.5 rounded-full bg-gray-500 shrink-0';
      if (quizActiveText) quizActiveText.textContent = 'HUD OCULTO EN OBS';
    }
  }

  // Pill de estado de la respuesta correcta
  if (quizCorrectStatusPill) {
    if (showCorrect) {
      quizCorrectStatusPill.className = 'px-2 py-0.5 rounded bg-cyber-green text-black font-extrabold text-[10px] font-mono shadow-[0_0_10px_rgba(0,255,102,0.6)]';
      quizCorrectStatusPill.textContent = `✓ REVELADA EN OBS: ${correctDisplayLabel}`;
    } else if (selectedOpt) {
      quizCorrectStatusPill.className = 'px-2 py-0.5 rounded bg-amber-400 text-black font-extrabold text-[10px] font-mono';
      quizCorrectStatusPill.textContent = `🟧 MARCADA EN OBS: OPCIÓN ${selectedOpt}`;
    } else {
      quizCorrectStatusPill.className = 'px-2 py-0.5 rounded bg-gray-800 text-gray-300 border border-gray-700 text-[10px] font-mono';
      quizCorrectStatusPill.textContent = `OCULTA (CORRECTA: ${correctDisplayLabel})`;
    }
  }

  // Botón Mostrar Respuesta Correcta y Botón Volver a Normal
  if (btnQuizRevealCorrect && textBtnQuizRevealCorrect) {
    if (showCorrect) {
      btnQuizRevealCorrect.className = 'px-4 py-2.5 rounded-xl bg-emerald-950 border-2 border-cyber-green text-cyber-green hover:bg-cyber-green hover:text-black font-chakra font-extrabold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer';
      textBtnQuizRevealCorrect.textContent = `OCULTAR RESPUESTA CORRECTA (${correctDisplayLabel})`;
    } else {
      btnQuizRevealCorrect.className = 'px-4 py-2.5 rounded-xl bg-cyber-green hover:bg-emerald-400 text-black font-chakra font-extrabold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-[0_0_18px_rgba(0,255,102,0.4)] cursor-pointer';
      textBtnQuizRevealCorrect.textContent = `MOSTRAR RESPUESTA CORRECTA (${correctDisplayLabel})`;
    }
  }

  if (btnQuizResetNormal) {
    if (showCorrect || selectedOpt) {
      btnQuizResetNormal.classList.remove('hidden');
    } else {
      btnQuizResetNormal.classList.add('hidden');
    }
  }

  if (btnQuizClearLocked) {
    if (selectedOpt) btnQuizClearLocked.classList.remove('hidden');
    else btnQuizClearLocked.classList.add('hidden');
  }

  // Actualizar botones "Marcar"
  document.querySelectorAll('.btn-quiz-lock-opt').forEach((btn) => {
    const opt = btn.getAttribute('data-lock-opt');
    if (selectedOpt === opt) {
      btn.className = 'btn-quiz-lock-opt px-2 py-0.5 rounded bg-amber-400 text-black text-[10px] font-chakra font-extrabold transition-all cursor-pointer shadow-[0_0_8px_rgba(251,191,36,0.6)]';
      btn.textContent = '🟧 Marcada';
    } else {
      btn.className = 'btn-quiz-lock-opt px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/40 hover:bg-amber-400 hover:text-black text-amber-300 text-[10px] font-chakra font-bold transition-all cursor-pointer';
      btn.textContent = 'Marcar';
    }
  });

  // Mini Vista Previa en Consola
  if (quizPreviewCorrectBadge) {
    quizPreviewCorrectBadge.textContent = `Correcta: ${correctDisplayLabel}`;
  }
  if (quizMiniPreviewCat) {
    quizMiniPreviewCat.textContent = quiz.category || '¿QUIÉN QUIERE SER MILLONARIO? • BIRRAVERDE';
  }
  if (quizMiniPreviewQ) {
    quizMiniPreviewQ.textContent = quiz.question || '(Sin pregunta activa)';
  }
  if (quizMiniPreviewExplanationBox && quizMiniPreviewExplanation) {
    if (quiz.explanation) {
      quizMiniPreviewExplanationBox.classList.remove('hidden');
      quizMiniPreviewExplanation.textContent = quiz.explanation;
    } else {
      quizMiniPreviewExplanationBox.classList.add('hidden');
    }
  }

  if (quizMiniOpts.C) quizMiniOpts.C.classList.toggle('hidden', isBool);
  if (quizMiniOpts.D) quizMiniOpts.D.classList.toggle('hidden', isBool);

  ['A', 'B', 'C', 'D'].forEach((letter) => {
    const box = quizMiniOpts[letter];
    const txt = quizMiniTexts[letter];
    if (txt) {
      if (isBool && letter === 'A') txt.textContent = boolLabelA;
      else if (isBool && letter === 'B') txt.textContent = boolLabelB;
      else txt.textContent = (quiz.options && quiz.options[letter]) || `Opción ${letter}`;
    }
    if (!box) return;
    const hideBox = isBool && (letter === 'C' || letter === 'D');

    if (showCorrect && letter === correctOpt) {
      box.className = `px-2.5 py-1.5 rounded-lg bg-emerald-600/40 border-2 border-cyber-green text-white truncate shadow-[0_0_12px_rgba(0,255,102,0.4)] ${hideBox ? 'hidden' : ''}`;
    } else if (selectedOpt === letter) {
      box.className = `px-2.5 py-1.5 rounded-lg bg-amber-500/35 border-2 border-amber-400 text-white truncate ${hideBox ? 'hidden' : ''}`;
    } else if (letter === correctOpt) {
      box.className = `px-2.5 py-1.5 rounded-lg bg-[#09120e] border border-cyber-green/60 text-gray-200 truncate ${hideBox ? 'hidden' : ''}`;
    } else {
      box.className = `px-2.5 py-1.5 rounded-lg bg-[#09120e] border border-cyber-green/25 text-gray-300 truncate ${hideBox ? 'hidden' : ''}`;
    }
  });

  renderQuestionsBankList();
}

// Sincronizar Banco de Preguntas desde el Servidor
socket.on('questions-updated', (list) => {
  if (Array.isArray(list) && list.length > 0) {
    questionsBank = list;
    try {
      localStorage.setItem(LS_QUESTIONS_KEY, JSON.stringify(questionsBank));
    } catch (e) {}
  } else {
    questionsBank = Array.isArray(list) ? list : [];
  }
  renderQuestionsBankList();
});

function renderQuestionsBankList() {
  const totalCount = questionsBank.length;
  const animeList = questionsBank.filter(q => getQuestionSection(q) === 'anime');
  const juegosList = questionsBank.filter(q => getQuestionSection(q) === 'juegos');
  const filteredList = getFilteredQuestionsBank();
  const cEtapa1 = animeList.filter(q => q.stage === 'etapa1').length;
  const cEtapa2 = animeList.filter(q => q.stage === 'etapa2').length;
  const cEtapa3 = animeList.filter(q => q.stage === 'etapa3').length;
  const playedSet = new Set(currentLiveState.quizGame?.playedQuestionIds || []);

  if (countSectionAnime) countSectionAnime.textContent = animeList.length;
  if (countSectionJuegos) countSectionJuegos.textContent = juegosList.length;

  // Actualizar contadores en botones de filtro de Anime
  document.querySelectorAll('.btn-quiz-stage-filter').forEach((btn) => {
    const f = btn.getAttribute('data-stage-filter');
    if (f === 'all') btn.textContent = `Todas (${animeList.length})`;
    else if (f === 'etapa1') btn.textContent = `Etapa 1: Selección (${cEtapa1})`;
    else if (f === 'etapa2') btn.textContent = `Etapa 2: V o F (${cEtapa2})`;
    else if (f === 'etapa3') btn.textContent = `Etapa 3: Frases (${cEtapa3})`;
  });

  if (labelQuizSavedCount) {
    labelQuizSavedCount.textContent = `${totalCount} ${totalCount === 1 ? 'pregunta lista' : 'preguntas listas'}`;
  }
  if (quizBankCountBadge) {
    quizBankCountBadge.textContent = `${filteredList.length} mostradas (${totalCount} total)`;
  }

  if (!quizBankList) return;
  if (filteredList.length === 0) {
    quizBankList.innerHTML = `
      <div class="p-4 text-center bg-cyber-card/40 border border-dashed border-cyber-border rounded-xl text-gray-400 text-xs font-chakra">
        No hay preguntas en este filtro. Pulsa "Restaurar Set" o agrega una nueva pregunta.
      </div>
    `;
    return;
  }

  quizBankList.innerHTML = '';
  filteredList.forEach((q, idx) => {
    const item = document.createElement('div');
    const isCurrentActive = currentLiveState.quiz && (currentLiveState.quiz.questionId === q.id || currentLiveState.quiz.question === q.question);
    const isBool = q.type === 'boolean';
    const isJuegos = getQuestionSection(q) === 'juegos';
    const isPlayed = playedSet.has(q.id);
    item.className = `p-3 rounded-xl border transition-all flex flex-col gap-2 ${
      isCurrentActive
        ? 'bg-amber-500/15 border-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.18)]'
        : 'bg-cyber-card/80 border-cyber-border hover:border-amber-400/50'
    }`;

    const correctLetter = ['A', 'B', 'C', 'D'].includes(q.correctOption) ? q.correctOption : 'A';
    const correctText = isBool
      ? ((q.options && q.options[correctLetter]) || (correctLetter === 'A' ? 'VERDADERO' : 'FALSO'))
      : ((q.options && q.options[correctLetter]) || '');

    let stageBadge = '';
    if (isJuegos) {
      const gInfo = QUIZ_GAMES_MAP[q.stage];
      const gLabel = gInfo ? `${gInfo.icon} ${gInfo.name}` : (q.game || 'JUEGOS');
      stageBadge = `<span class="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[9px] font-mono font-bold uppercase">${escapeModsHtml(gLabel)}</span>`;
    } else if (q.stage === 'etapa2') {
      stageBadge = `<span class="px-1.5 py-0.5 rounded bg-cyan-400/20 text-cyan-300 border border-cyan-400/40 text-[9px] font-mono font-bold uppercase">ETAPA 2 • V/F</span>`;
    } else if (q.stage === 'etapa3') {
      stageBadge = `<span class="px-1.5 py-0.5 rounded bg-purple-400/20 text-purple-300 border border-purple-400/40 text-[9px] font-mono font-bold uppercase">ETAPA 3 • NARUTO O FILÓSOFO</span>`;
    } else {
      stageBadge = `<span class="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 border border-amber-400/40 text-[9px] font-mono font-bold uppercase">ETAPA 1 • 4 OPC</span>`;
    }

    const playedBadge = isPlayed
      ? `<span class="px-1.5 py-0.5 rounded bg-gray-700/80 text-gray-300 text-[9px] font-mono uppercase">JUGADA</span>`
      : '';

    item.innerHTML = `
      <div class="flex items-start justify-between gap-2">
        <div class="min-w-0">
          <div class="flex items-center gap-1.5 flex-wrap mb-1">
            <span class="px-1.5 py-0.5 rounded bg-black/50 text-gray-300 text-[9px] font-mono font-bold">#${idx + 1}</span>
            ${stageBadge}
            ${playedBadge}
            <span class="px-1.5 py-0.5 rounded bg-cyber-green/20 text-cyber-green border border-cyber-green/40 text-[9px] font-mono font-bold">
              ✓ ${isBool ? correctText : `${correctLetter}) ${escapeModsHtml(correctText.slice(0, 24))}${correctText.length > 24 ? '...' : ''}`}
            </span>
          </div>
          <p class="text-xs font-rajdhani font-bold text-white uppercase leading-snug">
            ${escapeModsHtml(q.question || 'Sin título')}
          </p>
          ${q.explanation ? `
            <p class="text-[11px] text-gray-400 font-sans mt-1 line-clamp-2">
              <strong class="text-cyber-green">Explicación:</strong> ${escapeModsHtml(q.explanation)}
            </p>
          ` : ''}
        </div>
        <button type="button" class="btn-del-bank-q text-gray-500 hover:text-red-400 p-1 rounded transition-colors shrink-0 cursor-pointer" title="Eliminar pregunta">
          <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
        </button>
      </div>

      <div class="flex items-center gap-1.5 pt-1.5 border-t border-cyber-border/50">
        <button type="button" class="btn-load-bank-q flex-1 py-1.5 px-2.5 rounded-lg bg-cyber-dark border border-cyber-border hover:border-amber-400 text-gray-200 hover:text-amber-300 font-chakra font-bold text-[11px] uppercase transition-all flex items-center justify-center gap-1 cursor-pointer">
          <i data-lucide="edit-2" class="w-3 h-3"></i>
          <span>Cargar en Editor</span>
        </button>
        <button type="button" class="btn-launch-bank-q flex-1 py-1.5 px-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-black font-chakra font-extrabold text-[11px] uppercase transition-all flex items-center justify-center gap-1 cursor-pointer">
          <i data-lucide="play" class="w-3 h-3 fill-black"></i>
          <span>Lanzar a OBS</span>
        </button>
      </div>
    `;

    const btnLoad = item.querySelector('.btn-load-bank-q');
    btnLoad.addEventListener('click', () => {
      loadQuestionIntoQuizEditor(q);
      showToast(`📝 Pregunta #${idx + 1} cargada en el editor`);
    });

    const btnLaunch = item.querySelector('.btn-launch-bank-q');
    btnLaunch.addEventListener('click', () => {
      emitLaunchBankQuestion(q, `🎬 Pregunta #${idx + 1} lanzada a OBS en modo normal`);
    });

    const btnDel = item.querySelector('.btn-del-bank-q');
    btnDel.addEventListener('click', () => {
      if (!confirm(`¿Eliminar la pregunta "${q.question}" del banco?`)) return;
      socket.emit('delete-question', q.id, () => {
        showToast('🗑️ Pregunta eliminada del banco');
      });
    });

    quizBankList.appendChild(item);
  });

  refreshIcons();
}

// ============================================================
// CONSOLA ADMIN: MODO JUEGO ACTIVO POR EQUIPOS + BOTÓN DE EMERGENCIA
// ============================================================
const qgStatusBadge = document.getElementById('qg-status-badge');
const btnQgToggleEnabled = document.getElementById('btn-qg-toggle-enabled');
const textQgToggleEnabled = document.getElementById('text-qg-toggle-enabled');
const btnQgResetMatch = document.getElementById('btn-qg-reset-match');
const qgMobileLinkInput = document.getElementById('qg-mobile-link-input');
const btnQgCopyLink = document.getElementById('btn-qg-copy-link');
const qgConnectedPlayersCount = document.getElementById('qg-connected-players-count');
const qgSelectTeamCount = document.getElementById('qg-select-team-count');
const qgInputPoints = document.getElementById('qg-input-points');
const qgInputTarget = document.getElementById('qg-input-target');
const qgInputSeconds = document.getElementById('qg-input-seconds');
const qgSelectReboundMode = document.getElementById('qg-select-rebound-mode');
const qgCheckShowScoreboard = document.getElementById('qg-check-show-scoreboard');

const qgLiveTimerBox = document.getElementById('qg-live-timer-box');
const qgLiveTimerDigits = document.getElementById('qg-live-timer-digits');
const qgLiveBuzzerStatePill = document.getElementById('qg-live-buzzer-state-pill');
const qgLiveHeadline = document.getElementById('qg-live-headline');
const btnQgJudgeCorrect = document.getElementById('btn-qg-judge-correct');
const textQgJudgeCorrect = document.getElementById('text-qg-judge-correct');
const btnQgJudgeWrong = document.getElementById('btn-qg-judge-wrong');
const btnQgTogglePause = document.getElementById('btn-qg-toggle-pause');
const textQgTogglePause = document.getElementById('text-qg-toggle-pause');
const btnQgArmBuzzer = document.getElementById('btn-qg-arm-buzzer');
const qgTeamsGrid = document.getElementById('qg-teams-grid');

let latestQuizGameAdminState = null;

if (qgMobileLinkInput) {
  qgMobileLinkInput.value = `${window.location.origin}/buzzer`;
}

if (btnQgCopyLink && qgMobileLinkInput) {
  btnQgCopyLink.addEventListener('click', () => {
    const url = qgMobileLinkInput.value || `${window.location.origin}/buzzer`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(() => {
        showToast('📱 Enlace móvil copiado: compártelo con los jugadores');
      }).catch(() => {
        qgMobileLinkInput.select();
        document.execCommand('copy');
        showToast('📱 Enlace móvil copiado');
      });
    } else {
      qgMobileLinkInput.select();
      document.execCommand('copy');
      showToast('📱 Enlace móvil copiado');
    }
  });
}

if (btnQgToggleEnabled) {
  btnQgToggleEnabled.addEventListener('click', () => {
    const nextEnabled = !(latestQuizGameAdminState && latestQuizGameAdminState.enabled);
    socket.emit('quiz-game-config', { enabled: nextEnabled }, () => {
      showToast(nextEnabled
        ? '🚨 Modo Juego Activo por Equipos ACTIVADO'
        : '⏹️ Modo Juego Activo por Equipos DESACTIVADO');
    });
  });
}

if (btnQgResetMatch) {
  btnQgResetMatch.addEventListener('click', () => {
    if (!confirm('¿Reiniciar todos los marcadores a 0 puntos para empezar una nueva partida? (Los jugadores seguirán en sus equipos)')) return;
    socket.emit('quiz-game-reset-match', { clearPlayers: false }, () => {
      showToast('🔄 Partida reiniciada: todos los equipos en 0 puntos');
    });
  });
}

if (qgSelectTeamCount) {
  qgSelectTeamCount.addEventListener('change', (e) => {
    const count = parseInt(e.target.value, 10) || 2;
    socket.emit('quiz-game-config', { teamCount: count }, () => {
      showToast(`👥 Juego configurado para ${count} equipos`);
    });
  });
}

if (qgInputPoints) {
  qgInputPoints.addEventListener('change', (e) => {
    const val = Math.max(1, parseInt(e.target.value, 10) || 10);
    socket.emit('quiz-game-config', { pointsPerQuestion: val });
  });
}

if (qgInputTarget) {
  qgInputTarget.addEventListener('change', (e) => {
    const val = Math.max(10, parseInt(e.target.value, 10) || 100);
    socket.emit('quiz-game-config', { targetScore: val });
  });
}

if (qgInputSeconds) {
  qgInputSeconds.addEventListener('change', (e) => {
    const val = Math.max(3, parseInt(e.target.value, 10) || 10);
    socket.emit('quiz-game-config', { turnDurationSec: val });
  });
}

if (qgSelectReboundMode) {
  qgSelectReboundMode.addEventListener('change', (e) => {
    socket.emit('quiz-game-config', { reboundMode: e.target.value });
  });
}

if (qgCheckShowScoreboard) {
  qgCheckShowScoreboard.addEventListener('change', (e) => {
    socket.emit('quiz-game-config', { showScoreboardOnObs: !!e.target.checked });
  });
}

if (btnQgJudgeCorrect) {
  btnQgJudgeCorrect.addEventListener('click', () => {
    socket.emit('quiz-game-award', {}, (res) => {
      if (res && res.success) {
        showToast(res.isChampion
          ? `🏆 ¡${res.team.name} GANÓ LA PARTIDA CON ${res.team.score} PTS!`
          : `✅ +${latestQuizGameAdminState?.pointsPerQuestion || 10} pts otorgados a ${res.team.name}`);
      }
    });
  });
}

if (btnQgJudgeWrong) {
  btnQgJudgeWrong.addEventListener('click', () => {
    socket.emit('quiz-game-wrong', {}, () => {
      showToast('⚡ Respuesta incorrecta: turno pasado al siguiente equipo (rebote 10s)');
    });
  });
}

if (btnQgTogglePause) {
  btnQgTogglePause.addEventListener('click', () => {
    socket.emit('quiz-game-toggle-pause', (res) => {
      if (res && res.success) {
        showToast(res.paused ? '⏸️ Cronómetro pausado' : '▶️ Cronómetro reanudado');
      }
    });
  });
}

if (btnQgArmBuzzer) {
  btnQgArmBuzzer.addEventListener('click', () => {
    socket.emit('quiz-game-arm', { isRebound: false, keepLockouts: false }, () => {
      showToast('🚨 ¡Botón de emergencia activado en todos los teléfonos!');
    });
  });
}

function syncQuizGameAdminUI(qg) {
  if (!qg) return;
  latestQuizGameAdminState = qg;
  const enabled = !!qg.enabled;
  const activeCount = Math.max(2, Math.min(4, qg.teamCount || 2));
  const activeTeams = Array.isArray(qg.teams) ? qg.teams.slice(0, activeCount) : [];
  const target = qg.targetScore || 100;
  const ptsPerQ = qg.pointsPerQuestion || 10;
  const maxP = qg.maxPlayersPerTeam || 4;

  // Badge y botón principal ON/OFF
  if (qgStatusBadge) {
    if (enabled) {
      qgStatusBadge.className = 'px-2 py-0.5 rounded bg-red-500 text-white text-[10px] font-mono font-extrabold uppercase animate-pulse shadow-[0_0_10px_rgba(239,68,68,0.6)]';
      qgStatusBadge.textContent = 'ACTIVO EN VIVO';
    } else {
      qgStatusBadge.className = 'px-2 py-0.5 rounded bg-gray-800 text-gray-400 border border-gray-700 text-[10px] font-mono font-bold uppercase';
      qgStatusBadge.textContent = 'DESACTIVADO';
    }
  }

  if (btnQgToggleEnabled && textQgToggleEnabled) {
    if (enabled) {
      btnQgToggleEnabled.className = 'px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-chakra font-extrabold text-xs uppercase transition-all flex items-center gap-1.5 cursor-pointer shadow-[0_0_16px_rgba(239,68,68,0.4)]';
      textQgToggleEnabled.textContent = 'DESACTIVAR JUEGO ACTIVO';
    } else {
      btnQgToggleEnabled.className = 'px-4 py-2 rounded-xl bg-cyber-green hover:bg-emerald-400 text-black font-chakra font-extrabold text-xs uppercase transition-all flex items-center gap-1.5 cursor-pointer shadow-[0_0_14px_rgba(0,255,102,0.3)]';
      textQgToggleEnabled.textContent = 'ACTIVAR JUEGO POR EQUIPOS';
    }
  }

  // Sincronizar inputs de configuración (sin sobreescribir si el usuario está escribiendo en ellos)
  if (qgSelectTeamCount && document.activeElement !== qgSelectTeamCount) qgSelectTeamCount.value = String(activeCount);
  if (qgInputPoints && document.activeElement !== qgInputPoints) qgInputPoints.value = String(ptsPerQ);
  if (qgInputTarget && document.activeElement !== qgInputTarget) qgInputTarget.value = String(target);
  if (qgInputSeconds && document.activeElement !== qgInputSeconds) qgInputSeconds.value = String(qg.turnDurationSec || 10);
  if (qgSelectReboundMode && document.activeElement !== qgSelectReboundMode) qgSelectReboundMode.value = qg.reboundMode || 'auto_next';
  if (qgCheckShowScoreboard) qgCheckShowScoreboard.checked = qg.showScoreboardOnObs !== false;

  // Conteo total de jugadores conectados
  const totalPlayers = activeTeams.reduce((acc, t) => acc + (Array.isArray(t.players) ? t.players.length : 0), 0);
  if (qgConnectedPlayersCount) {
    qgConnectedPlayersCount.textContent = `${totalPlayers} ${totalPlayers === 1 ? 'jugador unido' : 'jugadores unidos'}`;
  }

  // Consola en vivo del Juez
  const activeTeam = activeTeams.find(t => t.id === qg.activeTurnTeamId);
  const winnerTeam = activeTeams.find(t => t.id === qg.winnerTeamId);
  const isAnswering = (qg.buzzerState === 'answering' || qg.buzzerState === 'paused') && !!activeTeam;

  if (btnQgJudgeCorrect) btnQgJudgeCorrect.disabled = !isAnswering;
  if (textQgJudgeCorrect) {
    textQgJudgeCorrect.textContent = isAnswering
      ? `CORRECTA (+${ptsPerQ} A ${activeTeam.name})`
      : `CORRECTA (+${ptsPerQ} PTS)`;
  }
  if (btnQgJudgeWrong) btnQgJudgeWrong.disabled = !isAnswering;
  if (btnQgTogglePause) btnQgTogglePause.disabled = !isAnswering;
  if (textQgTogglePause) {
    textQgTogglePause.textContent = qg.buzzerState === 'paused' ? 'Reanudar' : 'Pausar';
  }

  if (qgLiveBuzzerStatePill && qgLiveHeadline) {
    if (winnerTeam) {
      qgLiveBuzzerStatePill.className = 'px-2 py-0.5 rounded bg-amber-400 text-black text-[10px] font-mono font-extrabold uppercase';
      qgLiveBuzzerStatePill.textContent = '🏆 CAMPEÓN';
      qgLiveHeadline.textContent = `¡${winnerTeam.name} GANÓ LA PARTIDA (${winnerTeam.score}/${target} PTS)!`;
    } else if (!enabled) {
      qgLiveBuzzerStatePill.className = 'px-2 py-0.5 rounded bg-gray-800 text-gray-400 text-[10px] font-mono font-bold uppercase';
      qgLiveBuzzerStatePill.textContent = 'DESACTIVADO';
      qgLiveHeadline.textContent = 'Activa el Modo Juego por Equipos para habilitar el botón móvil';
    } else if (isAnswering) {
      qgLiveBuzzerStatePill.className = 'px-2 py-0.5 rounded bg-red-500 text-white text-[10px] font-mono font-extrabold uppercase animate-pulse';
      qgLiveBuzzerStatePill.textContent = qg.buzzerState === 'paused' ? '⏸️ PAUSADO' : (qg.isReboundTurn ? '⚡ REBOTE (10s)' : '🚨 ¡PRESIONARON!');
      const qList = Array.isArray(qg.buzzQueue) ? qg.buzzQueue : [];
      const queueSummary = qList.length > 1
        ? ` • Cola: ${qList.map((e, i) => `${i + 1}° ${e.teamName}`).join(' → ')}`
        : '';
      qgLiveHeadline.textContent = `TURNO DE ${activeTeam.name} (${qg.buzzedByPlayer || ''})${queueSummary}`;
    } else if (qg.buzzerState === 'armed') {
      qgLiveBuzzerStatePill.className = 'px-2 py-0.5 rounded bg-cyber-green text-black text-[10px] font-mono font-extrabold uppercase animate-pulse';
      qgLiveBuzzerStatePill.textContent = '🔴 BOTÓN ACTIVO';
      qgLiveHeadline.textContent = qg.isReboundTurn
        ? 'Rebote abierto: esperando que otro equipo presione el botón...'
        : 'Esperando que un jugador presione el botón de emergencia en su teléfono...';
    } else if (qg.buzzerState === 'resolved') {
      const rw = activeTeams.find(t => t.id === qg.roundWinnerTeamId);
      qgLiveBuzzerStatePill.className = 'px-2 py-0.5 rounded bg-emerald-500/20 text-cyber-green border border-cyber-green/50 text-[10px] font-mono font-bold uppercase';
      qgLiveBuzzerStatePill.textContent = '✅ RONDA RESUELTA';
      qgLiveHeadline.textContent = rw ? `+${ptsPerQ} pts para ${rw.name} • Lanza la siguiente pregunta` : 'Lanza la siguiente pregunta';
    } else if (qg.buzzerState === 'expired') {
      qgLiveBuzzerStatePill.className = 'px-2 py-0.5 rounded bg-orange-500/20 text-orange-300 border border-orange-400/50 text-[10px] font-mono font-bold uppercase';
      qgLiveBuzzerStatePill.textContent = '⏱️ TIEMPO AGOTADO';
      qgLiveHeadline.textContent = 'Ningún equipo respondió a tiempo • Revela la respuesta o pasa a la siguiente';
    } else {
      qgLiveBuzzerStatePill.className = 'px-2 py-0.5 rounded bg-gray-800 text-gray-300 text-[10px] font-mono font-bold uppercase';
      qgLiveBuzzerStatePill.textContent = 'EN ESPERA';
      qgLiveHeadline.textContent = 'Lanza una pregunta a OBS para activar el botón de emergencia automáticamente';
    }
  }

  // Renderizar tarjetas de los 2 a 4 equipos activos (evitando romper si el usuario edita un nombre)
  if (qgTeamsGrid) {
    const activeFocusedInput = document.activeElement && document.activeElement.classList.contains('qg-team-name-input')
      ? document.activeElement.getAttribute('data-team-id')
      : null;

    if (!activeFocusedInput) {
      const lockedSet = new Set(qg.lockedOutTeamIds || []);
      qgTeamsGrid.innerHTML = '';

      activeTeams.forEach((team) => {
        const players = Array.isArray(team.players) ? team.players : [];
        const isTurn = isAnswering && qg.activeTurnTeamId === team.id;
        const isLocked = lockedSet.has(team.id);
        const pct = Math.min(100, Math.round(((team.score || 0) / target) * 100));

        const card = document.createElement('div');
        card.className = `rounded-xl p-3 border-2 transition-all flex flex-col gap-2.5 bg-cyber-black/80 ${
          isTurn ? 'shadow-[0_0_22px_rgba(239,68,68,0.45)] scale-[1.01]' : ''
        } ${isLocked ? 'opacity-60' : ''}`;
        card.style.borderColor = isTurn ? team.color : `${team.color}66`;

        const playersHtml = players.length > 0
          ? players.map(p => `
              <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] font-chakra font-bold text-white">
                <span class="w-1.5 h-1.5 rounded-full ${p.connected === false ? 'bg-gray-500' : 'bg-cyber-green'}"></span>
                <span>${escapeModsHtml(p.name)}</span>
                <button type="button" class="btn-qg-kick text-gray-400 hover:text-red-400 ml-0.5 cursor-pointer" data-team-id="${team.id}" data-player-id="${escapeModsHtml(p.id)}" title="Retirar jugador">✕</button>
              </span>
            `).join('')
          : `<span class="text-[10px] text-gray-500 font-mono">Sin jugadores (0/${maxP})</span>`;

        card.innerHTML = `
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-1.5 min-w-0 flex-1">
              <span class="w-3 h-3 rounded-full shrink-0" style="background:${team.color}; box-shadow:0 0 8px ${team.color};"></span>
              <input type="text" data-team-id="${team.id}" value="${escapeModsHtml(team.name)}" maxlength="32" class="qg-team-name-input w-full bg-transparent border-b border-transparent focus:border-white/50 text-xs font-chakra font-extrabold uppercase text-white focus:outline-none">
            </div>
            <span class="font-chakra font-extrabold text-lg leading-none shrink-0" style="color:${team.color};">${team.score || 0}<span class="text-[10px] text-gray-400">/${target}</span></span>
          </div>

          <div class="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div class="h-full rounded-full transition-all duration-300" style="width:${pct}%; background:${team.color};"></div>
          </div>

          <div class="flex flex-wrap gap-1 min-h-[22px]">
            ${playersHtml}
          </div>

          <div class="flex items-center justify-between gap-1 pt-1.5 border-t border-white/10">
            <div class="flex items-center gap-1">
              <button type="button" class="btn-qg-score-delta px-2 py-1 rounded bg-cyber-card border border-cyber-border hover:border-red-400 text-red-300 text-[10px] font-mono font-bold cursor-pointer" data-team-id="${team.id}" data-delta="-${ptsPerQ}">-${ptsPerQ}</button>
              <button type="button" class="btn-qg-score-delta px-2 py-1 rounded bg-cyber-card border border-cyber-border hover:border-cyber-green text-cyber-green text-[10px] font-mono font-bold cursor-pointer" data-team-id="${team.id}" data-delta="${ptsPerQ}">+${ptsPerQ}</button>
            </div>
            <button type="button" class="btn-qg-manual-turn px-2 py-1 rounded bg-white/10 hover:bg-amber-400 hover:text-black text-gray-200 text-[10px] font-chakra font-bold uppercase cursor-pointer" data-team-id="${team.id}" title="Dar 10 segundos manualmente a este equipo">
              🚨 Turno 10s
            </button>
          </div>
        `;

        // Guardar nombre editado
        const nameInput = card.querySelector('.qg-team-name-input');
        if (nameInput) {
          const commitName = () => {
            const val = nameInput.value.trim();
            if (val && val !== team.name) {
              socket.emit('quiz-game-config', { teams: [{ id: team.id, name: val }] });
            }
          };
          nameInput.addEventListener('blur', commitName);
          nameInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
              nameInput.blur();
            }
          });
        }

        // Botones +10 / -10
        card.querySelectorAll('.btn-qg-score-delta').forEach((b) => {
          b.addEventListener('click', () => {
            const delta = parseInt(b.getAttribute('data-delta'), 10) || 0;
            socket.emit('quiz-game-adjust-score', { teamId: team.id, delta });
          });
        });

        // Turno manual
        const btnTurn = card.querySelector('.btn-qg-manual-turn');
        if (btnTurn) {
          btnTurn.addEventListener('click', () => {
            socket.emit('quiz-game-manual-buzz', { teamId: team.id });
          });
        }

        // Kick jugador
        card.querySelectorAll('.btn-qg-kick').forEach((b) => {
          b.addEventListener('click', () => {
            const pid = b.getAttribute('data-player-id');
            socket.emit('quiz-game-kick-player', { teamId: team.id, playerId: pid });
          });
        });

        qgTeamsGrid.appendChild(card);
      });
    }
  }
}

// Notificación instantánea al Admin cuando un equipo presiona el botón o marca respuesta
socket.on('quiz-buzzer-event', (evt) => {
  if (!evt) return;
  if (evt.type === 'buzz') {
    showToast(`🚨 ¡${evt.teamName} presionó el botón! (${evt.playerName}) — ${evt.durationSec || 10}s`);
  } else if (evt.type === 'rebound') {
    showToast(`⚡ ¡REBOTE! Turno de ${evt.durationSec || 10}s para ${evt.teamName}`);
  } else if (evt.type === 'answer_correct') {
    showToast(`✅ ¡${evt.teamName} acertó (${evt.option})! +${evt.pointsAwarded || 10} pts`);
  } else if (evt.type === 'answer_wrong') {
    showToast(`❌ ${evt.teamName} marcó ${evt.option} (Incorrecta)`, 'error');
  } else if (evt.type === 'auto_reveal') {
    showToast(`✓ Respuesta correcta revelada automáticamente: Opción ${evt.correctOption}`);
  } else if (evt.type === 'all_expired') {
    showToast('⏱️ Ningún equipo acertó — revelando respuesta correcta...');
  } else if (evt.type === 'winner') {
    showToast(`🏆 ¡${evt.teamName} LLEGÓ A ${evt.newScore} PTS Y GANÓ EL JUEGO!`);
  }
});

// Loop de reloj de 10 segundos en el Panel Admin
function tickAdminQuizGameTimer() {
  const qg = latestQuizGameAdminState;
  if (qg && qgLiveTimerDigits && qgLiveTimerBox) {
    if (qg.buzzerState === 'answering' && qg.turnEndsAt) {
      const remMs = Math.max(0, qg.turnEndsAt - Date.now());
      qgLiveTimerDigits.textContent = (remMs / 1000).toFixed(1);
      if (remMs <= 3200) {
        qgLiveTimerBox.className = 'w-16 h-14 rounded-xl bg-red-950/90 border-2 border-red-500 flex flex-col items-center justify-center shrink-0 animate-pulse';
        qgLiveTimerDigits.className = 'font-chakra font-extrabold text-xl text-red-400 leading-none';
      } else {
        qgLiveTimerBox.className = 'w-16 h-14 rounded-xl bg-amber-950/60 border-2 border-amber-400 flex flex-col items-center justify-center shrink-0';
        qgLiveTimerDigits.className = 'font-chakra font-extrabold text-xl text-amber-300 leading-none';
      }
    } else if (qg.buzzerState === 'paused' && typeof qg.pausedRemainingMs === 'number') {
      qgLiveTimerDigits.textContent = (qg.pausedRemainingMs / 1000).toFixed(1);
      qgLiveTimerBox.className = 'w-16 h-14 rounded-xl bg-sky-950/60 border-2 border-sky-400 flex flex-col items-center justify-center shrink-0';
      qgLiveTimerDigits.className = 'font-chakra font-extrabold text-xl text-sky-300 leading-none';
    } else {
      qgLiveTimerDigits.textContent = '--';
      qgLiveTimerBox.className = 'w-16 h-14 rounded-xl bg-cyber-dark border-2 border-gray-700 flex flex-col items-center justify-center shrink-0';
      qgLiveTimerDigits.className = 'font-chakra font-extrabold text-xl text-gray-400 leading-none';
    }
  }
  requestAnimationFrame(tickAdminQuizGameTimer);
}
requestAnimationFrame(tickAdminQuizGameTimer);

// ============================================================
// SISTEMA DE MÚSICA, PLAYLISTS Y NOTIFICACIONES EN EL STREAM
// ============================================================
const DEFAULT_MUSIC_COVER = '/assets/music-default-cover.svg';

const adminMusicAudio = document.getElementById('admin-music-audio');
const musicLiveStatusPill = document.getElementById('music-live-status-pill');
const btnMusicTriggerHud = document.getElementById('btn-music-trigger-hud');
const btnMusicHideHud = document.getElementById('btn-music-hide-hud');

const musicPlayerCover = document.getElementById('music-player-cover');
const musicPlayerEqOverlay = document.getElementById('music-player-eq-overlay');
const musicPlayerPlaylistBadge = document.getElementById('music-player-playlist-badge');
const musicPlayerTrackIndex = document.getElementById('music-player-track-index');
const musicPlayerTitle = document.getElementById('music-player-title');
const musicPlayerArtist = document.getElementById('music-player-artist');
const musicPlayerAlbum = document.getElementById('music-player-album');

const btnMusicShuffle = document.getElementById('btn-music-shuffle');
const textMusicShuffle = document.getElementById('text-music-shuffle');
const btnMusicPrev = document.getElementById('btn-music-prev');
const btnMusicPlayPause = document.getElementById('btn-music-play-pause');
const iconMusicPlayPause = document.getElementById('icon-music-play-pause');
const textMusicPlayPause = document.getElementById('text-music-play-pause');
const btnMusicStop = document.getElementById('btn-music-stop');
const btnMusicNext = document.getElementById('btn-music-next');
const btnMusicLoop = document.getElementById('btn-music-loop');
const iconMusicLoop = document.getElementById('icon-music-loop');
const textMusicLoop = document.getElementById('text-music-loop');

const musicTimeCurrent = document.getElementById('music-time-current');
const musicSeekSlider = document.getElementById('music-seek-slider');
const musicTimeTotal = document.getElementById('music-time-total');

const btnMusicAutoplay = document.getElementById('btn-music-autoplay');
const textMusicAutoplay = document.getElementById('text-music-autoplay');
const btnMusicAutoNotify = document.getElementById('btn-music-auto-notify');
const textMusicAutoNotify = document.getElementById('text-music-auto-notify');
const btnMusicLoadingMiniHud = document.getElementById('btn-music-loading-mini-hud');
const textMusicLoadingMiniHud = document.getElementById('text-music-loading-mini-hud');
const btnCfgLoadingMiniHud = document.getElementById('btn-cfg-loading-mini-hud');
const textCfgLoadingMiniHud = document.getElementById('text-cfg-loading-mini-hud');
const cfgLoadingMiniHudBadge = document.getElementById('cfg-loading-mini-hud-badge');

const btnMusicMute = document.getElementById('btn-music-mute');
const iconMusicVolume = document.getElementById('icon-music-volume');
const labelMusicVolume = document.getElementById('label-music-volume');
const musicVolumeSlider = document.getElementById('music-volume-slider');
const btnMusicLocalMonitor = document.getElementById('btn-music-local-monitor');
const textMusicLocalMonitor = document.getElementById('text-music-local-monitor');
const selectMusicNotifyDuration = document.getElementById('select-music-notify-duration');

const selectActivePlaylist = document.getElementById('select-active-playlist');
const btnMusicPlayPlaylist = document.getElementById('btn-music-play-playlist');
const btnOpenNewPlaylist = document.getElementById('btn-open-new-playlist');
const btnDeleteActivePlaylist = document.getElementById('btn-delete-active-playlist');
const newPlaylistBox = document.getElementById('new-playlist-box');
const btnCancelNewPlaylist = document.getElementById('btn-cancel-new-playlist');
const inputNewPlaylistName = document.getElementById('input-new-playlist-name');
const btnConfirmCreatePlaylist = document.getElementById('btn-confirm-create-playlist');
const musicPlaylistHeading = document.getElementById('music-playlist-heading');
const musicPlaylistCountBadge = document.getElementById('music-playlist-count-badge');
const musicPlaylistTracksList = document.getElementById('music-playlist-tracks-list');

const inputMusicFiles = document.getElementById('input-music-files');
const musicFileSelectedLabel = document.getElementById('music-file-selected-label');
const inputMusicTitle = document.getElementById('input-music-title');
const inputMusicArtist = document.getElementById('input-music-artist');
const musicUploadCoverPreview = document.getElementById('music-upload-cover-preview');
const musicCoverStatusTag = document.getElementById('music-cover-status-tag');
const inputMusicCoverFile = document.getElementById('input-music-cover-file');
const btnMusicClearCover = document.getElementById('btn-music-clear-cover');
const selectUploadTargetPlaylist = document.getElementById('select-upload-target-playlist');
const musicUploadProgressBox = document.getElementById('music-upload-progress-box');
const musicUploadStatusText = document.getElementById('music-upload-status-text');
const musicUploadPercent = document.getElementById('music-upload-percent');
const musicUploadBar = document.getElementById('music-upload-bar');
const btnSubmitMusicUpload = document.getElementById('btn-submit-music-upload');

const musicHudPreviewCover = document.getElementById('music-hud-preview-cover');
const musicHudPreviewTitle = document.getElementById('music-hud-preview-title');
const musicHudPreviewArtist = document.getElementById('music-hud-preview-artist');
const musicHudPreviewStatusBadge = document.getElementById('music-hud-preview-status-badge');
const musicHudPreviewBox = document.getElementById('music-hud-preview-box');

const musicHudStreamStatusPill = document.getElementById('music-hud-stream-status-pill');
const musicHudStreamStatusDot = document.getElementById('music-hud-stream-status-dot');
const musicHudStreamStatusText = document.getElementById('music-hud-stream-status-text');
const textMusicTriggerHud = document.getElementById('text-music-trigger-hud');
const textMusicHideHud = document.getElementById('text-music-hide-hud');

// Elementos del Convertidor YouTube a MP3 (Video Individual y Playlist Completa)
const inputMusicYoutubeUrl = document.getElementById('input-music-youtube-url');
const btnMusicYoutubePaste = document.getElementById('btn-music-youtube-paste');
const btnMusicYoutubeAnalyze = document.getElementById('btn-music-youtube-analyze');
const musicYoutubePreviewLoading = document.getElementById('music-youtube-preview-loading');
const musicYoutubePlaylistWarning = document.getElementById('music-youtube-playlist-warning');
const musicYoutubePreviewCard = document.getElementById('music-youtube-preview-card');
const musicYoutubePreviewThumb = document.getElementById('music-youtube-preview-thumb');
const musicYoutubePreviewTitle = document.getElementById('music-youtube-preview-title');
const musicYoutubePreviewArtist = document.getElementById('music-youtube-preview-artist');
const musicYoutubePlaylistCard = document.getElementById('music-youtube-playlist-card');
const musicYoutubePlaylistThumb = document.getElementById('music-youtube-playlist-thumb');
const musicYoutubePlaylistTitle = document.getElementById('music-youtube-playlist-title');
const musicYoutubePlaylistChannel = document.getElementById('music-youtube-playlist-channel');
const musicYoutubePlaylistCountBadge = document.getElementById('music-youtube-playlist-count-badge');
const btnYoutubePlOnlyVideo = document.getElementById('btn-youtube-pl-only-video');
const checkYoutubeCreateNewPlaylist = document.getElementById('check-youtube-create-new-playlist');
const inputYoutubeNewPlaylistName = document.getElementById('input-youtube-new-playlist-name');
const musicYoutubePlaylistSelectedCount = document.getElementById('music-youtube-playlist-selected-count');
const btnYoutubePlSelectAll = document.getElementById('btn-youtube-pl-select-all');
const btnYoutubePlSelectNone = document.getElementById('btn-youtube-pl-select-none');
const inputYoutubePlFilter = document.getElementById('input-youtube-pl-filter');
const musicYoutubePlaylistItems = document.getElementById('music-youtube-playlist-items');
const musicYoutubeSingleFields = document.getElementById('music-youtube-single-fields');
const musicYoutubeTargetPlaylistRow = document.getElementById('music-youtube-target-playlist-row');
const inputMusicYoutubeTitle = document.getElementById('input-music-youtube-title');
const inputMusicYoutubeArtist = document.getElementById('input-music-youtube-artist');
const selectYoutubeTargetPlaylist = document.getElementById('select-youtube-target-playlist');
const musicYoutubeStatusBox = document.getElementById('music-youtube-status-box');
const musicYoutubeStatusText = document.getElementById('music-youtube-status-text');
const musicYoutubeStatusCounter = document.getElementById('music-youtube-status-counter');
const btnCancelYoutubeBatch = document.getElementById('btn-cancel-youtube-batch');
const musicYoutubeProgressBar = document.getElementById('music-youtube-progress-bar');
const btnSubmitMusicYoutube = document.getElementById('btn-submit-music-youtube');
const textSubmitMusicYoutube = document.getElementById('text-submit-music-youtube');

const modalEditMusicTrack = document.getElementById('modal-edit-music-track');
const btnCloseEditMusicModal = document.getElementById('btn-close-edit-music-modal');
const btnCancelEditMusicModal = document.getElementById('btn-cancel-edit-music-modal');
const btnSaveEditMusicModal = document.getElementById('btn-save-edit-music-modal');
const editMusicTrackId = document.getElementById('edit-music-track-id');
const editMusicTrackTitle = document.getElementById('edit-music-track-title');
const editMusicTrackArtist = document.getElementById('edit-music-track-artist');
const editMusicTrackCoverImg = document.getElementById('edit-music-track-cover-img');
const editMusicTrackCoverFile = document.getElementById('edit-music-track-cover-file');
const btnEditMusicResetCover = document.getElementById('btn-edit-music-reset-cover');

let musicLibraryData = {
  tracks: [],
  playlists: [
    {
      id: 'playlist-default',
      name: 'Playlist General Stream',
      trackIds: []
    }
  ]
};

let isUserSeekingMusic = false;
let pendingUploadCoverDataUrl = '';
let pendingEditCoverDataUrl = null;
let draggedPlaylistTrackIdx = null;
let silentProbedTrackDuration = 0;

function formatMusicDuration(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

// El Panel de Host es 100% silencioso (solo control, cero emisión de audio en el navegador del Host)
function applyAdminAudioVolume() {
  if (!adminMusicAudio) return;
  adminMusicAudio.muted = true;
  adminMusicAudio.volume = 0;
  if (!adminMusicAudio.paused) {
    try { adminMusicAudio.pause(); } catch (e) {}
  }
}

function getSilentMusicDurationSec() {
  const m = (currentLiveState && currentLiveState.music) || {};
  const trackDur = (m.currentTrack && Number(m.currentTrack.duration)) || 0;
  if (trackDur > 0) return trackDur;
  if (silentProbedTrackDuration > 0) return silentProbedTrackDuration;
  if (adminMusicAudio && Number.isFinite(adminMusicAudio.duration) && adminMusicAudio.duration > 0) {
    return adminMusicAudio.duration;
  }
  return 0;
}

function getSilentMusicCurrentTimeSec() {
  const m = (currentLiveState && currentLiveState.music) || {};
  if (!m.currentTrackId && !m.currentTrack) return 0;
  if (m.isPlaying && typeof m.startedAt === 'number' && m.startedAt > 0) {
    return Math.max(0, (Date.now() - m.startedAt) / 1000);
  }
  return typeof m.pausedAtOffset === 'number' && m.pausedAtOffset >= 0 ? m.pausedAtOffset : 0;
}

// ============================================================
// EXTRACTOR AUTOMÁTICO DE METADATOS ID3v2 (TÍTULO, ARTISTA Y PORTADA EMBEBIDA)
// ============================================================
function parseCleanFilenameMeta(filename) {
  const base = String(filename || '').replace(/\.[^/.]+$/, '').replace(/_/g, ' ').trim();
  const parts = base.split(/\s+-\s+/);
  if (parts.length >= 2) {
    return {
      artist: parts[0].trim(),
      title: parts.slice(1).join(' - ').trim()
    };
  }
  return {
    artist: '',
    title: base || 'Canción Sin Título'
  };
}

function decodeId3String(bytes, encodingByte) {
  if (!bytes || bytes.length === 0) return '';
  try {
    let decoder;
    if (encodingByte === 1 || encodingByte === 2) {
      decoder = new TextDecoder(encodingByte === 2 ? 'utf-16be' : 'utf-16');
    } else if (encodingByte === 3) {
      decoder = new TextDecoder('utf-8');
    } else {
      decoder = new TextDecoder('iso-8859-1');
    }
    return decoder.decode(bytes).replace(/\0/g, '').trim();
  } catch (e) {
    return '';
  }
}

function resizeImageBlobToCoverDataUrl(blob, maxSize = 320) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const side = Math.min(maxSize, Math.max(img.width, img.height) || maxSize);
        canvas.width = side;
        canvas.height = side;
        const ctx = canvas.getContext('2d');
        // Recorte cuadrado centrado (crop center)
        const minDim = Math.min(img.width, img.height);
        const sx = (img.width - minDim) / 2;
        const sy = (img.height - minDim) / 2;
        ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, side, side);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
        URL.revokeObjectURL(url);
        resolve(dataUrl);
      } catch (e) {
        URL.revokeObjectURL(url);
        resolve('');
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve('');
    };
    img.src = url;
  });
}

function removeId3UnsyncBytes(u8) {
  if (!u8 || u8.length < 2) return u8;
  const out = [];
  for (let i = 0; i < u8.length; i++) {
    out.push(u8[i]);
    if (u8[i] === 0xff && i + 1 < u8.length && u8[i + 1] === 0x00) {
      i++;
    }
  }
  return new Uint8Array(out);
}

function findEmbeddedImageInBytes(u8) {
  if (!u8 || u8.length < 16) return null;
  const maxScan = Math.min(u8.length - 8, 512);
  for (let i = 0; i < maxScan; i++) {
    // JPEG (FF D8 FF)
    if (u8[i] === 0xff && u8[i + 1] === 0xd8 && u8[i + 2] === 0xff) {
      return { bytes: u8.subarray(i), mime: 'image/jpeg' };
    }
    // PNG (89 50 4E 47)
    if (u8[i] === 0x89 && u8[i + 1] === 0x50 && u8[i + 2] === 0x4e && u8[i + 3] === 0x47) {
      return { bytes: u8.subarray(i), mime: 'image/png' };
    }
    // WebP (RIFF....WEBP)
    if (
      u8[i] === 0x52 && u8[i + 1] === 0x49 && u8[i + 2] === 0x46 && u8[i + 3] === 0x46 &&
      i + 12 <= u8.length &&
      u8[i + 8] === 0x57 && u8[i + 9] === 0x45 && u8[i + 10] === 0x42 && u8[i + 11] === 0x50
    ) {
      return { bytes: u8.subarray(i), mime: 'image/webp' };
    }
  }
  return null;
}

function findAsciiSeqInBytes(u8, asciiStr, startOffset = 0) {
  const len = asciiStr.length;
  const max = u8.length - len;
  for (let i = startOffset; i <= max; i++) {
    let ok = true;
    for (let j = 0; j < len; j++) {
      if (u8[i + j] !== asciiStr.charCodeAt(j)) {
        ok = false;
        break;
      }
    }
    if (ok) return i;
  }
  return -1;
}

async function extractAudioMetadataFromFile(file) {
  const fallback = parseCleanFilenameMeta(file.name);
  const meta = {
    title: fallback.title,
    artist: fallback.artist || 'Artista Desconocido',
    album: '',
    duration: 0,
    coverDataUrl: ''
  };

  // 1. Medir duración real con elemento Audio temporal
  try {
    const durationPromise = new Promise((resolve) => {
      const tempAudio = new Audio();
      const objUrl = URL.createObjectURL(file);
      const finish = (dur) => {
        URL.revokeObjectURL(objUrl);
        resolve(Number.isFinite(dur) && dur > 0 ? Math.round(dur) : 0);
      };
      const timer = setTimeout(() => finish(0), 2500);
      tempAudio.addEventListener('loadedmetadata', () => {
        clearTimeout(timer);
        finish(tempAudio.duration);
      }, { once: true });
      tempAudio.addEventListener('error', () => {
        clearTimeout(timer);
        finish(0);
      }, { once: true });
      tempAudio.src = objUrl;
    });
    meta.duration = await durationPromise;
  } catch (e) {}

  // 2. Leer cabecera ID3v2 completa según el tamaño real del tag (soporta portadas grandes de varios MB)
  try {
    const headerBuf = await file.slice(0, Math.min(file.size, 16)).arrayBuffer();
    const hBytes = new Uint8Array(headerBuf);
    let bytesToRead = Math.min(file.size, 3 * 1024 * 1024);
    if (hBytes.length >= 10 && hBytes[0] === 0x49 && hBytes[1] === 0x44 && hBytes[2] === 0x33) {
      const tagSize = ((hBytes[6] & 0x7f) << 21) | ((hBytes[7] & 0x7f) << 14) | ((hBytes[8] & 0x7f) << 7) | (hBytes[9] & 0x7f);
      bytesToRead = Math.min(file.size, Math.max(2 * 1024 * 1024, Math.min(15 * 1024 * 1024, 10 + tagSize + 64)));
    }

    const slice = file.slice(0, bytesToRead);
    const buf = await slice.arrayBuffer();
    const bytes = new Uint8Array(buf);

    if (bytes.length > 10 && bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) {
      const version = bytes[3]; // 2 = ID3v2.2, 3 = ID3v2.3, 4 = ID3v2.4
      const globalUnsync = !!(bytes[5] & 0x80);
      const tagSize = ((bytes[6] & 0x7f) << 21) | ((bytes[7] & 0x7f) << 14) | ((bytes[8] & 0x7f) << 7) | (bytes[9] & 0x7f);
      const limit = Math.min(bytes.length, 10 + tagSize);

      // Recorrido estándar de frames para título, artista, álbum y portada
      let offset = 10;
      const headerLen = version === 2 ? 6 : 10;

      while (offset + headerLen <= limit) {
        const frameId = version === 2
          ? String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2])
          : String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);

        if (version === 2 ? !/^[A-Z0-9]{3}$/.test(frameId) : !/^[A-Z0-9]{4}$/.test(frameId)) {
          break;
        }

        let frameSize = 0;
        if (version === 2) {
          frameSize = (bytes[offset + 3] << 16) | (bytes[offset + 4] << 8) | bytes[offset + 5];
        } else if (version === 4) {
          const sizeSync = ((bytes[offset + 4] & 0x7f) << 21) | ((bytes[offset + 5] & 0x7f) << 14) | ((bytes[offset + 6] & 0x7f) << 7) | (bytes[offset + 7] & 0x7f);
          const sizeStd = ((bytes[offset + 4] << 24) >>> 0) + (bytes[offset + 5] << 16) + (bytes[offset + 6] << 8) + bytes[offset + 7];
          const nextOffSync = offset + 10 + sizeSync;
          const nextLooksValidSync = nextOffSync + 4 <= limit && /^[A-Z0-9]{4}$/.test(String.fromCharCode(bytes[nextOffSync], bytes[nextOffSync + 1], bytes[nextOffSync + 2], bytes[nextOffSync + 3]));
          frameSize = (nextLooksValidSync || offset + 10 + sizeStd > limit) ? sizeSync : sizeStd;
        } else {
          frameSize = ((bytes[offset + 4] << 24) >>> 0) + (bytes[offset + 5] << 16) + (bytes[offset + 6] << 8) + bytes[offset + 7];
        }

        if (frameSize <= 0 || offset + headerLen + frameSize > bytes.length) break;

        const frameUnsync = globalUnsync || (version >= 3 && !!(bytes[offset + 9] & 0x02));
        let content = bytes.subarray(offset + headerLen, offset + headerLen + frameSize);
        if (frameUnsync) content = removeId3UnsyncBytes(content);

        if ((frameId === 'TIT2' || frameId === 'TT2') && content.length > 1) {
          const val = decodeId3String(content.subarray(1), content[0]);
          if (val) meta.title = val;
        } else if ((frameId === 'TPE1' || frameId === 'TP1') && content.length > 1) {
          const val = decodeId3String(content.subarray(1), content[0]);
          if (val) meta.artist = val;
        } else if ((frameId === 'TALB' || frameId === 'TAL') && content.length > 1) {
          const val = decodeId3String(content.subarray(1), content[0]);
          if (val) meta.album = val;
        } else if ((frameId === 'APIC' || frameId === 'PIC') && content.length > 16 && !meta.coverDataUrl) {
          let imgFound = findEmbeddedImageInBytes(content);
          if (!imgFound) {
            imgFound = findEmbeddedImageInBytes(removeId3UnsyncBytes(content));
          }
          if (imgFound) {
            const blob = new Blob([imgFound.bytes], { type: imgFound.mime });
            meta.coverDataUrl = await resizeImageBlobToCoverDataUrl(blob, 320);
          }
        }

        offset += headerLen + frameSize;
      }

      // Respaldo directo: si el recorrido secuencial se interrumpió antes de llegar a APIC/PIC, buscar la firma "APIC" directamente
      if (!meta.coverDataUrl) {
        const tagSlice = bytes.subarray(0, limit);
        let searchAt = 10;
        while (searchAt < tagSlice.length - 20 && !meta.coverDataUrl) {
          const apicPos = findAsciiSeqInBytes(tagSlice, 'APIC', searchAt);
          if (apicPos === -1 || apicPos + 14 >= tagSlice.length) break;

          const sizeStd = ((tagSlice[apicPos + 4] << 24) >>> 0) + (tagSlice[apicPos + 5] << 16) + (tagSlice[apicPos + 6] << 8) + tagSlice[apicPos + 7];
          const sizeSync = ((tagSlice[apicPos + 4] & 0x7f) << 21) | ((tagSlice[apicPos + 5] & 0x7f) << 14) | ((tagSlice[apicPos + 6] & 0x7f) << 7) | (tagSlice[apicPos + 7] & 0x7f);
          const chosenEnd = (apicPos + 10 + sizeStd <= tagSlice.length && sizeStd > 32)
            ? apicPos + 10 + sizeStd
            : Math.min(tagSlice.length, apicPos + 10 + Math.max(sizeSync, 512000));

          const rawPayload = tagSlice.subarray(apicPos + 10, chosenEnd);
          let imgFound = findEmbeddedImageInBytes(rawPayload) || findEmbeddedImageInBytes(removeId3UnsyncBytes(rawPayload));
          if (imgFound && imgFound.bytes.length > 64) {
            const blob = new Blob([imgFound.bytes], { type: imgFound.mime });
            meta.coverDataUrl = await resizeImageBlobToCoverDataUrl(blob, 320);
            break;
          }
          searchAt = apicPos + 4;
        }
      }
    }
  } catch (e) {
    console.warn('No se pudo extraer ID3v2:', e);
  }

  return meta;
}

// ============================================================
// EVENTOS DE SUBIDA DE ARCHIVOS DE MÚSICA Y PORTADA
// ============================================================
if (inputMusicFiles) {
  inputMusicFiles.addEventListener('change', async () => {
    const files = Array.from(inputMusicFiles.files || []);
    if (files.length === 0) return;

    if (files.length === 1) {
      const f = files[0];
      if (musicFileSelectedLabel) {
        musicFileSelectedLabel.textContent = `🎵 Seleccionado: ${f.name}`;
      }
      // Si no hay un archivo de portada manual seleccionado en el input de imagen, reiniciar antes de extraer del MP3
      if (!inputMusicCoverFile || !inputMusicCoverFile.files || inputMusicCoverFile.files.length === 0) {
        pendingUploadCoverDataUrl = '';
        if (musicUploadCoverPreview) musicUploadCoverPreview.src = DEFAULT_MUSIC_COVER;
        if (musicCoverStatusTag) {
          musicCoverStatusTag.textContent = 'Predeterminada';
          musicCoverStatusTag.className = 'text-[10px] font-mono text-gray-400';
        }
        if (btnMusicClearCover) btnMusicClearCover.classList.add('hidden');
      }
      const meta = await extractAudioMetadataFromFile(f);
      if (inputMusicTitle) inputMusicTitle.value = meta.title;
      if (inputMusicArtist) inputMusicArtist.value = meta.artist;
      if (meta.coverDataUrl) {
        pendingUploadCoverDataUrl = meta.coverDataUrl;
        if (musicUploadCoverPreview) musicUploadCoverPreview.src = meta.coverDataUrl;
        if (musicCoverStatusTag) {
          musicCoverStatusTag.textContent = '✓ Portada detectada en el MP3';
          musicCoverStatusTag.className = 'text-[10px] font-mono text-cyber-green font-bold';
        }
        if (btnMusicClearCover) btnMusicClearCover.classList.remove('hidden');
      }
    } else {
      if (musicFileSelectedLabel) {
        musicFileSelectedLabel.textContent = `🎶 ${files.length} archivos de música seleccionados para subir en lote`;
      }
      if (inputMusicTitle) inputMusicTitle.value = ` (${files.length} canciones - se autodetectará cada nombre)`;
      if (inputMusicArtist) inputMusicArtist.value = '';
    }
  });
}

if (inputMusicCoverFile) {
  inputMusicCoverFile.addEventListener('change', async () => {
    const file = inputMusicCoverFile.files && inputMusicCoverFile.files[0];
    if (!file) return;
    const dataUrl = await resizeImageBlobToCoverDataUrl(file, 320);
    if (dataUrl) {
      pendingUploadCoverDataUrl = dataUrl;
      if (musicUploadCoverPreview) musicUploadCoverPreview.src = dataUrl;
      if (musicCoverStatusTag) {
        musicCoverStatusTag.textContent = 'Portada personalizada';
        musicCoverStatusTag.className = 'text-[10px] font-mono text-cyber-green font-bold';
      }
      if (btnMusicClearCover) btnMusicClearCover.classList.remove('hidden');
    }
  });
}

if (btnMusicClearCover) {
  btnMusicClearCover.addEventListener('click', () => {
    pendingUploadCoverDataUrl = '';
    if (inputMusicCoverFile) inputMusicCoverFile.value = '';
    if (musicUploadCoverPreview) musicUploadCoverPreview.src = DEFAULT_MUSIC_COVER;
    if (musicCoverStatusTag) {
      musicCoverStatusTag.textContent = 'Predeterminada';
      musicCoverStatusTag.className = 'text-[10px] font-mono text-gray-400';
    }
    btnMusicClearCover.classList.add('hidden');
  });
}

async function uploadCoverDataUrlToServer(dataUrl) {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) return '';
  try {
    const res = await fetch('/api/music/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dataUrl,
        filename: 'album-cover.jpg',
        kind: 'cover'
      })
    });
    const json = await res.json();
    return (json && json.url) ? json.url : '';
  } catch (e) {
    console.warn('Error subiendo portada:', e);
    return '';
  }
}

async function uploadAudioFileBinaryToServer(file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/music/upload-file', true);
    xhr.setRequestHeader('x-filename', encodeURIComponent(file.name || 'track.mp3'));
    xhr.setRequestHeader('x-mime-type', file.type || 'audio/mpeg');
    xhr.setRequestHeader('x-upload-kind', 'audio');

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && typeof onProgress === 'function') {
        const pct = Math.round((evt.loaded / evt.total) * 100);
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300 && data.url) {
          resolve(data);
        } else {
          reject(new Error(data.error || 'Error al subir archivo'));
        }
      } catch (e) {
        reject(e);
      }
    };

    xhr.onerror = () => reject(new Error('Error de red al subir archivo'));
    xhr.send(file);
  });
}

if (btnSubmitMusicUpload) {
  btnSubmitMusicUpload.addEventListener('click', async () => {
    const files = Array.from((inputMusicFiles && inputMusicFiles.files) || []);
    if (files.length === 0) {
      showToast('⚠️ Selecciona al menos un archivo de audio (.mp3, .wav, .ogg, .m4a)', 'error');
      return;
    }

    const targetPlaylistId = (selectUploadTargetPlaylist && selectUploadTargetPlaylist.value)
      || (selectActivePlaylist && selectActivePlaylist.value)
      || 'playlist-default';

    btnSubmitMusicUpload.disabled = true;
    if (musicUploadProgressBox) musicUploadProgressBox.classList.remove('hidden');

    let uploadedCount = 0;

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const meta = await extractAudioMetadataFromFile(file);

        let finalTitle = meta.title;
        let finalArtist = meta.artist || 'Artista Desconocido';
        let coverDataUrlToUse = meta.coverDataUrl || '';

        if (files.length === 1) {
          const typedTitle = inputMusicTitle ? inputMusicTitle.value.trim() : '';
          const typedArtist = inputMusicArtist ? inputMusicArtist.value.trim() : '';
          if (typedTitle) finalTitle = typedTitle;
          if (typedArtist) finalArtist = typedArtist;
          if (pendingUploadCoverDataUrl) coverDataUrlToUse = pendingUploadCoverDataUrl;
        } else {
          const typedArtist = inputMusicArtist ? inputMusicArtist.value.trim() : '';
          if (typedArtist) finalArtist = typedArtist;
          if (!coverDataUrlToUse && pendingUploadCoverDataUrl) {
            coverDataUrlToUse = pendingUploadCoverDataUrl;
          }
        }

        if (musicUploadStatusText) {
          musicUploadStatusText.textContent = `Subiendo (${i + 1}/${files.length}): ${finalTitle}...`;
        }

        // 1. Subir portada si el cliente extrajo o seleccionó imagen de álbum
        let coverUrl = '';
        if (coverDataUrlToUse) {
          coverUrl = await uploadCoverDataUrlToServer(coverDataUrlToUse);
        }

        // 2. Subir archivo de audio binario con progreso (el servidor también extrae la portada del MP3 si tiene)
        const uploadedAudio = await uploadAudioFileBinaryToServer(file, (pct) => {
          if (musicUploadPercent) musicUploadPercent.textContent = `${pct}%`;
          if (musicUploadBar) musicUploadBar.style.width = `${pct}%`;
        });

        if (!coverUrl && uploadedAudio && uploadedAudio.extractedCoverUrl) {
          coverUrl = uploadedAudio.extractedCoverUrl;
        }

        // 3. Registrar la canción en el servidor y agregarla a la playlist
        await new Promise((resolve) => {
          socket.emit('music-add-track', {
            title: finalTitle,
            artist: finalArtist,
            album: meta.album || '',
            duration: meta.duration || 0,
            url: uploadedAudio.url,
            coverUrl: coverUrl || '',
            filename: file.name,
            playlistId: targetPlaylistId
          }, () => resolve());
        });

        uploadedCount++;
      }

      // Limpiar formulario tras finalizar
      if (inputMusicFiles) inputMusicFiles.value = '';
      if (inputMusicTitle) inputMusicTitle.value = '';
      if (inputMusicArtist) inputMusicArtist.value = '';
      if (musicFileSelectedLabel) {
        musicFileSelectedLabel.textContent = 'Haz clic para elegir archivos de audio (.MP3, .WAV, .OGG, .M4A)';
      }
      if (btnMusicClearCover) btnMusicClearCover.click();

      showToast(`✅ ${uploadedCount === 1 ? 'Canción subida y agregada a la playlist' : `${uploadedCount} canciones subidas a la playlist`}`);
    } catch (err) {
      console.error('Error subiendo música:', err);
      showToast(`❌ Error al subir: ${err.message || 'Verifica el archivo'}`, 'error');
    } finally {
      btnSubmitMusicUpload.disabled = false;
      setTimeout(() => {
        if (musicUploadProgressBox) musicUploadProgressBox.classList.add('hidden');
        if (musicUploadBar) musicUploadBar.style.width = '0%';
      }, 900);
    }
  });
}

// ============================================================
// CONVERTIDOR DE YOUTUBE A MP3 (VIDEO INDIVIDUAL O PLAYLIST COMPLETA)
// ============================================================
let youtubePreviewDebounceTimer = null;
let lastPreviewedYoutubeUrl = '';
let activeYoutubePreviewPromise = null;
let activeYoutubePreviewKey = '';
let youtubePreviewRequestSeq = 0;
let detectedYoutubePlaylist = null;
let isYoutubeBatchDownloading = false;
let youtubeBatchCancelled = false;

function isValidYouTubeInput(url) {
  const s = String(url || '').trim();
  if (!s) return false;
  return s.includes('youtube.com')
    || s.includes('youtu.be')
    || /^[a-zA-Z0-9_-]{11}$/.test(s)
    || /^(?:PL|UU|FL|LP|OLAK5uy_|RD)[a-zA-Z0-9_-]{4,}$/.test(s);
}

function hasYouTubePlaylistHint(url) {
  const s = String(url || '').trim();
  return /[?&]list=[a-zA-Z0-9_-]{2,}/.test(s)
    || /^(?:PL|UU|FL|LP|OLAK5uy_|RD)[a-zA-Z0-9_-]{4,}$/.test(s);
}

function setYoutubePlaylistWarning(msg) {
  if (!musicYoutubePlaylistWarning) return;
  const text = String(msg || '').trim();
  if (!text) {
    musicYoutubePlaylistWarning.textContent = '';
    musicYoutubePlaylistWarning.classList.add('hidden');
  } else {
    musicYoutubePlaylistWarning.textContent = `⚠️ ${text}`;
    musicYoutubePlaylistWarning.classList.remove('hidden');
  }
}

function formatTrackDurationMini(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  if (!s) return '';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

function setYoutubePreviewLoadingVisible(visible) {
  if (!musicYoutubePreviewLoading) return;
  musicYoutubePreviewLoading.classList.toggle('hidden', !visible);
  musicYoutubePreviewLoading.classList.toggle('flex', visible);
}

function setYoutubeSinglePreviewVisible(visible) {
  if (!musicYoutubePreviewCard) return;
  musicYoutubePreviewCard.classList.toggle('hidden', !visible);
  musicYoutubePreviewCard.classList.toggle('flex', visible);
}

function syncYoutubePlaylistTargetUi() {
  const isPlaylistMode = Boolean(detectedYoutubePlaylist && Array.isArray(detectedYoutubePlaylist.items) && detectedYoutubePlaylist.items.length > 0);
  const createNew = Boolean(isPlaylistMode && checkYoutubeCreateNewPlaylist && checkYoutubeCreateNewPlaylist.checked);

  if (musicYoutubeSingleFields) {
    musicYoutubeSingleFields.classList.toggle('hidden', isPlaylistMode);
  }
  if (inputYoutubeNewPlaylistName) {
    inputYoutubeNewPlaylistName.classList.toggle('hidden', !createNew);
  }
  if (musicYoutubeTargetPlaylistRow) {
    musicYoutubeTargetPlaylistRow.classList.toggle('opacity-45', createNew);
    musicYoutubeTargetPlaylistRow.classList.toggle('pointer-events-none', createNew);
  }
  updateYoutubePlaylistSelectionSummary();
}

function updateYoutubePlaylistSelectionSummary() {
  if (!detectedYoutubePlaylist || !Array.isArray(detectedYoutubePlaylist.items)) {
    if (textSubmitMusicYoutube && !isYoutubeBatchDownloading) {
      textSubmitMusicYoutube.textContent = 'DESCARGAR MP3 DE YOUTUBE Y AGREGAR A PLAYLIST';
    }
    return;
  }

  const total = detectedYoutubePlaylist.items.length;
  const selectedCount = detectedYoutubePlaylist.items.filter(it => it.selected !== false).length;
  const createNew = Boolean(checkYoutubeCreateNewPlaylist && checkYoutubeCreateNewPlaylist.checked);

  if (musicYoutubePlaylistSelectedCount) {
    musicYoutubePlaylistSelectedCount.textContent = `${selectedCount} de ${total} tema${total === 1 ? '' : 's'} seleccionado${selectedCount === 1 ? '' : 's'}`;
  }
  if (textSubmitMusicYoutube && !isYoutubeBatchDownloading) {
    if (selectedCount === 0) {
      textSubmitMusicYoutube.textContent = 'SELECCIONA AL MENOS 1 TEMA PARA DESCARGAR';
    } else if (createNew) {
      textSubmitMusicYoutube.textContent = `CREAR PLAYLIST Y DESCARGAR (${selectedCount} ${selectedCount === 1 ? 'TEMA' : 'TEMAS'})`;
    } else {
      textSubmitMusicYoutube.textContent = `DESCARGAR PLAYLIST COMPLETA (${selectedCount} ${selectedCount === 1 ? 'TEMA' : 'TEMAS'})`;
    }
  }
}

function applyYoutubePlaylistFilter() {
  if (!musicYoutubePlaylistItems) return;
  const query = String((inputYoutubePlFilter && inputYoutubePlFilter.value) || '').trim().toLowerCase();
  musicYoutubePlaylistItems.querySelectorAll('[data-yt-row]').forEach((row) => {
    if (!query) {
      row.classList.remove('hidden');
      return;
    }
    const haystack = (row.getAttribute('data-yt-search') || '').toLowerCase();
    row.classList.toggle('hidden', !haystack.includes(query));
  });
}

function setYoutubePlaylistRowStatus(videoId, state, label, titleHint = '') {
  if (!musicYoutubePlaylistItems) return;
  const badge = musicYoutubePlaylistItems.querySelector(`[data-yt-status="${videoId}"]`);
  const row = musicYoutubePlaylistItems.querySelector(`[data-yt-row="${videoId}"]`);
  if (!badge) return;

  badge.textContent = label;
  badge.title = titleHint || label;

  if (state === 'downloading') {
    badge.className = 'px-1.5 py-0.5 rounded bg-amber-500/25 border border-amber-400/60 text-amber-300 text-[9px] font-mono font-bold uppercase shrink-0 animate-pulse';
    if (row) {
      row.classList.add('border-amber-400/70', 'bg-amber-500/10');
      row.classList.remove('border-cyber-border/70');
      row.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  } else if (state === 'done') {
    badge.className = 'px-1.5 py-0.5 rounded bg-cyber-green/20 border border-cyber-green/50 text-cyber-green text-[9px] font-mono font-bold uppercase shrink-0';
    if (row) {
      row.classList.remove('border-amber-400/70', 'bg-amber-500/10');
      row.classList.add('border-cyber-green/40', 'bg-cyber-green/5');
    }
  } else if (state === 'reused') {
    badge.className = 'px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/50 text-cyan-300 text-[9px] font-mono font-bold uppercase shrink-0';
    if (row) {
      row.classList.remove('border-amber-400/70', 'bg-amber-500/10');
      row.classList.add('border-cyan-400/40', 'bg-cyan-500/5');
    }
  } else if (state === 'error') {
    badge.className = 'px-1.5 py-0.5 rounded bg-red-500/20 border border-red-500/50 text-red-300 text-[9px] font-mono font-bold uppercase shrink-0';
    if (row) {
      row.classList.remove('border-amber-400/70', 'bg-amber-500/10');
      row.classList.add('border-red-500/40', 'bg-red-500/5');
    }
  } else {
    badge.className = 'px-1.5 py-0.5 rounded bg-white/5 border border-cyber-border text-gray-400 text-[9px] font-mono font-bold uppercase shrink-0';
  }
}

function renderYoutubePlaylistPreview(plInfo) {
  detectedYoutubePlaylist = {
    ...plInfo,
    items: (plInfo.items || []).map(item => ({ ...item, selected: true }))
  };

  setYoutubePlaylistWarning('');
  setYoutubeSinglePreviewVisible(false);
  if (musicYoutubePlaylistCard) musicYoutubePlaylistCard.classList.remove('hidden');

  if (btnYoutubePlOnlyVideo) {
    btnYoutubePlOnlyVideo.classList.toggle('hidden', !plInfo.videoId);
  }
  if (musicYoutubePlaylistThumb) {
    musicYoutubePlaylistThumb.src = plInfo.thumbnailUrl || DEFAULT_MUSIC_COVER;
    musicYoutubePlaylistThumb.onerror = () => { musicYoutubePlaylistThumb.src = DEFAULT_MUSIC_COVER; };
  }
  if (musicYoutubePlaylistTitle) {
    musicYoutubePlaylistTitle.textContent = plInfo.playlistTitle || 'Playlist de YouTube';
  }
  if (musicYoutubePlaylistChannel) {
    musicYoutubePlaylistChannel.textContent = plInfo.channelTitle ? `Canal: ${plInfo.channelTitle}` : 'Playlist pública de YouTube';
  }
  if (musicYoutubePlaylistCountBadge) {
    musicYoutubePlaylistCountBadge.textContent = `${detectedYoutubePlaylist.items.length} TEMAS`;
  }
  if (inputYoutubeNewPlaylistName) {
    inputYoutubeNewPlaylistName.value = plInfo.playlistTitle || 'Playlist YouTube';
  }
  if (inputYoutubePlFilter) {
    inputYoutubePlFilter.value = '';
  }

  if (musicYoutubePlaylistItems) {
    musicYoutubePlaylistItems.innerHTML = '';
    const fragment = document.createDocumentFragment();
    detectedYoutubePlaylist.items.forEach((item, idx) => {
      const row = document.createElement('label');
      row.setAttribute('data-yt-row', item.videoId);
      row.setAttribute('data-yt-search', `${item.title || ''} ${item.artist || ''} ${item.rawTitle || ''}`);
      row.className = 'flex items-center gap-2 p-2 rounded-lg bg-cyber-dark/80 border border-cyber-border/70 hover:border-cyber-green/50 transition-colors cursor-pointer';

      const durLabel = formatTrackDurationMini(item.duration);
      const initialBadgeText = item.alreadyInLibrary ? 'EN BIBLIOTECA' : 'PENDIENTE';
      const initialBadgeClass = item.alreadyInLibrary
        ? 'px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/40 text-cyan-300 text-[9px] font-mono font-bold uppercase shrink-0'
        : 'px-1.5 py-0.5 rounded bg-white/5 border border-cyber-border text-gray-400 text-[9px] font-mono font-bold uppercase shrink-0';

      row.innerHTML = `
        <input type="checkbox" class="yt-pl-item-check accent-[#00ff66] w-3.5 h-3.5 shrink-0 cursor-pointer" data-yt-vid="${item.videoId}" checked>
        <span class="text-[10px] font-mono text-gray-500 w-6 text-right shrink-0">${idx + 1}.</span>
        <img src="${item.thumbnailUrl || DEFAULT_MUSIC_COVER}" alt="" loading="lazy" class="w-8 h-8 rounded object-cover border border-cyber-border shrink-0 bg-black" onerror="this.src='${DEFAULT_MUSIC_COVER}'">
        <div class="min-w-0 flex-1">
          <p class="yt-pl-title text-xs font-rajdhani font-bold text-white truncate"></p>
          <p class="yt-pl-artist text-[10px] font-mono text-gray-400 truncate"></p>
        </div>
        ${durLabel ? `<span class="text-[10px] font-mono text-gray-400 shrink-0">${durLabel}</span>` : ''}
        <span data-yt-status="${item.videoId}" class="${initialBadgeClass}">${initialBadgeText}</span>
      `;

      const titleEl = row.querySelector('.yt-pl-title');
      const artistEl = row.querySelector('.yt-pl-artist');
      if (titleEl) titleEl.textContent = item.title || 'Canción de YouTube';
      if (artistEl) artistEl.textContent = item.artist || 'YouTube Music';

      const chk = row.querySelector('.yt-pl-item-check');
      if (chk) {
        chk.addEventListener('change', () => {
          item.selected = chk.checked;
          updateYoutubePlaylistSelectionSummary();
        });
      }

      fragment.appendChild(row);
    });
    musicYoutubePlaylistItems.appendChild(fragment);
  }

  syncYoutubePlaylistTargetUi();
}

function clearYoutubePlaylistPreview() {
  detectedYoutubePlaylist = null;
  if (musicYoutubePlaylistCard) musicYoutubePlaylistCard.classList.add('hidden');
  if (musicYoutubePlaylistItems) musicYoutubePlaylistItems.innerHTML = '';
  if (btnYoutubePlOnlyVideo) btnYoutubePlOnlyVideo.classList.add('hidden');
  if (inputYoutubePlFilter) inputYoutubePlFilter.value = '';
  syncYoutubePlaylistTargetUi();
}

if (checkYoutubeCreateNewPlaylist) {
  checkYoutubeCreateNewPlaylist.addEventListener('change', syncYoutubePlaylistTargetUi);
}

if (inputYoutubePlFilter) {
  inputYoutubePlFilter.addEventListener('input', applyYoutubePlaylistFilter);
}

if (btnYoutubePlOnlyVideo) {
  btnYoutubePlOnlyVideo.addEventListener('click', () => {
    if (isYoutubeBatchDownloading || !inputMusicYoutubeUrl) return;
    const rawUrl = inputMusicYoutubeUrl.value.trim();
    if (!rawUrl) return;
    fetchAndRenderYouTubePreview(rawUrl, { force: true, onlyVideo: true });
  });
}

if (btnYoutubePlSelectAll) {
  btnYoutubePlSelectAll.addEventListener('click', () => {
    if (!detectedYoutubePlaylist || isYoutubeBatchDownloading) return;
    detectedYoutubePlaylist.items.forEach(item => { item.selected = true; });
    if (musicYoutubePlaylistItems) {
      musicYoutubePlaylistItems.querySelectorAll('.yt-pl-item-check').forEach(cb => { cb.checked = true; });
    }
    updateYoutubePlaylistSelectionSummary();
  });
}

if (btnYoutubePlSelectNone) {
  btnYoutubePlSelectNone.addEventListener('click', () => {
    if (!detectedYoutubePlaylist || isYoutubeBatchDownloading) return;
    detectedYoutubePlaylist.items.forEach(item => { item.selected = false; });
    if (musicYoutubePlaylistItems) {
      musicYoutubePlaylistItems.querySelectorAll('.yt-pl-item-check').forEach(cb => { cb.checked = false; });
    }
    updateYoutubePlaylistSelectionSummary();
  });
}

if (btnCancelYoutubeBatch) {
  btnCancelYoutubeBatch.addEventListener('click', () => {
    if (!isYoutubeBatchDownloading) return;
    youtubeBatchCancelled = true;
    btnCancelYoutubeBatch.disabled = true;
    btnCancelYoutubeBatch.textContent = 'Cancelando...';
    showToast('⏹️ Cancelando descarga al terminar el tema actual...', 'error');
  });
}

async function fetchAndRenderYouTubePreview(rawUrl, options = {}) {
  const url = String(rawUrl || '').trim();
  const force = Boolean(options && options.force);
  const onlyVideo = Boolean(options && options.onlyVideo);
  const requestKey = `${url}::${onlyVideo ? 'video' : 'auto'}`;

  if (!isValidYouTubeInput(url)) {
    setYoutubePreviewLoadingVisible(false);
    setYoutubeSinglePreviewVisible(false);
    setYoutubePlaylistWarning('');
    clearYoutubePlaylistPreview();
    lastPreviewedYoutubeUrl = '';
    activeYoutubePreviewKey = '';
    activeYoutubePreviewPromise = null;
    return null;
  }

  // Si ya hay una consulta en vuelo para el MISMO enlace, esperar a que termine (evita caer en modo 1 tema!)
  if (!force && activeYoutubePreviewPromise && activeYoutubePreviewKey === requestKey) {
    return activeYoutubePreviewPromise;
  }
  if (!force && lastPreviewedYoutubeUrl === requestKey) {
    return detectedYoutubePlaylist || null;
  }

  const seq = ++youtubePreviewRequestSeq;
  activeYoutubePreviewKey = requestKey;
  lastPreviewedYoutubeUrl = requestKey;

  setYoutubePreviewLoadingVisible(true);
  setYoutubeSinglePreviewVisible(false);
  setYoutubePlaylistWarning('');
  if (musicYoutubePlaylistCard) musicYoutubePlaylistCard.classList.add('hidden');

  const taskPromise = (async () => {
    try {
      const qs = new URLSearchParams({ url });
      if (onlyVideo) qs.set('onlyVideo', '1');
      const res = await fetch(`/api/music/youtube-info?${qs.toString()}`);
      if (seq !== youtubePreviewRequestSeq) return null;

      if (!res.ok) {
        let errMsg = '';
        try {
          const errData = await res.json();
          errMsg = errData && errData.error ? errData.error : '';
        } catch (e) {}
        setYoutubePreviewLoadingVisible(false);
        setYoutubeSinglePreviewVisible(false);
        clearYoutubePlaylistPreview();
        if (errMsg && hasYouTubePlaylistHint(url)) {
          setYoutubePlaylistWarning(errMsg);
          showToast(`⚠️ ${errMsg}`, 'error');
        }
        return null;
      }

      const info = await res.json();
      if (seq !== youtubePreviewRequestSeq) return null;

      setYoutubePreviewLoadingVisible(false);
      if (!info || !info.success) return null;

      if (info.isPlaylist && Array.isArray(info.items) && info.items.length > 0) {
        renderYoutubePlaylistPreview(info);
        showToast(`📋 Playlist detectada: "${info.playlistTitle}" (${info.items.length} temas)`);
        return detectedYoutubePlaylist;
      }

      clearYoutubePlaylistPreview();

      if (info.playlistWarning) {
        setYoutubePlaylistWarning(info.playlistWarning);
        showToast(`⚠️ ${info.playlistWarning}`, 'error');
      }

      if (musicYoutubePreviewThumb) {
        musicYoutubePreviewThumb.src = info.thumbnailUrl || DEFAULT_MUSIC_COVER;
        musicYoutubePreviewThumb.onerror = () => { musicYoutubePreviewThumb.src = DEFAULT_MUSIC_COVER; };
      }
      if (musicYoutubePreviewTitle) {
        musicYoutubePreviewTitle.textContent = info.title || 'Canción de YouTube';
      }
      if (musicYoutubePreviewArtist) {
        musicYoutubePreviewArtist.textContent = info.artist || 'YouTube Music';
      }
      if (inputMusicYoutubeTitle && !inputMusicYoutubeTitle.value.trim()) {
        inputMusicYoutubeTitle.placeholder = info.title || 'Se autodetecta de YouTube...';
      }
      if (inputMusicYoutubeArtist && !inputMusicYoutubeArtist.value.trim()) {
        inputMusicYoutubeArtist.placeholder = info.artist || 'Se autodetecta de YouTube...';
      }
      setYoutubeSinglePreviewVisible(true);
      return info;
    } catch (e) {
      if (seq !== youtubePreviewRequestSeq) return null;
      setYoutubePreviewLoadingVisible(false);
      setYoutubeSinglePreviewVisible(false);
      clearYoutubePlaylistPreview();
      return null;
    } finally {
      if (activeYoutubePreviewKey === requestKey) {
        activeYoutubePreviewPromise = null;
      }
    }
  })();

  activeYoutubePreviewPromise = taskPromise;
  return taskPromise;
}

function probeUploadedTrackDurationSilently(track) {
  if (!track || !track.id || !track.url || track.duration) return;
  try {
    const probeAudio = new Audio();
    probeAudio.preload = 'metadata';
    probeAudio.muted = true;
    probeAudio.volume = 0;
    probeAudio.onloadedmetadata = () => {
      if (Number.isFinite(probeAudio.duration) && probeAudio.duration > 0) {
        socket.emit('music-update-track', {
          id: track.id,
          duration: Math.round(probeAudio.duration)
        });
      }
    };
    probeAudio.src = track.url;
  } catch (e) {}
}

async function createPlaylistAsync(name) {
  const cleanName = String(name || '').trim() || 'Playlist YouTube';

  // 1. Vía REST autenticada (inmediata y confiable aunque el socket esté reconectando)
  try {
    const res = await fetch('/api/music/playlists', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: cleanName })
    });
    if (res.ok) {
      const data = await res.json();
      if (data && data.success && data.playlist && data.playlist.id) {
        return data.playlist;
      }
    }
  } catch (e) {}

  // 2. Respaldo vía Socket.IO
  return new Promise((resolve) => {
    let done = false;
    const timer = setTimeout(() => {
      if (!done) {
        done = true;
        resolve(null);
      }
    }, 5000);
    socket.emit('music-create-playlist', { name: cleanName }, (res) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (res && res.success && res.playlist && res.playlist.id) {
        resolve(res.playlist);
      } else {
        resolve(null);
      }
    });
  });
}

if (inputMusicYoutubeUrl) {
  inputMusicYoutubeUrl.addEventListener('input', () => {
    if (isYoutubeBatchDownloading) return;
    if (youtubePreviewDebounceTimer) clearTimeout(youtubePreviewDebounceTimer);
    youtubePreviewDebounceTimer = setTimeout(() => {
      fetchAndRenderYouTubePreview(inputMusicYoutubeUrl.value);
    }, 280);
  });

  inputMusicYoutubeUrl.addEventListener('paste', () => {
    if (isYoutubeBatchDownloading) return;
    if (youtubePreviewDebounceTimer) clearTimeout(youtubePreviewDebounceTimer);
    setTimeout(() => {
      fetchAndRenderYouTubePreview(inputMusicYoutubeUrl.value);
    }, 50);
  });

  inputMusicYoutubeUrl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (btnSubmitMusicYoutube && !btnSubmitMusicYoutube.disabled) {
        btnSubmitMusicYoutube.click();
      }
    }
  });
}

if (btnMusicYoutubePaste && inputMusicYoutubeUrl) {
  btnMusicYoutubePaste.addEventListener('click', async () => {
    if (isYoutubeBatchDownloading) return;
    try {
      const clipText = await navigator.clipboard.readText();
      if (clipText && clipText.trim()) {
        inputMusicYoutubeUrl.value = clipText.trim();
        fetchAndRenderYouTubePreview(clipText.trim(), { force: true });
        showToast('📋 Link de YouTube pegado');
      } else {
        inputMusicYoutubeUrl.focus();
      }
    } catch (e) {
      inputMusicYoutubeUrl.focus();
      showToast('⚠️ Pega el link con Ctrl+V en el campo', 'error');
    }
  });
}

if (btnMusicYoutubeAnalyze && inputMusicYoutubeUrl) {
  btnMusicYoutubeAnalyze.addEventListener('click', () => {
    if (isYoutubeBatchDownloading) return;
    const rawUrl = inputMusicYoutubeUrl.value.trim();
    if (!rawUrl) {
      showToast('⚠️ Pega un enlace de video o playlist de YouTube primero', 'error');
      inputMusicYoutubeUrl.focus();
      return;
    }
    fetchAndRenderYouTubePreview(rawUrl, { force: true });
  });
}

if (btnSubmitMusicYoutube) {
  btnSubmitMusicYoutube.addEventListener('click', async () => {
    if (isYoutubeBatchDownloading) return;

    const youtubeUrl = inputMusicYoutubeUrl ? inputMusicYoutubeUrl.value.trim() : '';
    if (!youtubeUrl) {
      showToast('⚠️ Pega un link de video o playlist de YouTube primero', 'error');
      if (inputMusicYoutubeUrl) inputMusicYoutubeUrl.focus();
      return;
    }

    // Si hay un análisis en curso, esperar siempre a que termine antes de decidir modo playlist vs 1 tema
    if (activeYoutubePreviewPromise) {
      await activeYoutubePreviewPromise;
    }

    // Si pegó un link de playlist y todavía no se cargó la lista (y no eligió explícitamente "Solo 1 tema"), cargarla primero
    const explicitlySingle = lastPreviewedYoutubeUrl === `${youtubeUrl}::video`;
    if (hasYouTubePlaylistHint(youtubeUrl) && !explicitlySingle && (!detectedYoutubePlaylist || lastPreviewedYoutubeUrl !== `${youtubeUrl}::auto`)) {
      await fetchAndRenderYouTubePreview(youtubeUrl, { force: true });
    }

    // ========================================================
    // MODO PLAYLIST COMPLETA: descargar todos los temas seleccionados
    // ========================================================
    if (detectedYoutubePlaylist && Array.isArray(detectedYoutubePlaylist.items) && detectedYoutubePlaylist.items.length > 0) {
      const selectedItems = detectedYoutubePlaylist.items.filter(it => it.selected !== false);
      if (selectedItems.length === 0) {
        showToast('⚠️ Selecciona al menos 1 tema de la playlist para descargar', 'error');
        return;
      }

      isYoutubeBatchDownloading = true;
      youtubeBatchCancelled = false;

      btnSubmitMusicYoutube.disabled = true;
      btnSubmitMusicYoutube.classList.add('opacity-60', 'pointer-events-none');
      if (inputMusicYoutubeUrl) inputMusicYoutubeUrl.disabled = true;
      if (musicYoutubePlaylistItems) {
        musicYoutubePlaylistItems.querySelectorAll('.yt-pl-item-check').forEach(cb => { cb.disabled = true; });
      }
      if (musicYoutubeStatusBox) musicYoutubeStatusBox.classList.remove('hidden');
      if (btnCancelYoutubeBatch) {
        btnCancelYoutubeBatch.classList.remove('hidden');
        btnCancelYoutubeBatch.disabled = false;
        btnCancelYoutubeBatch.textContent = 'Cancelar';
      }
      if (musicYoutubeProgressBar) {
        musicYoutubeProgressBar.classList.remove('animate-pulse');
        musicYoutubeProgressBar.style.width = '4%';
      }

      let targetPlaylistId = (selectYoutubeTargetPlaylist && selectYoutubeTargetPlaylist.value)
        || (selectActivePlaylist && selectActivePlaylist.value)
        || 'playlist-default';

      try {
        // Si marcó "Crear nueva playlist con todos los temas de este enlace", crearla primero
        if (checkYoutubeCreateNewPlaylist && checkYoutubeCreateNewPlaylist.checked) {
          const desiredName = (inputYoutubeNewPlaylistName && inputYoutubeNewPlaylistName.value.trim())
            || detectedYoutubePlaylist.playlistTitle
            || 'Playlist YouTube';
          if (musicYoutubeStatusText) {
            musicYoutubeStatusText.textContent = `📁 Creando playlist "${desiredName}"...`;
          }
          const createdPl = await createPlaylistAsync(desiredName);
          if (!createdPl || !createdPl.id) {
            throw new Error(`No se pudo crear la nueva playlist "${desiredName}". Intenta de nuevo.`);
          }
          targetPlaylistId = createdPl.id;
          showToast(`📁 Playlist "${createdPl.name}" creada. Descargando ${selectedItems.length} temas...`);
        }

        let downloadedCount = 0;
        let reusedCount = 0;
        let failedCount = 0;
        const total = selectedItems.length;

        for (let i = 0; i < total; i++) {
          if (youtubeBatchCancelled) break;

          const item = selectedItems[i];
          const stepNum = i + 1;
          const pct = Math.max(5, Math.round((i / total) * 100));

          setYoutubePlaylistRowStatus(item.videoId, 'downloading', '⏳ DESCARGANDO...');
          if (textSubmitMusicYoutube) {
            textSubmitMusicYoutube.textContent = `DESCARGANDO ${stepNum} DE ${total}...`;
          }
          if (musicYoutubeStatusText) {
            musicYoutubeStatusText.textContent = `⏳ [${stepNum}/${total}] ${item.title}`;
          }
          if (musicYoutubeStatusCounter) {
            musicYoutubeStatusCounter.textContent = `${stepNum}/${total}`;
          }
          if (musicYoutubeProgressBar) {
            musicYoutubeProgressBar.style.width = `${pct}%`;
          }

          try {
            const res = await fetch('/api/music/youtube', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                youtubeUrl: `https://www.youtube.com/watch?v=${item.videoId}`,
                playlistId: targetPlaylistId,
                customTitle: item.title || '',
                customArtist: item.artist || '',
                reuseExisting: true
              })
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
              throw new Error(data.error || 'Error al descargar');
            }

            if (data.reused) {
              reusedCount++;
              setYoutubePlaylistRowStatus(item.videoId, 'reused', '⚡ ENLAZADO');
            } else {
              downloadedCount++;
              setYoutubePlaylistRowStatus(item.videoId, 'done', '✅ LISTO');
              probeUploadedTrackDurationSilently(data.track);
            }
          } catch (trackErr) {
            failedCount++;
            console.warn(`[YouTube Playlist] Error en "${item.title}":`, trackErr.message);
            setYoutubePlaylistRowStatus(item.videoId, 'error', '❌ ERROR', trackErr.message);
          }

          if (musicYoutubeProgressBar) {
            musicYoutubeProgressBar.style.width = `${Math.round(((i + 1) / total) * 100)}%`;
          }
        }

        const okTotal = downloadedCount + reusedCount;
        if (youtubeBatchCancelled) {
          showToast(`⏹️ Descarga detenida: ${okTotal} de ${total} temas agregados`, 'error');
        } else if (failedCount === 0) {
          showToast(`✅ ¡Playlist completa! ${okTotal} temas agregados correctamente`);
        } else {
          showToast(`✅ Playlist procesada: ${okTotal} agregados, ${failedCount} con error`, okTotal > 0 ? 'success' : 'error');
        }
      } catch (err) {
        console.error('Error importando playlist de YouTube:', err);
        showToast(`❌ ${err.message || 'Error importando playlist de YouTube'}`, 'error');
      } finally {
        isYoutubeBatchDownloading = false;
        youtubeBatchCancelled = false;
        btnSubmitMusicYoutube.disabled = false;
        btnSubmitMusicYoutube.classList.remove('opacity-60', 'pointer-events-none');
        if (inputMusicYoutubeUrl) inputMusicYoutubeUrl.disabled = false;
        if (musicYoutubePlaylistItems) {
          musicYoutubePlaylistItems.querySelectorAll('.yt-pl-item-check').forEach(cb => { cb.disabled = false; });
        }
        if (btnCancelYoutubeBatch) btnCancelYoutubeBatch.classList.add('hidden');
        if (musicYoutubeStatusCounter) musicYoutubeStatusCounter.textContent = '';
        if (musicYoutubeStatusBox) musicYoutubeStatusBox.classList.add('hidden');
        if (musicYoutubeProgressBar) {
          musicYoutubeProgressBar.style.width = '100%';
          musicYoutubeProgressBar.classList.add('animate-pulse');
        }
        updateYoutubePlaylistSelectionSummary();
      }
      return;
    }

    // ========================================================
    // MODO VIDEO INDIVIDUAL
    // ========================================================
    const targetPlaylistId = (selectYoutubeTargetPlaylist && selectYoutubeTargetPlaylist.value)
      || (selectActivePlaylist && selectActivePlaylist.value)
      || 'playlist-default';
    const customTitle = inputMusicYoutubeTitle ? inputMusicYoutubeTitle.value.trim() : '';
    const customArtist = inputMusicYoutubeArtist ? inputMusicYoutubeArtist.value.trim() : '';

    btnSubmitMusicYoutube.disabled = true;
    btnSubmitMusicYoutube.classList.add('opacity-60', 'pointer-events-none');
    if (textSubmitMusicYoutube) {
      textSubmitMusicYoutube.textContent = 'DESCARGANDO Y CONVIRTIENDO DE YOUTUBE...';
    }
    if (musicYoutubeStatusBox) {
      musicYoutubeStatusBox.classList.remove('hidden');
    }
    if (musicYoutubeStatusCounter) {
      musicYoutubeStatusCounter.textContent = '';
    }
    if (musicYoutubeProgressBar) {
      musicYoutubeProgressBar.style.width = '100%';
      musicYoutubeProgressBar.classList.add('animate-pulse');
    }
    if (musicYoutubeStatusText) {
      musicYoutubeStatusText.textContent = '⏳ Extrayendo audio y portada desde YouTube y subiendo al servidor...';
    }

    try {
      const res = await fetch('/api/music/youtube', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          youtubeUrl,
          playlistId: targetPlaylistId,
          customTitle,
          customArtist
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'No se pudo descargar la canción de YouTube');
      }

      if (inputMusicYoutubeUrl) inputMusicYoutubeUrl.value = '';
      if (inputMusicYoutubeTitle) {
        inputMusicYoutubeTitle.value = '';
        inputMusicYoutubeTitle.placeholder = 'Se autodetecta de YouTube...';
      }
      if (inputMusicYoutubeArtist) {
        inputMusicYoutubeArtist.value = '';
        inputMusicYoutubeArtist.placeholder = 'Se autodetecta de YouTube...';
      }
      setYoutubeSinglePreviewVisible(false);
      lastPreviewedYoutubeUrl = '';

      probeUploadedTrackDurationSilently(data.track);

      showToast(`✅ "${data.track ? data.track.title : 'Canción'}" descargada de YouTube y agregada a la playlist`);
    } catch (err) {
      console.error('Error en convertidor YouTube a MP3:', err);
      showToast(`❌ ${err.message || 'Error al descargar de YouTube'}`, 'error');
    } finally {
      btnSubmitMusicYoutube.disabled = false;
      btnSubmitMusicYoutube.classList.remove('opacity-60', 'pointer-events-none');
      if (textSubmitMusicYoutube) {
        textSubmitMusicYoutube.textContent = 'DESCARGAR MP3 DE YOUTUBE Y AGREGAR A PLAYLIST';
      }
      if (musicYoutubeStatusBox) {
        musicYoutubeStatusBox.classList.add('hidden');
      }
    }
  });
}

// ============================================================
// GESTIÓN DE PLAYLISTS Y CAMBIO DE ORDEN (DRAG & DROP + BOTONES ↑ / ↓)
// ============================================================
socket.on('music-data-updated', (data) => {
  if (data && typeof data === 'object') {
    musicLibraryData = {
      tracks: Array.isArray(data.tracks) ? data.tracks : [],
      playlists: Array.isArray(data.playlists) && data.playlists.length > 0
        ? data.playlists
        : [{ id: 'playlist-default', name: 'Playlist General Stream', trackIds: [] }]
    };
    renderPlaylistsSelectors();
    renderActivePlaylistTracks();
    if (currentLiveState && currentLiveState.music) {
      syncMusicAdminUI(currentLiveState.music);
    }
  }
});

function getActivePlaylistId() {
  return (currentLiveState.music && currentLiveState.music.activePlaylistId)
    || (selectActivePlaylist && selectActivePlaylist.value)
    || 'playlist-default';
}

function getTracksForPlaylistId(playlistId) {
  const allTracks = musicLibraryData.tracks || [];
  if (playlistId === '__all__') return allTracks;
  const pl = (musicLibraryData.playlists || []).find(p => p.id === playlistId);
  if (!pl) return allTracks;
  const map = new Map();
  allTracks.forEach(t => map.set(t.id, t));
  return (pl.trackIds || []).map(id => map.get(id)).filter(Boolean);
}

function renderPlaylistsSelectors() {
  const playlists = musicLibraryData.playlists || [];
  const activeId = getActivePlaylistId();

  if (selectActivePlaylist) {
    const prevVal = selectActivePlaylist.value || activeId;
    selectActivePlaylist.innerHTML = '';
    playlists.forEach(pl => {
      const opt = document.createElement('option');
      opt.value = pl.id;
      const count = Array.isArray(pl.trackIds) ? pl.trackIds.length : 0;
      opt.textContent = `${pl.name} (${count})`;
      selectActivePlaylist.appendChild(opt);
    });
    const optAll = document.createElement('option');
    optAll.value = '__all__';
    optAll.textContent = `📚 Toda la Biblioteca (${(musicLibraryData.tracks || []).length})`;
    selectActivePlaylist.appendChild(optAll);

    if ([...selectActivePlaylist.options].some(o => o.value === activeId)) {
      selectActivePlaylist.value = activeId;
    } else if ([...selectActivePlaylist.options].some(o => o.value === prevVal)) {
      selectActivePlaylist.value = prevVal;
    }
  }

  if (selectUploadTargetPlaylist) {
    const prevUploadVal = selectUploadTargetPlaylist.value || activeId;
    selectUploadTargetPlaylist.innerHTML = '';
    playlists.forEach(pl => {
      const opt = document.createElement('option');
      opt.value = pl.id;
      opt.textContent = pl.name;
      selectUploadTargetPlaylist.appendChild(opt);
    });
    const targetToSet = (activeId !== '__all__' ? activeId : prevUploadVal) || 'playlist-default';
    if ([...selectUploadTargetPlaylist.options].some(o => o.value === targetToSet)) {
      selectUploadTargetPlaylist.value = targetToSet;
    }
  }

  if (selectYoutubeTargetPlaylist) {
    const prevYtVal = selectYoutubeTargetPlaylist.value || activeId;
    selectYoutubeTargetPlaylist.innerHTML = '';
    playlists.forEach(pl => {
      const opt = document.createElement('option');
      opt.value = pl.id;
      opt.textContent = pl.name;
      selectYoutubeTargetPlaylist.appendChild(opt);
    });
    const targetYtToSet = (activeId !== '__all__' ? activeId : prevYtVal) || 'playlist-default';
    if ([...selectYoutubeTargetPlaylist.options].some(o => o.value === targetYtToSet)) {
      selectYoutubeTargetPlaylist.value = targetYtToSet;
    }
  }

  if (btnDeleteActivePlaylist) {
    const canDelete = activeId && activeId !== 'playlist-default' && activeId !== '__all__';
    btnDeleteActivePlaylist.classList.toggle('hidden', !canDelete);
  }
}

if (selectActivePlaylist) {
  selectActivePlaylist.addEventListener('change', () => {
    const plId = selectActivePlaylist.value;
    socket.emit('music-select-playlist', { playlistId: plId, autoPlayFirst: false }, () => {
      renderPlaylistsSelectors();
      renderActivePlaylistTracks();
    });
  });
}

if (btnMusicPlayPlaylist) {
  btnMusicPlayPlaylist.addEventListener('click', () => {
    const plId = selectActivePlaylist ? selectActivePlaylist.value : getActivePlaylistId();
    const list = getTracksForPlaylistId(plId);
    if (list.length === 0) {
      showToast('⚠️ Esta playlist aún no tiene canciones', 'error');
      return;
    }
    socket.emit('music-select-playlist', { playlistId: plId, autoPlayFirst: true }, () => {
      showToast(`▶️ Reproduciendo playlist en el stream`);
    });
  });
}

if (btnOpenNewPlaylist && newPlaylistBox) {
  btnOpenNewPlaylist.addEventListener('click', () => {
    newPlaylistBox.classList.toggle('hidden');
    if (!newPlaylistBox.classList.contains('hidden') && inputNewPlaylistName) {
      inputNewPlaylistName.focus();
    }
  });
}

if (btnCancelNewPlaylist && newPlaylistBox) {
  btnCancelNewPlaylist.addEventListener('click', () => {
    newPlaylistBox.classList.add('hidden');
  });
}

if (btnConfirmCreatePlaylist && inputNewPlaylistName) {
  btnConfirmCreatePlaylist.addEventListener('click', () => {
    const name = inputNewPlaylistName.value.trim();
    if (!name) {
      showToast('⚠️ Escribe un nombre para la playlist', 'error');
      return;
    }
    socket.emit('music-create-playlist', { name }, (res) => {
      inputNewPlaylistName.value = '';
      if (newPlaylistBox) newPlaylistBox.classList.add('hidden');
      if (res && res.playlist && selectActivePlaylist) {
        selectActivePlaylist.value = res.playlist.id;
      }
      renderPlaylistsSelectors();
      renderActivePlaylistTracks();
      showToast(`📁 Playlist "${name}" creada y seleccionada`);
    });
  });
}

if (btnDeleteActivePlaylist) {
  btnDeleteActivePlaylist.addEventListener('click', () => {
    const plId = selectActivePlaylist ? selectActivePlaylist.value : '';
    if (!plId || plId === 'playlist-default' || plId === '__all__') return;
    const pl = (musicLibraryData.playlists || []).find(p => p.id === plId);
    if (!confirm(`¿Eliminar la playlist "${pl ? pl.name : plId}"? (Las canciones seguirán en la biblioteca general)`)) {
      return;
    }
    socket.emit('music-delete-playlist', plId, () => {
      showToast('🗑️ Playlist eliminada');
    });
  });
}

function reorderActivePlaylistByIndices(fromIdx, toIdx) {
  const plId = selectActivePlaylist ? selectActivePlaylist.value : getActivePlaylistId();
  const list = getTracksForPlaylistId(plId);
  if (fromIdx < 0 || toIdx < 0 || fromIdx >= list.length || toIdx >= list.length || fromIdx === toIdx) {
    return;
  }
  const ids = list.map(t => t.id);
  const [moved] = ids.splice(fromIdx, 1);
  ids.splice(toIdx, 0, moved);
  socket.emit('music-reorder-playlist', { playlistId: plId, trackIds: ids }, () => {
    showToast('↕️ Orden de reproducción actualizado');
  });
}

function renderActivePlaylistTracks() {
  if (!musicPlaylistTracksList) return;
  const plId = selectActivePlaylist ? selectActivePlaylist.value : getActivePlaylistId();
  const plObj = (musicLibraryData.playlists || []).find(p => p.id === plId);
  const list = getTracksForPlaylistId(plId);

  if (musicPlaylistHeading) {
    musicPlaylistHeading.textContent = plId === '__all__'
      ? 'TODA LA BIBLIOTECA DE MÚSICA'
      : `PLAYLIST: ${plObj ? plObj.name : 'GENERAL'}`;
  }
  if (musicPlaylistCountBadge) {
    musicPlaylistCountBadge.textContent = `${list.length} ${list.length === 1 ? 'canción' : 'canciones'}`;
  }

  if (list.length === 0) {
    musicPlaylistTracksList.innerHTML = `
      <div class="p-8 text-center bg-cyber-dark/50 border border-dashed border-cyber-border rounded-xl space-y-2">
        <i data-lucide="music-2" class="w-10 h-10 text-gray-600 mx-auto"></i>
        <p class="text-sm font-chakra font-bold text-gray-300">Esta playlist aún no tiene canciones</p>
        <p class="text-xs text-gray-500">Sube tus archivos de música en el panel derecho para empezar a reproducir en el stream.</p>
      </div>
    `;
    refreshIcons();
    return;
  }

  const currentTrackId = currentLiveState.music ? currentLiveState.music.currentTrackId : null;
  const isPlaying = !!(currentLiveState.music && currentLiveState.music.isPlaying);

  musicPlaylistTracksList.innerHTML = '';

  list.forEach((track, idx) => {
    const isCurrent = track.id === currentTrackId;
    const coverSrc = track.coverUrl || DEFAULT_MUSIC_COVER;

    const row = document.createElement('div');
    row.draggable = true;
    row.dataset.index = idx;
    row.dataset.trackId = track.id;
    row.className = `group p-2.5 sm:p-3 rounded-xl border transition-all flex items-center justify-between gap-2.5 cursor-grab active:cursor-grabbing ${
      isCurrent
        ? 'bg-cyber-green/15 border-cyber-green shadow-[0_0_15px_rgba(0,255,102,0.18)]'
        : 'bg-cyber-dark/80 border-cyber-border hover:border-cyber-green/50'
    }`;

    row.innerHTML = `
      <div class="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
        <!-- Número de orden / Drag Handle -->
        <div class="flex flex-col items-center justify-center w-6 shrink-0 text-gray-500 group-hover:text-cyber-green">
          <span class="text-[11px] font-mono font-bold ${isCurrent ? 'text-cyber-green' : ''}">#${idx + 1}</span>
        </div>

        <!-- Imagen chica del álbum o predeterminada -->
        <div class="relative w-11 h-11 rounded-lg overflow-hidden border ${isCurrent ? 'border-cyber-green' : 'border-cyber-border'} bg-black shrink-0">
          <img src="${escapeHtml(coverSrc)}" onerror="this.src='${DEFAULT_MUSIC_COVER}'" alt="Cover" class="w-full h-full object-cover">
          <button type="button" class="btn-row-play absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-cyber-green cursor-pointer" title="Reproducir esta canción">
            <i data-lucide="${isCurrent && isPlaying ? 'pause' : 'play'}" class="w-5 h-5 fill-current"></i>
          </button>
        </div>

        <!-- Nombre de la Canción y Artista -->
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-1.5 flex-wrap">
            <h4 class="text-xs sm:text-sm font-rajdhani font-extrabold ${isCurrent ? 'text-cyber-green' : 'text-white'} uppercase truncate">
              ${escapeHtml(track.title || 'Canción Sin Título')}
            </h4>
            ${isCurrent ? `<span class="px-1.5 py-0.5 rounded bg-cyber-green text-black text-[9px] font-mono font-extrabold uppercase">${isPlaying ? '♫ SONANDO' : 'EN PAUSA'}</span>` : ''}
          </div>
          <div class="flex items-center gap-2 text-[11px] font-chakra text-gray-400 truncate">
            <span class="text-gray-300 font-semibold truncate">${escapeHtml(track.artist || 'Artista Desconocido')}</span>
            ${track.duration ? `<span>•</span><span class="font-mono text-[10px] text-gray-400">${formatMusicDuration(track.duration)}</span>` : ''}
          </div>
        </div>
      </div>

      <!-- Controles de Orden (↑ / ↓) y Acciones (Reproducir, Editar, Eliminar) -->
      <div class="flex items-center gap-1 shrink-0">
        <button type="button" class="btn-move-up p-1.5 rounded-lg bg-cyber-card border border-cyber-border hover:border-cyber-green text-gray-400 hover:text-cyber-green transition-all cursor-pointer ${idx === 0 ? 'opacity-30 pointer-events-none' : ''}" title="Subir posición en la playlist">
          <i data-lucide="chevron-up" class="w-3.5 h-3.5"></i>
        </button>
        <button type="button" class="btn-move-down p-1.5 rounded-lg bg-cyber-card border border-cyber-border hover:border-cyber-green text-gray-400 hover:text-cyber-green transition-all cursor-pointer ${idx === list.length - 1 ? 'opacity-30 pointer-events-none' : ''}" title="Bajar posición en la playlist">
          <i data-lucide="chevron-down" class="w-3.5 h-3.5"></i>
        </button>
        <button type="button" class="btn-play-track px-2.5 py-1.5 rounded-lg ${isCurrent && isPlaying ? 'bg-cyber-green text-black' : 'bg-cyber-green/15 border border-cyber-green/50 text-cyber-green hover:bg-cyber-green hover:text-black'} font-chakra font-extrabold text-[11px] uppercase transition-all flex items-center gap-1 cursor-pointer" title="Reproducir ahora en el stream">
          <i data-lucide="${isCurrent && isPlaying ? 'pause' : 'play'}" class="w-3.5 h-3.5"></i>
          <span class="hidden sm:inline">${isCurrent && isPlaying ? 'Pausar' : 'Play'}</span>
        </button>
        <button type="button" class="btn-edit-track p-1.5 rounded-lg bg-cyber-card border border-cyber-border hover:border-cyan-400 text-gray-400 hover:text-cyan-300 transition-all cursor-pointer" title="Editar nombre, artista o portada">
          <i data-lucide="edit-2" class="w-3.5 h-3.5"></i>
        </button>
        <button type="button" class="btn-delete-track p-1.5 rounded-lg bg-cyber-card border border-cyber-border hover:border-red-500 text-gray-400 hover:text-red-400 transition-all cursor-pointer" title="Eliminar canción">
          <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
        </button>
      </div>
    `;

    // Drag & Drop para reordenar
    row.addEventListener('dragstart', (e) => {
      draggedPlaylistTrackIdx = idx;
      row.classList.add('opacity-50');
      e.dataTransfer.effectAllowed = 'move';
    });
    row.addEventListener('dragend', () => {
      draggedPlaylistTrackIdx = null;
      row.classList.remove('opacity-50');
    });
    row.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
    });
    row.addEventListener('drop', (e) => {
      e.preventDefault();
      if (draggedPlaylistTrackIdx !== null && draggedPlaylistTrackIdx !== idx) {
        reorderActivePlaylistByIndices(draggedPlaylistTrackIdx, idx);
      }
      draggedPlaylistTrackIdx = null;
    });

    // Subir / Bajar con botón
    row.querySelector('.btn-move-up').addEventListener('click', (e) => {
      e.stopPropagation();
      reorderActivePlaylistByIndices(idx, idx - 1);
    });
    row.querySelector('.btn-move-down').addEventListener('click', (e) => {
      e.stopPropagation();
      reorderActivePlaylistByIndices(idx, idx + 1);
    });

    // Play / Pause de esta canción
    const handlePlayClick = (e) => {
      e.stopPropagation();
      if (isCurrent && isPlaying) {
        socket.emit('music-pause', { currentTime: getSilentMusicCurrentTimeSec() });
      } else {
        socket.emit('music-play', {
          trackId: track.id,
          playlistId: plId,
          forceRestart: !isCurrent,
          triggerNotification: true
        });
      }
    };
    row.querySelector('.btn-play-track').addEventListener('click', handlePlayClick);
    row.querySelector('.btn-row-play').addEventListener('click', handlePlayClick);

    // Editar canción
    row.querySelector('.btn-edit-track').addEventListener('click', (e) => {
      e.stopPropagation();
      openEditMusicTrackModal(track);
    });

    // Eliminar canción
    row.querySelector('.btn-delete-track').addEventListener('click', (e) => {
      e.stopPropagation();
      if (!confirm(`¿Eliminar la canción "${track.title}" de la biblioteca?`)) return;
      socket.emit('music-delete-track', track.id, () => {
        showToast('🗑️ Canción eliminada');
      });
    });

    musicPlaylistTracksList.appendChild(row);
  });

  refreshIcons();
}

// ============================================================
// MODAL PARA EDITAR NOMBRE DE CANCIÓN, ARTISTA Y PORTADA
// ============================================================
function openEditMusicTrackModal(track) {
  if (!modalEditMusicTrack || !track) return;
  pendingEditCoverDataUrl = null;
  if (editMusicTrackId) editMusicTrackId.value = track.id;
  if (editMusicTrackTitle) editMusicTrackTitle.value = track.title || '';
  if (editMusicTrackArtist) editMusicTrackArtist.value = track.artist || '';
  if (editMusicTrackCoverImg) editMusicTrackCoverImg.src = track.coverUrl || DEFAULT_MUSIC_COVER;
  if (editMusicTrackCoverFile) editMusicTrackCoverFile.value = '';
  modalEditMusicTrack.classList.remove('hidden');
  modalEditMusicTrack.classList.add('flex');
  refreshIcons();
}

function closeEditMusicTrackModal() {
  if (!modalEditMusicTrack) return;
  modalEditMusicTrack.classList.add('hidden');
  modalEditMusicTrack.classList.remove('flex');
  pendingEditCoverDataUrl = null;
}

if (btnCloseEditMusicModal) btnCloseEditMusicModal.addEventListener('click', closeEditMusicTrackModal);
if (btnCancelEditMusicModal) btnCancelEditMusicModal.addEventListener('click', closeEditMusicTrackModal);

if (editMusicTrackCoverFile) {
  editMusicTrackCoverFile.addEventListener('change', async () => {
    const file = editMusicTrackCoverFile.files && editMusicTrackCoverFile.files[0];
    if (!file) return;
    const dataUrl = await resizeImageBlobToCoverDataUrl(file, 320);
    if (dataUrl) {
      pendingEditCoverDataUrl = dataUrl;
      if (editMusicTrackCoverImg) editMusicTrackCoverImg.src = dataUrl;
    }
  });
}

if (btnEditMusicResetCover) {
  btnEditMusicResetCover.addEventListener('click', () => {
    pendingEditCoverDataUrl = '__CLEAR__';
    if (editMusicTrackCoverImg) editMusicTrackCoverImg.src = DEFAULT_MUSIC_COVER;
  });
}

if (btnSaveEditMusicModal) {
  btnSaveEditMusicModal.addEventListener('click', async () => {
    const id = editMusicTrackId ? editMusicTrackId.value : '';
    if (!id) return;
    const title = editMusicTrackTitle ? editMusicTrackTitle.value.trim() : '';
    const artist = editMusicTrackArtist ? editMusicTrackArtist.value.trim() : '';
    if (!title) {
      showToast('⚠️ Escribe el nombre de la canción', 'error');
      return;
    }

    const updatePayload = {
      id,
      title,
      artist: artist || 'Artista Desconocido'
    };

    if (pendingEditCoverDataUrl === '__CLEAR__') {
      updatePayload.coverUrl = '';
    } else if (pendingEditCoverDataUrl && pendingEditCoverDataUrl.startsWith('data:image/')) {
      const uploadedCover = await uploadCoverDataUrlToServer(pendingEditCoverDataUrl);
      if (uploadedCover) updatePayload.coverUrl = uploadedCover;
    }

    socket.emit('music-update-track', updatePayload, () => {
      closeEditMusicTrackModal();
      showToast('✅ Datos de la canción actualizados');
    });
  });
}

// ============================================================
// CONTROLES DEL REPRODUCTOR MAESTRO Y SINCRONIZACIÓN CON STREAM
// ============================================================
if (btnMusicPlayPause) {
  btnMusicPlayPause.addEventListener('click', () => {
    const m = (currentLiveState && currentLiveState.music) || {};
    if (m.isPlaying) {
      socket.emit('music-pause', {
        currentTime: getSilentMusicCurrentTimeSec()
      });
    } else {
      socket.emit('music-play', {
        trackId: m.currentTrackId || null,
        offsetSec: getSilentMusicCurrentTimeSec(),
        triggerNotification: true
      });
    }
  });
}

if (btnMusicStop) {
  btnMusicStop.addEventListener('click', () => {
    socket.emit('music-stop', () => {
      showToast('⏹️ Reproducción de música detenida');
    });
  });
}

if (btnMusicPrev) {
  btnMusicPrev.addEventListener('click', () => {
    socket.emit('music-prev');
  });
}

if (btnMusicNext) {
  btnMusicNext.addEventListener('click', () => {
    socket.emit('music-next');
  });
}

if (btnMusicShuffle) {
  btnMusicShuffle.addEventListener('click', () => {
    const curr = !!(currentLiveState.music && currentLiveState.music.shuffle);
    socket.emit('music-update-settings', { shuffle: !curr }, () => {
      showToast(!curr ? '🔀 Modo Aleatorio (Shuffle) ACTIVADO' : '➡️ Modo Aleatorio DESACTIVADO (Orden de playlist)');
    });
  });
}

if (btnMusicAutoplay) {
  btnMusicAutoplay.addEventListener('click', () => {
    const curr = !(currentLiveState.music && currentLiveState.music.autoplay === false);
    socket.emit('music-update-settings', { autoplay: !curr }, () => {
      showToast(!curr ? '⚡ Reproductor Automático ACTIVADO' : '⏸️ Reproductor Automático DESACTIVADO');
    });
  });
}

if (btnMusicLoop) {
  btnMusicLoop.addEventListener('click', () => {
    const curr = (currentLiveState.music && currentLiveState.music.loopMode) || 'playlist';
    const nextMode = curr === 'playlist' ? 'one' : (curr === 'one' ? 'off' : 'playlist');
    socket.emit('music-update-settings', { loopMode: nextMode }, () => {
      const label = nextMode === 'playlist'
        ? '🔁 Repetir toda la Playlist'
        : (nextMode === 'one' ? '🔂 Repetir Canción Actual' : '➡️ Sin repetición al terminar la lista');
      showToast(label);
    });
  });
}

if (btnMusicAutoNotify) {
  btnMusicAutoNotify.addEventListener('click', () => {
    const curr = !(currentLiveState.music && currentLiveState.music.showNotificationOnChange === false);
    socket.emit('music-update-settings', { showNotificationOnChange: !curr }, () => {
      showToast(!curr ? '🔔 Notificación automática de canción en OBS ACTIVADA' : '🔕 Notificación automática en OBS DESACTIVADA');
    });
  });
}

function handleToggleLoadingSceneMiniHud() {
  const curr = !(currentLiveState.music && currentLiveState.music.loadingSceneMiniHud === false);
  const next = !curr;
  if (currentLiveState.music) {
    currentLiveState.music.loadingSceneMiniHud = next;
  }
  syncMusicLoadingMiniHudAdminUI(next);
  socket.emit('music-update-settings', { loadingSceneMiniHud: next }, () => {
    showToast(next
      ? '💿 Cuadro chico de canción en pantallas de carga ACTIVADO'
      : '⏸️ Cuadro chico de canción en pantallas de carga DESACTIVADO');
  });
}

function syncMusicLoadingMiniHudAdminUI(isEnabled) {
  const on = isEnabled !== false;
  if (btnMusicLoadingMiniHud && textMusicLoadingMiniHud) {
    if (on) {
      btnMusicLoadingMiniHud.className = 'px-2.5 py-1 rounded-lg bg-cyber-green text-black border border-cyber-green font-chakra font-extrabold text-[10px] uppercase flex items-center gap-1 shadow-[0_0_10px_rgba(0,255,102,0.3)] transition-all cursor-pointer shrink-0';
      textMusicLoadingMiniHud.textContent = 'ACTIVO: ON';
    } else {
      btnMusicLoadingMiniHud.className = 'px-2.5 py-1 rounded-lg bg-cyber-card border border-cyber-border text-gray-400 font-chakra font-bold text-[10px] uppercase flex items-center gap-1 transition-all cursor-pointer shrink-0';
      textMusicLoadingMiniHud.textContent = 'APAGADO: OFF';
    }
  }
  if (btnCfgLoadingMiniHud && textCfgLoadingMiniHud) {
    if (on) {
      btnCfgLoadingMiniHud.className = 'w-full sm:w-auto px-4 py-2.5 rounded-xl bg-cyber-green text-black font-chakra font-extrabold text-xs uppercase hover:bg-emerald-400 transition-all flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(0,255,102,0.3)] cursor-pointer shrink-0';
      textCfgLoadingMiniHud.textContent = 'CUADRO EN CARGA: ON';
    } else {
      btnCfgLoadingMiniHud.className = 'w-full sm:w-auto px-4 py-2.5 rounded-xl bg-cyber-card border border-cyber-border hover:border-cyber-green text-gray-300 hover:text-cyber-green font-chakra font-extrabold text-xs uppercase transition-all flex items-center justify-center gap-2 cursor-pointer shrink-0';
      textCfgLoadingMiniHud.textContent = 'CUADRO EN CARGA: OFF';
    }
  }
  if (cfgLoadingMiniHudBadge) {
    if (on) {
      cfgLoadingMiniHudBadge.className = 'px-2 py-0.5 rounded bg-cyber-green/20 text-cyber-green text-[10px] font-mono font-bold border border-cyber-green/40 uppercase';
      cfgLoadingMiniHudBadge.textContent = 'ACTIVO EN CARGA';
    } else {
      cfgLoadingMiniHudBadge.className = 'px-2 py-0.5 rounded bg-gray-800 text-gray-400 text-[10px] font-mono font-bold border border-gray-700 uppercase';
      cfgLoadingMiniHudBadge.textContent = 'APAGADO EN CARGA';
    }
  }
}

if (btnMusicLoadingMiniHud) {
  btnMusicLoadingMiniHud.addEventListener('click', handleToggleLoadingSceneMiniHud);
}
if (btnCfgLoadingMiniHud) {
  btnCfgLoadingMiniHud.addEventListener('click', handleToggleLoadingSceneMiniHud);
}

if (selectMusicNotifyDuration) {
  selectMusicNotifyDuration.addEventListener('change', () => {
    const dur = parseInt(selectMusicNotifyDuration.value, 10);
    socket.emit('music-update-settings', { notificationDurationSec: isNaN(dur) ? 8 : dur });
  });
}

function renderMusicHudActiveStatus(music) {
  const m = music || (currentLiveState && currentLiveState.music) || {};
  let isHudVisible = !!m.notificationVisible;
  let remainingSec = null;

  if (isHudVisible && typeof m.notificationExpiresAt === 'number' && m.notificationExpiresAt > 0) {
    const diffMs = m.notificationExpiresAt - Date.now();
    if (diffMs <= 0) {
      isHudVisible = false;
      m.notificationVisible = false;
    } else {
      remainingSec = Math.ceil(diffMs / 1000);
    }
  }

  // 1. Indicador superior de estado del HUD en el stream
  if (musicHudStreamStatusPill && musicHudStreamStatusDot && musicHudStreamStatusText) {
    if (isHudVisible) {
      musicHudStreamStatusPill.className = 'px-2.5 py-2 rounded-xl bg-cyber-green/15 border border-cyber-green text-cyber-green text-[10px] font-mono font-extrabold uppercase flex items-center gap-1.5 shadow-[0_0_12px_rgba(0,255,102,0.25)] whitespace-nowrap shrink-0';
      musicHudStreamStatusDot.className = 'w-2 h-2 rounded-full bg-cyber-green animate-ping shrink-0';
      musicHudStreamStatusText.textContent = remainingSec !== null
        ? `HUD: VISIBLE (${remainingSec}s)`
        : 'HUD: VISIBLE (FIJO)';
    } else {
      musicHudStreamStatusPill.className = 'px-2.5 py-2 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 text-[10px] font-mono font-extrabold uppercase flex items-center gap-1.5 whitespace-nowrap shrink-0';
      musicHudStreamStatusDot.className = 'w-2 h-2 rounded-full bg-red-400 shrink-0';
      musicHudStreamStatusText.textContent = 'HUD: OCULTO';
    }
  }

  // 2. Botones Mostrar Notificación vs Ocultar HUD (se ilumina el botón que representa el estado activo)
  if (btnMusicTriggerHud && btnMusicHideHud) {
    if (isHudVisible) {
      btnMusicTriggerHud.className = 'px-3 py-2 rounded-xl bg-cyber-green text-black border-2 border-cyber-green font-chakra font-extrabold text-xs uppercase hover:bg-emerald-400 transition-all flex items-center justify-center gap-1.5 shadow-[0_0_18px_rgba(0,255,102,0.5)] cursor-pointer whitespace-nowrap shrink-0';
      if (textMusicTriggerHud) {
        textMusicTriggerHud.textContent = remainingSec !== null
          ? `🟢 HUD ACTIVO (${remainingSec}s)`
          : '🟢 HUD ACTIVO EN STREAM';
      }
      btnMusicHideHud.className = 'px-3 py-2 rounded-xl bg-cyber-card border border-red-500/50 hover:border-red-400 hover:bg-red-600/20 text-red-300 hover:text-white font-chakra font-bold text-xs uppercase transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0';
      if (textMusicHideHud) {
        textMusicHideHud.textContent = 'OCULTAR HUD';
      }
    } else {
      btnMusicTriggerHud.className = 'px-3 py-2 rounded-xl bg-cyber-card border border-cyber-green/50 hover:border-cyber-green hover:bg-cyber-green/15 text-cyber-green font-chakra font-extrabold text-xs uppercase transition-all flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0';
      if (textMusicTriggerHud) {
        textMusicTriggerHud.textContent = 'MOSTRAR HUD EN STREAM';
      }
      btnMusicHideHud.className = 'px-3 py-2 rounded-xl bg-red-600 text-white border-2 border-red-400 font-chakra font-extrabold text-xs uppercase hover:bg-red-500 transition-all flex items-center justify-center gap-1.5 shadow-[0_0_18px_rgba(239,68,68,0.45)] cursor-pointer whitespace-nowrap shrink-0';
      if (textMusicHideHud) {
        textMusicHideHud.textContent = '🔴 HUD OCULTO (ACTIVO)';
      }
    }
  }

  // 3. Badge y recuadro de la Tarjeta de Vista Previa del HUD
  if (musicHudPreviewStatusBadge) {
    if (isHudVisible) {
      musicHudPreviewStatusBadge.className = 'px-2 py-0.5 rounded bg-cyber-green/20 text-cyber-green border border-cyber-green/50 text-[10px] font-mono font-extrabold uppercase shrink-0 shadow-[0_0_10px_rgba(0,255,102,0.25)]';
      musicHudPreviewStatusBadge.textContent = remainingSec !== null
        ? `🟢 VISIBLE EN STREAM (${remainingSec}s)`
        : '🟢 VISIBLE EN STREAM (FIJO)';
    } else {
      musicHudPreviewStatusBadge.className = 'px-2 py-0.5 rounded bg-red-500/20 text-red-300 border border-red-500/40 text-[10px] font-mono font-extrabold uppercase shrink-0';
      musicHudPreviewStatusBadge.textContent = '🔴 OCULTO EN STREAM';
    }
  }
  if (musicHudPreviewBox) {
    if (isHudVisible) {
      musicHudPreviewBox.className = 'bg-[#060b10] border-2 border-cyber-green rounded-2xl p-3.5 flex items-center gap-3.5 shadow-[0_0_25px_rgba(0,255,102,0.22)] transition-all relative overflow-hidden opacity-100';
    } else {
      musicHudPreviewBox.className = 'bg-[#060b10] border border-cyber-border rounded-2xl p-3.5 flex items-center gap-3.5 transition-all relative overflow-hidden opacity-60';
    }
  }
}

if (btnMusicTriggerHud) {
  btnMusicTriggerHud.addEventListener('click', () => {
    socket.emit('music-show-notification', {}, (res) => {
      if (res && res.success) {
        if (currentLiveState.music && res.music) {
          currentLiveState.music = { ...currentLiveState.music, ...res.music };
        } else if (currentLiveState.music) {
          currentLiveState.music.notificationVisible = true;
        }
        renderMusicHudActiveStatus(currentLiveState.music);
        showToast('🎵 Notificación de canción VISIBLE en el stream (/overlay)');
      } else {
        showToast('⚠️ Selecciona o sube una canción primero', 'error');
      }
    });
  });
}

if (btnMusicHideHud) {
  btnMusicHideHud.addEventListener('click', () => {
    if (currentLiveState.music) {
      currentLiveState.music.notificationVisible = false;
      currentLiveState.music.notificationExpiresAt = null;
      renderMusicHudActiveStatus(currentLiveState.music);
    }
    socket.emit('music-hide-notification', {}, (res) => {
      if (currentLiveState.music && res && res.music) {
        currentLiveState.music = { ...currentLiveState.music, ...res.music };
      }
      renderMusicHudActiveStatus(currentLiveState.music);
      showToast('🔴 HUD de canción OCULTO en el stream (/overlay)');
    });
  });
}

if (musicVolumeSlider) {
  musicVolumeSlider.addEventListener('input', () => {
    const vol = parseInt(musicVolumeSlider.value, 10) || 0;
    if (labelMusicVolume) labelMusicVolume.textContent = `${vol}%`;
    if (currentLiveState.music) {
      currentLiveState.music.volume = vol;
      currentLiveState.music.isMuted = false;
    }
    applyAdminAudioVolume();
    socket.emit('music-update-settings', { volume: vol, isMuted: false });
  });
}

if (btnMusicMute) {
  btnMusicMute.addEventListener('click', () => {
    const currMuted = !!(currentLiveState.music && currentLiveState.music.isMuted);
    socket.emit('music-update-settings', { isMuted: !currMuted });
  });
}

if (musicSeekSlider) {
  musicSeekSlider.addEventListener('mousedown', () => { isUserSeekingMusic = true; });
  musicSeekSlider.addEventListener('touchstart', () => { isUserSeekingMusic = true; }, { passive: true });
  musicSeekSlider.addEventListener('input', () => {
    isUserSeekingMusic = true;
    const dur = getSilentMusicDurationSec();
    if (dur > 0 && musicTimeCurrent) {
      const targetSec = (parseFloat(musicSeekSlider.value) / 100) * dur;
      musicTimeCurrent.textContent = formatMusicDuration(targetSec);
    }
  });
  musicSeekSlider.addEventListener('change', () => {
    const dur = getSilentMusicDurationSec();
    if (dur > 0) {
      const targetSec = (parseFloat(musicSeekSlider.value) / 100) * dur;
      if (currentLiveState.music) {
        currentLiveState.music.pausedAtOffset = targetSec;
        currentLiveState.music.startedAt = Date.now() - Math.round(targetSec * 1000);
      }
      socket.emit('music-seek', { currentTime: targetSec });
    }
    isUserSeekingMusic = false;
  });
}

if (adminMusicAudio) {
  adminMusicAudio.muted = true;
  adminMusicAudio.volume = 0;
  adminMusicAudio.addEventListener('loadedmetadata', () => {
    adminMusicAudio.muted = true;
    adminMusicAudio.volume = 0;
    const dur = adminMusicAudio.duration || 0;
    if (Number.isFinite(dur) && dur > 0) {
      silentProbedTrackDuration = dur;
      if (musicTimeTotal) {
        musicTimeTotal.textContent = formatMusicDuration(dur);
      }
      const m = currentLiveState.music;
      if (m && m.currentTrack && !m.currentTrack.duration) {
        m.currentTrack.duration = Math.round(dur);
      }
    }
  });
}

// Reloj 100% silencioso para actualizar barra de progreso y estado del HUD en el Panel sin emitir ningún sonido
setInterval(() => {
  const m = currentLiveState && currentLiveState.music;
  if (m) {
    renderMusicHudActiveStatus(m);
  }
  if (isUserSeekingMusic) return;
  if (!m || (!m.currentTrackId && !m.currentTrack)) return;

  const cur = getSilentMusicCurrentTimeSec();
  const dur = getSilentMusicDurationSec();

  if (musicTimeCurrent) {
    musicTimeCurrent.textContent = formatMusicDuration(dur > 0 ? Math.min(cur, dur) : cur);
  }
  if (dur > 0) {
    if (musicTimeTotal) musicTimeTotal.textContent = formatMusicDuration(dur);
    if (musicSeekSlider) musicSeekSlider.value = String(Math.min(100, (cur / dur) * 100));
    // Si la canción terminó y OBS no está abierto para reportar el fin, avanzar automáticamente tras 1.2s de margen
    if (m.isPlaying && cur >= dur + 1.2) {
      socket.emit('music-track-ended', { trackId: m.currentTrackId });
    }
  }
}, 250);

// Comandos directos en tiempo real desde el servidor (Panel 100% silencioso, solo actualiza reloj y metadatos)
socket.on('music-command', (cmd) => {
  if (!cmd) return;
  applyAdminAudioVolume();

  if (cmd.action === 'play' && cmd.track) {
    if (currentLiveState.music) {
      currentLiveState.music.isPlaying = true;
      currentLiveState.music.currentTrackId = cmd.track.id;
      currentLiveState.music.currentTrack = cmd.track;
      currentLiveState.music.pausedAtOffset = typeof cmd.offsetSec === 'number' ? cmd.offsetSec : 0;
      currentLiveState.music.startedAt = cmd.startedAt || (Date.now() - Math.round((cmd.offsetSec || 0) * 1000));
    }
  } else if (cmd.action === 'pause') {
    if (currentLiveState.music) {
      currentLiveState.music.isPlaying = false;
      if (typeof cmd.offsetSec === 'number') {
        currentLiveState.music.pausedAtOffset = cmd.offsetSec;
      }
    }
  } else if (cmd.action === 'stop') {
    if (currentLiveState.music) {
      currentLiveState.music.isPlaying = false;
      currentLiveState.music.pausedAtOffset = 0;
      currentLiveState.music.startedAt = null;
      currentLiveState.music.notificationVisible = false;
      currentLiveState.music.notificationExpiresAt = null;
      renderMusicHudActiveStatus(currentLiveState.music);
    }
    if (musicTimeCurrent) musicTimeCurrent.textContent = '00:00';
    if (musicSeekSlider) musicSeekSlider.value = '0';
  } else if (cmd.action === 'seek' && typeof cmd.offsetSec === 'number') {
    if (currentLiveState.music) {
      currentLiveState.music.pausedAtOffset = cmd.offsetSec;
      currentLiveState.music.startedAt = Date.now() - Math.round(cmd.offsetSec * 1000);
    }
  }
});

function syncMusicAdminUI(music) {
  if (!music) return;

  renderMusicHudActiveStatus(music);

  const isPlaying = !!music.isPlaying;
  const track = music.currentTrack || (musicLibraryData.tracks || []).find(t => t.id === music.currentTrackId) || null;
  const activePlId = music.activePlaylistId || 'playlist-default';
  const activePl = (musicLibraryData.playlists || []).find(p => p.id === activePlId);
  const plTracks = getTracksForPlaylistId(activePlId);

  // Badge en la pestaña MÚSICA del navbar
  if (navBadgeMusic) {
    navBadgeMusic.classList.toggle('hidden', !isPlaying);
  }

  // Pill de estado superior
  if (musicLiveStatusPill) {
    if (isPlaying) {
      musicLiveStatusPill.className = 'px-2.5 py-0.5 rounded-full bg-cyber-green text-black text-[10px] font-mono font-extrabold uppercase animate-pulse shadow-[0_0_10px_rgba(0,255,102,0.6)]';
      musicLiveStatusPill.textContent = '♫ SONANDO EN STREAM';
    } else if (track) {
      musicLiveStatusPill.className = 'px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/50 text-[10px] font-mono font-extrabold uppercase';
      musicLiveStatusPill.textContent = 'EN PAUSA / LISTA';
    } else {
      musicLiveStatusPill.className = 'px-2.5 py-0.5 rounded-full bg-gray-800 text-gray-400 border border-gray-700 text-[10px] font-mono font-extrabold uppercase';
      musicLiveStatusPill.textContent = 'DETENIDO';
    }
  }

  // Info de canción actual y portada (o imagen predeterminada si no tiene)
  const coverSrc = (track && track.coverUrl) ? track.coverUrl : DEFAULT_MUSIC_COVER;
  if (musicPlayerCover) {
    musicPlayerCover.src = coverSrc;
    musicPlayerCover.onerror = () => { musicPlayerCover.src = DEFAULT_MUSIC_COVER; };
  }
  if (musicPlayerEqOverlay) {
    musicPlayerEqOverlay.classList.toggle('hidden', !isPlaying);
  }
  if (musicPlayerPlaylistBadge) {
    musicPlayerPlaylistBadge.textContent = activePl ? activePl.name : 'TODA LA BIBLIOTECA';
  }
  if (musicPlayerTrackIndex) {
    const idx = track ? plTracks.findIndex(t => t.id === track.id) : -1;
    musicPlayerTrackIndex.textContent = idx !== -1 ? `Pista ${idx + 1} de ${plTracks.length}` : `${plTracks.length} pistas`;
  }
  if (musicPlayerTitle) {
    musicPlayerTitle.textContent = track ? track.title : 'Selecciona o sube una canción';
    musicPlayerTitle.title = track ? track.title : '';
  }
  if (musicPlayerArtist) {
    musicPlayerArtist.textContent = track ? (track.artist || 'Artista Desconocido') : 'BirraVerde Stream Music';
  }
  if (musicPlayerAlbum) {
    if (track && track.album) {
      musicPlayerAlbum.textContent = track.album;
      musicPlayerAlbum.classList.remove('hidden');
    } else {
      musicPlayerAlbum.classList.add('hidden');
    }
  }
  if (track && track.duration && musicTimeTotal && (!adminMusicAudio || !adminMusicAudio.duration)) {
    musicTimeTotal.textContent = formatMusicDuration(track.duration);
  }

  // Mini Vista Previa del HUD de Notificación en OBS
  if (musicHudPreviewCover) {
    musicHudPreviewCover.src = coverSrc;
    musicHudPreviewCover.onerror = () => { musicHudPreviewCover.src = DEFAULT_MUSIC_COVER; };
  }
  if (musicHudPreviewTitle) {
    musicHudPreviewTitle.textContent = track ? track.title : 'NOMBRE DE LA CANCIÓN';
  }
  if (musicHudPreviewArtist) {
    musicHudPreviewArtist.textContent = track ? (track.artist || 'Artista Desconocido') : 'Nombre del Artista';
  }

  // Botón Play / Pausa
  if (btnMusicPlayPause && iconMusicPlayPause && textMusicPlayPause) {
    if (isPlaying) {
      btnMusicPlayPause.className = 'px-4 sm:px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-chakra font-extrabold text-xs sm:text-sm uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 shadow-[0_0_20px_rgba(251,191,36,0.45)] cursor-pointer whitespace-nowrap shrink-0';
      iconMusicPlayPause.setAttribute('data-lucide', 'pause');
      textMusicPlayPause.textContent = 'PAUSAR';
    } else {
      btnMusicPlayPause.className = 'px-4 sm:px-5 py-2.5 rounded-xl bg-cyber-green hover:bg-emerald-400 text-black font-chakra font-extrabold text-xs sm:text-sm uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 shadow-[0_0_20px_rgba(0,255,102,0.45)] cursor-pointer whitespace-nowrap shrink-0';
      iconMusicPlayPause.setAttribute('data-lucide', 'play');
      textMusicPlayPause.textContent = 'REPRODUCIR';
    }
  }

  // Botón Aleatorio (Shuffle)
  if (btnMusicShuffle && textMusicShuffle) {
    if (music.shuffle) {
      btnMusicShuffle.className = 'px-2.5 py-2 rounded-xl bg-cyan-400 text-black font-chakra font-extrabold text-xs flex items-center gap-1 shadow-[0_0_12px_rgba(6,182,212,0.35)] transition-all cursor-pointer whitespace-nowrap shrink-0';
      textMusicShuffle.textContent = 'Aleatorio: ON';
    } else {
      btnMusicShuffle.className = 'px-2.5 py-2 rounded-xl bg-cyber-card border border-cyber-border hover:border-cyan-400 text-gray-300 text-xs font-chakra font-bold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap shrink-0';
      textMusicShuffle.textContent = 'Aleatorio: OFF';
    }
  }

  // Botón Loop
  if (btnMusicLoop && textMusicLoop && iconMusicLoop) {
    const mode = music.loopMode || 'playlist';
    if (mode === 'playlist') {
      btnMusicLoop.className = 'px-2.5 py-2 rounded-xl bg-cyber-green/15 border border-cyber-green/60 text-cyber-green text-xs font-chakra font-bold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap shrink-0';
      iconMusicLoop.setAttribute('data-lucide', 'repeat');
      textMusicLoop.textContent = 'Loop Lista';
    } else if (mode === 'one') {
      btnMusicLoop.className = 'px-2.5 py-2 rounded-xl bg-amber-400/20 border border-amber-400 text-amber-300 text-xs font-chakra font-extrabold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap shrink-0';
      iconMusicLoop.setAttribute('data-lucide', 'repeat-1');
      textMusicLoop.textContent = 'Repetir 1';
    } else {
      btnMusicLoop.className = 'px-2.5 py-2 rounded-xl bg-cyber-card border border-cyber-border text-gray-400 text-xs font-chakra font-bold flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap shrink-0';
      iconMusicLoop.setAttribute('data-lucide', 'repeat');
      textMusicLoop.textContent = 'Loop: OFF';
    }
  }

  // Botón Reproductor Automático (Autoplay)
  if (btnMusicAutoplay && textMusicAutoplay) {
    const autoOn = music.autoplay !== false;
    if (autoOn) {
      btnMusicAutoplay.className = 'flex-1 min-w-[160px] py-1.5 px-3 rounded-xl bg-cyber-green/15 border border-cyber-green/60 text-cyber-green text-[11px] font-chakra font-extrabold uppercase flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap';
      textMusicAutoplay.textContent = 'AUTOMÁTICO (CONTINUAR): ON';
    } else {
      btnMusicAutoplay.className = 'flex-1 min-w-[160px] py-1.5 px-3 rounded-xl bg-cyber-card border border-cyber-border text-gray-400 text-[11px] font-chakra font-bold uppercase flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap';
      textMusicAutoplay.textContent = 'AUTOMÁTICO (CONTINUAR): OFF';
    }
  }

  // Botón Notificación Automática en Stream
  if (btnMusicAutoNotify && textMusicAutoNotify) {
    const notifyOn = music.showNotificationOnChange !== false;
    if (notifyOn) {
      btnMusicAutoNotify.className = 'flex-1 min-w-[160px] py-1.5 px-3 rounded-xl bg-cyan-400/15 border border-cyan-400/60 text-cyan-300 text-[11px] font-chakra font-extrabold uppercase flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap';
      textMusicAutoNotify.textContent = 'NOTIFICAR EN STREAM: ON';
    } else {
      btnMusicAutoNotify.className = 'flex-1 min-w-[160px] py-1.5 px-3 rounded-xl bg-cyber-card border border-cyber-border text-gray-400 text-[11px] font-chakra font-bold uppercase flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap';
      textMusicAutoNotify.textContent = 'NOTIFICAR EN STREAM: OFF';
    }
  }

  // Volumen y Mute
  const vol = typeof music.volume === 'number' ? music.volume : 75;
  if (musicVolumeSlider && document.activeElement !== musicVolumeSlider) {
    musicVolumeSlider.value = String(vol);
  }
  if (labelMusicVolume) {
    labelMusicVolume.textContent = music.isMuted ? 'MUTE' : `${vol}%`;
  }
  if (iconMusicVolume) {
    iconMusicVolume.setAttribute('data-lucide', (music.isMuted || vol === 0) ? 'volume-x' : 'volume-2');
  }
  if (selectMusicNotifyDuration && typeof music.notificationDurationSec === 'number') {
    selectMusicNotifyDuration.value = String(music.notificationDurationSec);
  }
  syncMusicLoadingMiniHudAdminUI(music.loadingSceneMiniHud !== false);

  // En el panel solo cargamos metadatos (preload="metadata") totalmente en silencio para conocer la duración si hiciera falta, NUNCA reproducimos audio
  if (adminMusicAudio && track && track.url) {
    adminMusicAudio.muted = true;
    adminMusicAudio.volume = 0;
    if (!adminMusicAudio.paused) {
      try { adminMusicAudio.pause(); } catch (e) {}
    }
    const fullUrl = window.location.origin + track.url;
    if (adminMusicAudio.src !== fullUrl) {
      silentProbedTrackDuration = track.duration || 0;
      adminMusicAudio.src = track.url;
    }
  }

  renderPlaylistsSelectors();
  renderActivePlaylistTracks();
}

// ============================================================
// EXPORTADOR DE VIDEO ANIMADO PARA RECUADROS DE REDES (FONDO NEGRO #000000)
// Replica exactamente la animación de entrada, brillo shimmer y salida de OBS
// ============================================================
const btnExportVideoLeft = document.getElementById('btn-export-video-left');
const btnExportVideoRight = document.getElementById('btn-export-video-right');
const modalExportSocialVideo = document.getElementById('modal-export-social-video');
const btnCloseExportVideoModal = document.getElementById('btn-close-export-video-modal');
const btnCancelExportVideoModal = document.getElementById('btn-cancel-export-video-modal');
const exportVideoPresenterSubtitle = document.getElementById('export-video-presenter-subtitle');
const exportVideoPhaseBadge = document.getElementById('export-video-phase-badge');
const btnReplayExportVideoPreview = document.getElementById('btn-replay-export-video-preview');
const canvasExportVideoPreview = document.getElementById('canvas-export-video-preview');
const exportVideoBgGroup = document.getElementById('export-video-bg-group');
const exportVideoBgCaption = document.getElementById('export-video-bg-caption');
const exportVideoBgBadge = document.getElementById('export-video-bg-badge');
const exportVideoPresetGroup = document.getElementById('export-video-preset-group');
const exportVideoDurationGroup = document.getElementById('export-video-duration-group');
const exportVideoProgressBox = document.getElementById('export-video-progress-box');
const exportVideoProgressLabel = document.getElementById('export-video-progress-label');
const exportVideoProgressPct = document.getElementById('export-video-progress-pct');
const exportVideoProgressBar = document.getElementById('export-video-progress-bar');
const exportVideoFormatBadge = document.getElementById('export-video-format-badge');
const btnStartExportVideo = document.getElementById('btn-start-export-video');
const textStartExportVideo = document.getElementById('text-start-export-video');

let socialVideoExportPresenter = null;
let socialVideoExportBg = 'blue'; // 'blue' (#0000FF Chroma) | 'black' (#000000 Puro)
let socialVideoExportPreset = 'center-left'; // center-left | center-right | obs-left | obs-right
let socialVideoExportHoldSec = 5;
let socialVideoPreviewRafId = null;
let isExportingSocialVideo = false;
let socialVideoAssetsPromise = null;

function createCubicBezierEase(x1, y1, x2, y2) {
  const sampleCurveX = (u) => ((1 - 3 * x2 + 3 * x1) * u + (3 * x2 - 6 * x1)) * u * u + (3 * x1) * u;
  const sampleCurveY = (u) => ((1 - 3 * y2 + 3 * y1) * u + (3 * y2 - 6 * y1)) * u * u + (3 * y1) * u;
  const sampleCurveDerivX = (u) => (3 * (1 - 3 * x2 + 3 * x1) * u + 2 * (3 * x2 - 6 * x1)) * u + 3 * x1;

  return (t) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    let u = t;
    for (let i = 0; i < 6; i++) {
      const err = sampleCurveX(u) - t;
      if (Math.abs(err) < 1e-6) break;
      const d = sampleCurveDerivX(u);
      if (Math.abs(d) < 1e-6) break;
      u -= err / d;
    }
    if (u < 0 || u > 1 || !Number.isFinite(u)) {
      let lo = 0;
      let hi = 1;
      u = t;
      for (let i = 0; i < 12; i++) {
        const x = sampleCurveX(u);
        if (x < t) lo = u; else hi = u;
        u = 0.5 * (lo + hi);
      }
    }
    return sampleCurveY(Math.max(0, Math.min(1, u)));
  };
}

// Curva exacta de overlay.css: cubic-bezier(0.22, 1, 0.36, 1)
const socialOverlayEase = createCubicBezierEase(0.22, 1, 0.36, 1);
const shimmerEaseInOut = createCubicBezierEase(0.42, 0, 0.58, 1);

function hexToRgbaSocial(hex, alpha) {
  const raw = String(hex || '#00ff66').trim();
  const clean = raw.replace(/^#/, '');
  let r = 0;
  let g = 255;
  let b = 102;
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    r = parseInt(clean[0] + clean[0], 16);
    g = parseInt(clean[1] + clean[1], 16);
    b = parseInt(clean[2] + clean[2], 16);
  } else if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    r = parseInt(clean.slice(0, 2), 16);
    g = parseInt(clean.slice(2, 4), 16);
    b = parseInt(clean.slice(4, 6), 16);
  }
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function formatSocialNicknameOverlay(nick) {
  if (!nick) return '';
  let s = String(nick).trim();
  if (!s) return '';
  if (!s.startsWith('“') && !s.startsWith('"')) s = `“${s}`;
  if (!s.endsWith('”') && !s.endsWith('"')) s = `${s}”`;
  return s;
}

function loadImageAssetForCanvas(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`No se pudo cargar el recurso ${src}`));
    img.src = src;
  });
}

function loadSocialVideoAssets() {
  if (socialVideoAssetsPromise) return socialVideoAssetsPromise;
  socialVideoAssetsPromise = (async () => {
    try {
      if (document.fonts && typeof document.fonts.load === 'function') {
        await Promise.allSettled([
          document.fonts.load('800 46px Rajdhani'),
          document.fonts.load('700 26px Rajdhani'),
          document.fonts.load('700 24px Rajdhani')
        ]);
      }
    } catch (e) {}

    const [frameImg, kickImg, youtubeImg] = await Promise.all([
      loadImageAssetForCanvas('/assets/overlay-frame-clean.png'),
      loadImageAssetForCanvas('/assets/logo-kick.png'),
      loadImageAssetForCanvas('/assets/logo-youtube.svg')
    ]);
    return { frameImg, kickImg, youtubeImg };
  })().catch((err) => {
    socialVideoAssetsPromise = null;
    throw err;
  });
  return socialVideoAssetsPromise;
}

function pickSupportedSocialVideoMime() {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return { mimeType: '', ext: 'webm', label: 'WEBM' };
  }
  const candidates = [
    { mimeType: 'video/mp4;codecs=avc1.640028', ext: 'mp4', label: 'MP4 (H.264)' },
    { mimeType: 'video/mp4;codecs=avc1.4d4028', ext: 'mp4', label: 'MP4 (H.264)' },
    { mimeType: 'video/mp4;codecs=avc1.42E01E', ext: 'mp4', label: 'MP4 (H.264)' },
    { mimeType: 'video/mp4', ext: 'mp4', label: 'MP4' },
    { mimeType: 'video/webm;codecs=vp9', ext: 'webm', label: 'WEBM (VP9)' },
    { mimeType: 'video/webm;codecs=vp8', ext: 'webm', label: 'WEBM (VP8)' },
    { mimeType: 'video/webm', ext: 'webm', label: 'WEBM' }
  ];
  for (const c of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(c.mimeType)) return c;
    } catch (e) {}
  }
  return { mimeType: '', ext: 'webm', label: 'WEBM' };
}

function measureTrackedTextWidth(ctx, text, letterSpacingPx) {
  const str = String(text || '');
  if (!str) return 0;
  if ('letterSpacing' in ctx) {
    ctx.letterSpacing = `${letterSpacingPx}px`;
    return ctx.measureText(str).width;
  }
  let w = 0;
  for (let i = 0; i < str.length; i++) {
    w += ctx.measureText(str[i]).width;
    if (i < str.length - 1) w += letterSpacingPx;
  }
  return w;
}

function truncateTrackedText(ctx, text, maxWidth, letterSpacingPx) {
  const str = String(text || '');
  if (!str || maxWidth <= 0) return '';
  if (measureTrackedTextWidth(ctx, str, letterSpacingPx) <= maxWidth) return str;
  const ellipsis = '…';
  let lo = 0;
  let hi = str.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    const candidate = str.slice(0, mid).trimEnd() + ellipsis;
    if (measureTrackedTextWidth(ctx, candidate, letterSpacingPx) <= maxWidth) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return str.slice(0, lo).trimEnd() + ellipsis;
}

function fillTrackedText(ctx, text, x, y, letterSpacingPx, align) {
  const str = String(text || '');
  if (!str) return;
  if ('letterSpacing' in ctx) {
    ctx.letterSpacing = `${letterSpacingPx}px`;
    ctx.textAlign = align || 'left';
    ctx.fillText(str, x, y);
    ctx.letterSpacing = '0px';
    return;
  }
  const totalW = measureTrackedTextWidth(ctx, str, letterSpacingPx);
  let cursorX = x;
  if (align === 'right') cursorX = x - totalW;
  else if (align === 'center') cursorX = x - totalW / 2;
  ctx.textAlign = 'left';
  for (let i = 0; i < str.length; i++) {
    ctx.fillText(str[i], cursorX, y);
    cursorX += ctx.measureText(str[i]).width + letterSpacingPx;
  }
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

// Dibuja la tarjeta 1024x275 (con padding de 30px) en un canvas offscreen para que la opacidad de entrada/salida sea 100% idéntica a CSS
const SOCIAL_CARD_W = 1024;
const SOCIAL_CARD_H = 275;
const SOCIAL_CARD_PAD = 30;
let socialCardOffscreenCanvas = null;

function renderSocialCardLayer(presenter, assets, cardElapsedSec, bgMode = 'black') {
  if (!socialCardOffscreenCanvas) {
    socialCardOffscreenCanvas = document.createElement('canvas');
    socialCardOffscreenCanvas.width = SOCIAL_CARD_W + SOCIAL_CARD_PAD * 2;
    socialCardOffscreenCanvas.height = SOCIAL_CARD_H + SOCIAL_CARD_PAD * 2;
  }
  const c = socialCardOffscreenCanvas;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);

  const ox = SOCIAL_CARD_PAD;
  const oy = SOCIAL_CARD_PAD;

  // 1. Marco Principal (/assets/overlay-frame-clean.png)
  // En modo Azul Chroma quitamos la sombra exterior negra para que el recorte Chroma Key sea 100% limpio sin halo azul oscuro
  ctx.save();
  if (bgMode !== 'blue') {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 6;
  }
  ctx.drawImage(assets.frameImg, ox, oy, SOCIAL_CARD_W, SOCIAL_CARD_H);
  ctx.restore();

  // 2. Brillo cyber dinámico (.cyber-shimmer -> 70, 60, 890x110, shimmerSweep 6s)
  // Inicia el primer destello suave a los 0.45s de aparecer para que siempre brille en el clip exportado
  const shimmerTime = Math.max(0, cardElapsedSec - 0.45);
  const shimmerCyclePos = (shimmerTime % 6) / 6; // 0..1
  if (cardElapsedSec >= 0.45 && shimmerCyclePos <= 0.25) {
    const sweepProgress = shimmerEaseInOut(shimmerCyclePos / 0.25);
    const leftPct = -1.2 + (3.2 * sweepProgress); // -120% -> +200%
    const boxX = ox + 70;
    const boxY = oy + 60;
    const boxW = 890;
    const boxH = 110;
    const beamW = boxW * 0.6;
    const beamH = boxH * 2.0;
    const beamX = boxX + leftPct * boxW;
    const beamY = boxY - boxH * 0.5;

    ctx.save();
    drawRoundedRectPath(ctx, boxX, boxY, boxW, boxH, 4);
    ctx.clip();
    ctx.translate(beamX + beamW / 2, beamY + beamH / 2);
    ctx.rotate((25 * Math.PI) / 180);
    const grad = ctx.createLinearGradient(-beamW / 2, 0, beamW / 2, 0);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    grad.addColorStop(0.4, 'rgba(255, 255, 255, 0.05)');
    grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.25)');
    grad.addColorStop(0.6, 'rgba(255, 255, 255, 0.05)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(-beamW / 2, -beamH / 2, beamW, beamH);
    ctx.restore();
  }

  // 3. Fila Superior: Nombre y Apodo (.overlay-top-row: top 72, left 82, width 885, height 96, padding 0 10px)
  const topLeftX = ox + 92;
  const topRightX = ox + 82 + 885 - 10; // 957
  const topCenterY = oy + 72 + 48 + 2; // 122 (centrado óptico exacto para Rajdhani uppercase)
  const accent = (presenter && presenter.accentColor) || '#00ff66';
  const nickText = formatSocialNicknameOverlay(presenter ? presenter.nickname : '').toUpperCase();
  const nameRaw = String((presenter && presenter.name) || 'PRESENTER').toUpperCase();

  ctx.save();
  ctx.font = '800 46px "Rajdhani", sans-serif';
  ctx.textBaseline = 'middle';

  let nickWidth = 0;
  if (nickText) {
    nickWidth = measureTrackedTextWidth(ctx, nickText, 2);
    // Doble halo neon + sombra negra exactamente igual que .presenter-nickname
    ctx.fillStyle = accent;

    ctx.shadowColor = hexToRgbaSocial(accent, 0.42);
    ctx.shadowBlur = 25;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    fillTrackedText(ctx, nickText, topRightX, topCenterY, 2, 'right');

    ctx.shadowColor = hexToRgbaSocial(accent, 0.72);
    ctx.shadowBlur = 12;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    fillTrackedText(ctx, nickText, topRightX, topCenterY, 2, 'right');

    ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 2;
    fillTrackedText(ctx, nickText, topRightX, topCenterY, 2, 'right');
  }

  const maxNameWidth = nickText
    ? Math.max(180, Math.min(630, (topRightX - topLeftX) - nickWidth - 20))
    : 855;
  const finalName = truncateTrackedText(ctx, nameRaw, maxNameWidth, 1.5);

  ctx.fillStyle = '#FFFFFF';
  ctx.shadowColor = 'rgba(255, 255, 255, 0.25)';
  ctx.shadowBlur = 15;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  fillTrackedText(ctx, finalName, topLeftX, topCenterY, 1.5, 'left');

  ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 3;
  fillTrackedText(ctx, finalName, topLeftX, topCenterY, 1.5, 'left');
  ctx.restore();

  // 4. Fila Inferior Izquierda: Logos oficiales de Kick + YouTube + Handle (.overlay-bottom-left: top 184, left 84, height 46)
  const botLeftX = ox + 84;
  const botLeftCenterY = oy + 184 + 23;
  const kickH = 27;
  const aspectKick = (assets.kickImg.naturalWidth && assets.kickImg.naturalHeight)
    ? (assets.kickImg.naturalWidth / assets.kickImg.naturalHeight)
    : 3.1;
  const kickW = Math.min(120, Math.round(kickH * aspectKick));

  ctx.save();
  ctx.shadowColor = 'rgba(83, 252, 24, 0.7)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  ctx.drawImage(assets.kickImg, botLeftX, Math.round(botLeftCenterY - kickH / 2), kickW, kickH);
  ctx.restore();

  let handleStartX = botLeftX + kickW + 20;
  if (assets.youtubeImg) {
    const sepX = botLeftX + kickW + 10;
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.fillRect(sepX, Math.round(botLeftCenterY - 10), 2, 20);
    ctx.restore();

    const ytH = 25;
    const aspectYt = (assets.youtubeImg.naturalWidth && assets.youtubeImg.naturalHeight)
      ? (assets.youtubeImg.naturalWidth / assets.youtubeImg.naturalHeight)
      : (64 / 45);
    const ytW = Math.min(44, Math.round(ytH * aspectYt));
    const ytX = sepX + 12;

    ctx.save();
    ctx.shadowColor = 'rgba(255, 0, 0, 0.65)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    ctx.drawImage(assets.youtubeImg, ytX, Math.round(botLeftCenterY - ytH / 2), ytW, ytH);
    ctx.restore();

    handleStartX = ytX + ytW + 18;
  }

  const handleRaw = String((presenter && presenter.handle) || '').toUpperCase();
  if (handleRaw) {
    ctx.save();
    ctx.font = '700 26px "Rajdhani", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 2;
    const handleText = truncateTrackedText(ctx, handleRaw, 300, 1.5);
    fillTrackedText(ctx, handleText, handleStartX, botLeftCenterY + 1, 1.5, 'left');
    ctx.restore();
  }

  // 5. Fila Inferior Derecha: Rol / Cargo (.overlay-bottom-right: top 180, left 815, width 140, height 52)
  const roleRaw = String((presenter && presenter.role) || '').toUpperCase();
  if (roleRaw) {
    ctx.save();
    ctx.font = '700 24px "Rajdhani", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#E2E8F0';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 2;
    const roleText = truncateTrackedText(ctx, roleRaw, 136, 2.5);
    fillTrackedText(ctx, roleText, ox + 815 + 70, oy + 180 + 26 + 1, 2.5, 'center');
    ctx.restore();
  }

  return c;
}

function getSocialVideoTimeline(holdSec) {
  const leadIn = 0.15;
  const enterDur = 0.55;
  const holdDur = Math.max(1, Number(holdSec) || 5);
  const exitDur = 0.55;
  const leadOut = 0.30;
  const totalDur = leadIn + enterDur + holdDur + exitDur + leadOut;
  return { leadIn, enterDur, holdDur, exitDur, leadOut, totalDur };
}

function getSocialVideoBgHex(bgMode) {
  return bgMode === 'blue' ? '#0000FF' : '#000000';
}

function drawSocialVideoFrame(targetCtx, stageW, stageH, presenter, assets, elapsedSec, preset, holdSec, bgMode = socialVideoExportBg) {
  // Fondo infinito puro (#0000FF Azul Chroma o #000000 Negro Puro) en todo el lienzo
  targetCtx.save();
  targetCtx.globalAlpha = 1;
  targetCtx.fillStyle = getSocialVideoBgHex(bgMode);
  targetCtx.fillRect(0, 0, stageW, stageH);

  const tl = getSocialVideoTimeline(holdSec);
  let opacity = 0;
  let slideOffsetCardUnits = 0; // En px del espacio de la tarjeta (120px igual que CSS)
  let phase = 'NEGRO';
  let cardElapsed = 0;

  const isRightDir = preset === 'center-right' || preset === 'obs-right';
  const dirSign = isRightDir ? 1 : -1;

  if (elapsedSec < tl.leadIn) {
    opacity = 0;
    slideOffsetCardUnits = dirSign * 120;
    phase = 'INICIO';
  } else if (elapsedSec < tl.leadIn + tl.enterDur) {
    const p = (elapsedSec - tl.leadIn) / tl.enterDur;
    const eased = socialOverlayEase(p);
    opacity = eased;
    slideOffsetCardUnits = dirSign * 120 * (1 - eased);
    cardElapsed = elapsedSec - tl.leadIn;
    phase = 'ENTRADA';
  } else if (elapsedSec < tl.leadIn + tl.enterDur + tl.holdDur) {
    opacity = 1;
    slideOffsetCardUnits = 0;
    cardElapsed = elapsedSec - tl.leadIn;
    phase = 'EN PANTALLA';
  } else if (elapsedSec < tl.leadIn + tl.enterDur + tl.holdDur + tl.exitDur) {
    const p = (elapsedSec - (tl.leadIn + tl.enterDur + tl.holdDur)) / tl.exitDur;
    const eased = socialOverlayEase(p);
    opacity = 1 - eased;
    slideOffsetCardUnits = dirSign * 120 * eased;
    cardElapsed = elapsedSec - tl.leadIn;
    phase = 'SALIDA';
  } else {
    opacity = 0;
    slideOffsetCardUnits = dirSign * 120;
    phase = 'FINALIZADO';
  }

  if (opacity > 0.002) {
    const cardLayer = renderSocialCardLayer(presenter, assets, cardElapsed, bgMode);
    const stageRatio = stageW / 1920; // 1.0 para Full HD 1920x1080, 0.5 para preview 960x540

    const rawObsScale = (currentLiveState && Number(currentLiveState.scale)) || 65;
    const obsScale = rawObsScale > 3 ? (rawObsScale / 100) : rawObsScale;
    const cardScale = (preset === 'center-left' || preset === 'center-right') ? 1.0 : obsScale;
    const finalScale = cardScale * stageRatio;

    // Coordenadas de reposo en espacio 1920x1080
    let baseX1920 = (1920 - SOCIAL_CARD_W * cardScale) / 2;
    let baseY1920 = (1080 - SOCIAL_CARD_H * cardScale) / 2;

    if (preset === 'obs-left') {
      baseX1920 = 45;
      baseY1920 = 1080 - 40 - SOCIAL_CARD_H * cardScale;
    } else if (preset === 'obs-right') {
      baseX1920 = 1920 - 45 - SOCIAL_CARD_W * cardScale;
      baseY1920 = 1080 - 40 - SOCIAL_CARD_H * cardScale;
    }

    // CSS: transform: scale(cardScale) translateX(±120px) => desplazamiento real en 1920x1080 es slideOffsetCardUnits * cardScale
    const drawX = (baseX1920 + slideOffsetCardUnits * cardScale) * stageRatio - SOCIAL_CARD_PAD * finalScale;
    const drawY = baseY1920 * stageRatio - SOCIAL_CARD_PAD * finalScale;
    const drawW = cardLayer.width * finalScale;
    const drawH = cardLayer.height * finalScale;

    targetCtx.globalAlpha = Math.max(0, Math.min(1, opacity));
    targetCtx.imageSmoothingEnabled = true;
    targetCtx.imageSmoothingQuality = 'high';
    targetCtx.drawImage(cardLayer, drawX, drawY, drawW, drawH);
  }

  targetCtx.restore();
  return phase;
}

function stopSocialVideoPreviewLoop() {
  if (socialVideoPreviewRafId !== null) {
    cancelAnimationFrame(socialVideoPreviewRafId);
    socialVideoPreviewRafId = null;
  }
}

function syncSocialVideoModalButtonsUI() {
  const isBlue = socialVideoExportBg === 'blue';

  if (exportVideoBgGroup) {
    exportVideoBgGroup.querySelectorAll('.export-bg-btn').forEach((btn) => {
      const mode = btn.dataset.exportBg;
      const active = mode === socialVideoExportBg;
      if (mode === 'blue') {
        btn.className = active
          ? 'export-bg-btn px-2.5 py-1.5 rounded-lg text-[11px] font-chakra font-bold bg-blue-600 text-white border border-blue-400 shadow-[0_0_12px_rgba(37,99,235,0.45)] flex items-center justify-center gap-1.5 transition-all cursor-pointer'
          : 'export-bg-btn px-2.5 py-1.5 rounded-lg text-[11px] font-chakra font-bold bg-cyber-card border border-cyber-border text-gray-300 hover:text-white flex items-center justify-center gap-1.5 transition-all cursor-pointer';
      } else {
        btn.className = active
          ? 'export-bg-btn px-2.5 py-1.5 rounded-lg text-[11px] font-chakra font-bold bg-black text-cyber-green border border-cyber-green shadow-[0_0_12px_rgba(0,255,102,0.3)] flex items-center justify-center gap-1.5 transition-all cursor-pointer'
          : 'export-bg-btn px-2.5 py-1.5 rounded-lg text-[11px] font-chakra font-bold bg-cyber-card border border-cyber-border text-gray-300 hover:text-white flex items-center justify-center gap-1.5 transition-all cursor-pointer';
      }
    });
  }
  if (exportVideoBgCaption) {
    exportVideoBgCaption.textContent = isBlue
      ? 'Vista previa exacta (Fondo Azul Chroma #0000FF)'
      : 'Vista previa exacta (Fondo Negro Infinito #000000)';
  }
  if (exportVideoBgBadge) {
    exportVideoBgBadge.textContent = isBlue ? '#0000FF Chroma' : '#000000 Puro';
    exportVideoBgBadge.className = isBlue
      ? 'px-1.5 py-0.5 rounded bg-blue-600/25 border border-blue-400/60 text-blue-300 font-bold'
      : 'px-1.5 py-0.5 rounded bg-black border border-cyber-border text-gray-300';
  }
  if (canvasExportVideoPreview) {
    canvasExportVideoPreview.style.backgroundColor = getSocialVideoBgHex(socialVideoExportBg);
  }
  if (exportVideoPresetGroup) {
    exportVideoPresetGroup.querySelectorAll('.export-preset-btn').forEach((btn) => {
      const active = btn.dataset.exportPreset === socialVideoExportPreset;
      btn.className = active
        ? 'export-preset-btn px-2 py-1.5 rounded-lg text-[11px] font-chakra font-bold bg-cyber-green text-black shadow-[0_0_10px_rgba(0,255,102,0.3)] transition-all cursor-pointer'
        : 'export-preset-btn px-2 py-1.5 rounded-lg text-[11px] font-chakra font-bold bg-cyber-card border border-cyber-border text-gray-300 hover:text-white transition-all cursor-pointer';
    });
  }
  if (exportVideoDurationGroup) {
    exportVideoDurationGroup.querySelectorAll('.export-dur-btn').forEach((btn) => {
      const active = Number(btn.dataset.exportDuration) === Number(socialVideoExportHoldSec);
      btn.className = active
        ? 'export-dur-btn px-2 py-1.5 rounded-lg text-[11px] font-chakra font-bold bg-cyber-green text-black shadow-[0_0_10px_rgba(0,255,102,0.3)] transition-all cursor-pointer'
        : 'export-dur-btn px-2 py-1.5 rounded-lg text-[11px] font-chakra font-bold bg-cyber-card border border-cyber-border text-gray-300 hover:text-white transition-all cursor-pointer';
    });
  }
}

async function playSocialVideoPreviewOnce() {
  if (!socialVideoExportPresenter || !canvasExportVideoPreview || isExportingSocialVideo) return;
  stopSocialVideoPreviewLoop();

  const ctx = canvasExportVideoPreview.getContext('2d');
  ctx.fillStyle = getSocialVideoBgHex(socialVideoExportBg);
  ctx.fillRect(0, 0, canvasExportVideoPreview.width, canvasExportVideoPreview.height);

  try {
    const assets = await loadSocialVideoAssets();
    // En la vista previa acotamos la espera visual a máx 2.2s para ver entrada + brillo + salida rápido (la descarga usa la duración completa elegida)
    const previewHold = Math.min(2.4, socialVideoExportHoldSec);
    const tl = getSocialVideoTimeline(previewHold);
    const startTs = performance.now();

    const tick = (now) => {
      try {
        if (isExportingSocialVideo || !modalExportSocialVideo || modalExportSocialVideo.classList.contains('hidden')) {
          stopSocialVideoPreviewLoop();
          return;
        }
        const elapsed = (now - startTs) / 1000;
        const phase = drawSocialVideoFrame(
          ctx,
          canvasExportVideoPreview.width,
          canvasExportVideoPreview.height,
          socialVideoExportPresenter,
          assets,
          elapsed,
          socialVideoExportPreset,
          previewHold
        );
        if (exportVideoPhaseBadge) exportVideoPhaseBadge.textContent = phase;

        if (elapsed < tl.totalDur) {
          socialVideoPreviewRafId = requestAnimationFrame(tick);
        } else {
          // Dejar visible un frame estático limpio al terminar el preview para que el usuario vea el diseño
          drawSocialVideoFrame(
            ctx,
            canvasExportVideoPreview.width,
            canvasExportVideoPreview.height,
            socialVideoExportPresenter,
            assets,
            tl.leadIn + tl.enterDur + 0.9,
            socialVideoExportPreset,
            previewHold
          );
          if (exportVideoPhaseBadge) exportVideoPhaseBadge.textContent = 'LISTO';
          socialVideoPreviewRafId = null;
        }
      } catch (frameErr) {
        stopSocialVideoPreviewLoop();
        console.error('Error renderizando frame de vista previa:', frameErr);
        showToast(`❌ Error en vista previa: ${frameErr.message}`, 'error');
      }
    };
    socialVideoPreviewRafId = requestAnimationFrame(tick);
  } catch (err) {
    console.error('Error cargando vista previa de video:', err);
    showToast('❌ No se pudieron cargar los gráficos del recuadro', 'error');
  }
}

function openSocialVideoExportModal(presenter, defaultPreset = 'center-left') {
  if (!presenter || !modalExportSocialVideo) {
    showToast('⚠️ Selecciona un presentador primero', 'error');
    return;
  }

  socialVideoExportPresenter = { ...presenter };
  socialVideoExportPreset = defaultPreset || 'center-left';
  socialVideoExportHoldSec = [3, 5, 8, 10].includes(Number(currentAutoHide)) ? Number(currentAutoHide) : 5;

  if (exportVideoPresenterSubtitle) {
    const nickPart = presenter.nickname ? ` • ${formatSocialNicknameOverlay(presenter.nickname)}` : '';
    const handlePart = presenter.handle ? ` • ${presenter.handle}` : '';
    exportVideoPresenterSubtitle.textContent = `${(presenter.name || 'Presentador').toUpperCase()}${nickPart}${handlePart}`;
  }

  const fmt = pickSupportedSocialVideoMime();
  if (exportVideoFormatBadge) {
    exportVideoFormatBadge.textContent = fmt.label;
  }

  if (exportVideoProgressBox) exportVideoProgressBox.classList.add('hidden');
  if (exportVideoProgressBar) exportVideoProgressBar.style.width = '0%';
  if (exportVideoProgressPct) exportVideoProgressPct.textContent = '0%';

  syncSocialVideoModalButtonsUI();

  modalExportSocialVideo.classList.remove('hidden');
  modalExportSocialVideo.classList.add('flex');
  refreshIcons();
  playSocialVideoPreviewOnce();
}

function closeSocialVideoExportModal() {
  if (isExportingSocialVideo) return;
  stopSocialVideoPreviewLoop();
  if (modalExportSocialVideo) {
    modalExportSocialVideo.classList.add('hidden');
    modalExportSocialVideo.classList.remove('flex');
  }
}

async function startSocialVideoRecordingAndDownload() {
  if (isExportingSocialVideo || !socialVideoExportPresenter) return;
  if (typeof MediaRecorder === 'undefined') {
    showToast('❌ Tu navegador no soporta exportación de video (usa Chrome o Edge actualizado)', 'error');
    return;
  }

  isExportingSocialVideo = true;
  stopSocialVideoPreviewLoop();

  if (btnStartExportVideo) {
    btnStartExportVideo.disabled = true;
    btnStartExportVideo.classList.add('opacity-60', 'pointer-events-none');
  }
  if (btnCancelExportVideoModal) btnCancelExportVideoModal.disabled = true;
  if (btnCloseExportVideoModal) btnCloseExportVideoModal.disabled = true;
  if (textStartExportVideo) textStartExportVideo.textContent = 'GRABANDO VIDEO...';
  if (exportVideoProgressBox) exportVideoProgressBox.classList.remove('hidden');
  if (exportVideoProgressBar) exportVideoProgressBar.style.width = '2%';
  if (exportVideoProgressPct) exportVideoProgressPct.textContent = '0%';
  if (exportVideoProgressLabel) exportVideoProgressLabel.textContent = '🎬 Preparando recursos en Full HD 60fps...';

  try {
    const assets = await loadSocialVideoAssets();
    const fmt = pickSupportedSocialVideoMime();

    const recordCanvas = document.createElement('canvas');
    recordCanvas.width = 1920;
    recordCanvas.height = 1080;
    const recordCtx = recordCanvas.getContext('2d', { alpha: false });
    const previewCtx = canvasExportVideoPreview ? canvasExportVideoPreview.getContext('2d') : null;

    // Frame inicial negro puro
    drawSocialVideoFrame(recordCtx, 1920, 1080, socialVideoExportPresenter, assets, 0, socialVideoExportPreset, socialVideoExportHoldSec);

    const stream = recordCanvas.captureStream(60);
    const recorderOpts = { videoBitsPerSecond: 12000000 };
    if (fmt.mimeType) recorderOpts.mimeType = fmt.mimeType;

    let recorder;
    try {
      recorder = new MediaRecorder(stream, recorderOpts);
    } catch (e) {
      recorder = new MediaRecorder(stream);
    }

    const chunks = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    const recordingFinished = new Promise((resolve, reject) => {
      recorder.onstop = () => {
        const blobType = recorder.mimeType || fmt.mimeType || 'video/webm';
        resolve(new Blob(chunks, { type: blobType }));
      };
      recorder.onerror = (err) => reject(err && err.error ? err.error : new Error('Error en MediaRecorder'));
    });

    const tl = getSocialVideoTimeline(socialVideoExportHoldSec);
    recorder.start(100);

    const startTs = performance.now();

    await new Promise((resolve, reject) => {
      const renderStep = (now) => {
        try {
          const elapsed = (now - startTs) / 1000;
          const clampedElapsed = Math.min(elapsed, tl.totalDur);

          const phase = drawSocialVideoFrame(
            recordCtx,
            1920,
            1080,
            socialVideoExportPresenter,
            assets,
            clampedElapsed,
            socialVideoExportPreset,
            socialVideoExportHoldSec
          );

          // Espejar en vivo en el canvas de vista previa del modal
          if (previewCtx && canvasExportVideoPreview) {
            previewCtx.drawImage(recordCanvas, 0, 0, canvasExportVideoPreview.width, canvasExportVideoPreview.height);
          }

          const pct = Math.min(100, Math.round((clampedElapsed / tl.totalDur) * 100));
          if (exportVideoPhaseBadge) exportVideoPhaseBadge.textContent = phase;
          if (exportVideoProgressBar) exportVideoProgressBar.style.width = `${pct}%`;
          if (exportVideoProgressPct) exportVideoProgressPct.textContent = `${pct}%`;
          if (exportVideoProgressLabel) {
            exportVideoProgressLabel.textContent = `🎬 Grabando ${phase} (${clampedElapsed.toFixed(1)}s / ${tl.totalDur.toFixed(1)}s)...`;
          }

          if (elapsed < tl.totalDur) {
            requestAnimationFrame(renderStep);
          } else {
            // Asegurar último frame negro puro antes de cerrar
            drawSocialVideoFrame(recordCtx, 1920, 1080, socialVideoExportPresenter, assets, tl.totalDur, socialVideoExportPreset, socialVideoExportHoldSec);
            setTimeout(resolve, 90);
          }
        } catch (stepErr) {
          reject(stepErr);
        }
      };
      requestAnimationFrame(renderStep);
    });

    if (exportVideoProgressLabel) exportVideoProgressLabel.textContent = '💾 Empaquetando archivo descargable...';
    if (recorder.state !== 'inactive') recorder.stop();
    const videoBlob = await recordingFinished;
    stream.getTracks().forEach((t) => { try { t.stop(); } catch (e) {} });

    if (!videoBlob || videoBlob.size < 1000) {
      throw new Error('El video generado quedó vacío');
    }

    const actualExt = (videoBlob.type && videoBlob.type.includes('mp4')) ? 'mp4' : fmt.ext;
    const rawSlug = String(socialVideoExportPresenter.nickname || socialVideoExportPresenter.name || 'presentador')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase() || 'presentador';
    const bgTag = socialVideoExportBg === 'blue' ? 'azul' : 'negro';
    const fileName = `birraverde-redes-${rawSlug}-${socialVideoExportPreset}-${bgTag}.${actualExt}`;

    const dlUrl = URL.createObjectURL(videoBlob);
    const a = document.createElement('a');
    a.href = dlUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(dlUrl), 10000);

    showToast(`🎬 Video descargado (${(videoBlob.size / (1024 * 1024)).toFixed(2)} MB): ${fileName}`);
    if (exportVideoPhaseBadge) exportVideoPhaseBadge.textContent = 'DESCARGADO';
    if (exportVideoProgressLabel) exportVideoProgressLabel.textContent = `✅ ¡Listo! Archivo guardado: ${fileName}`;
  } catch (err) {
    console.error('Error exportando video del recuadro de redes:', err);
    showToast(`❌ Error generando el video: ${err.message || 'Intenta nuevamente'}`, 'error');
  } finally {
    isExportingSocialVideo = false;
    if (btnStartExportVideo) {
      btnStartExportVideo.disabled = false;
      btnStartExportVideo.classList.remove('opacity-60', 'pointer-events-none');
    }
    if (btnCancelExportVideoModal) btnCancelExportVideoModal.disabled = false;
    if (btnCloseExportVideoModal) btnCloseExportVideoModal.disabled = false;
    if (textStartExportVideo) textStartExportVideo.textContent = 'DESCARGAR VIDEO';
  }
}

if (btnExportVideoLeft) {
  btnExportVideoLeft.addEventListener('click', () => {
    const p = (currentLiveState.queue && currentLiveState.queue.left)
      || (selectQueueLeft && presentersList.find(x => x.id === selectQueueLeft.value))
      || presentersList[0];
    openSocialVideoExportModal(p, 'obs-left');
  });
}

if (btnExportVideoRight) {
  btnExportVideoRight.addEventListener('click', () => {
    const p = (currentLiveState.queue && currentLiveState.queue.right)
      || (selectQueueRight && presentersList.find(x => x.id === selectQueueRight.value))
      || presentersList[1]
      || presentersList[0];
    openSocialVideoExportModal(p, 'obs-right');
  });
}

if (btnCloseExportVideoModal) {
  btnCloseExportVideoModal.addEventListener('click', closeSocialVideoExportModal);
}
if (btnCancelExportVideoModal) {
  btnCancelExportVideoModal.addEventListener('click', closeSocialVideoExportModal);
}
if (modalExportSocialVideo) {
  modalExportSocialVideo.addEventListener('click', (e) => {
    if (e.target === modalExportSocialVideo && !isExportingSocialVideo) {
      closeSocialVideoExportModal();
    }
  });
}

if (btnReplayExportVideoPreview) {
  btnReplayExportVideoPreview.addEventListener('click', () => {
    playSocialVideoPreviewOnce();
  });
}

if (exportVideoBgGroup) {
  exportVideoBgGroup.querySelectorAll('.export-bg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (isExportingSocialVideo) return;
      socialVideoExportBg = btn.dataset.exportBg === 'black' ? 'black' : 'blue';
      syncSocialVideoModalButtonsUI();
      playSocialVideoPreviewOnce();
    });
  });
}

if (exportVideoPresetGroup) {
  exportVideoPresetGroup.querySelectorAll('.export-preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (isExportingSocialVideo) return;
      socialVideoExportPreset = btn.dataset.exportPreset || 'center-left';
      syncSocialVideoModalButtonsUI();
      playSocialVideoPreviewOnce();
    });
  });
}

if (exportVideoDurationGroup) {
  exportVideoDurationGroup.querySelectorAll('.export-dur-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (isExportingSocialVideo) return;
      socialVideoExportHoldSec = Number(btn.dataset.exportDuration) || 5;
      syncSocialVideoModalButtonsUI();
      playSocialVideoPreviewOnce();
    });
  });
}

if (btnStartExportVideo) {
  btnStartExportVideo.addEventListener('click', () => {
    startSocialVideoRecordingAndDownload();
  });
}

verifyCurrentSession();

// Inicialización
if (multicamGuestLink) multicamGuestLink.value = window.location.origin + '/guest';
if (multicamObsLink) multicamObsLink.value = window.location.origin + '/overlay';
loadFromLocalStorage();
updateSelectOptions();
renderPresentersGrid();
const savedTab = localStorage.getItem('birraverde_active_tab') || 'main';
switchMainTab(savedTab);
setTimeout(adjustPreviewScale, 100);
refreshIcons();