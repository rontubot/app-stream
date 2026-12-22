// overlay.js - Manejo de Overlays Duales y Escenas de Pantalla Completa
const socket = io();

// Slots de Lower Thirds
const slots = {
  left: {
    el: document.getElementById('slot-left'),
    name: document.querySelector('#slot-left .presenter-name'),
    nick: document.querySelector('#slot-left .presenter-nickname'),
    role: document.querySelector('#slot-left .presenter-role'),
    badge: document.querySelector('#slot-left .platform-badge'),
    handle: document.querySelector('#slot-left .presenter-handle'),
    hideTimeout: null
  },
  right: {
    el: document.getElementById('slot-right'),
    name: document.querySelector('#slot-right .presenter-name'),
    nick: document.querySelector('#slot-right .presenter-nickname'),
    role: document.querySelector('#slot-right .presenter-role'),
    badge: document.querySelector('#slot-right .platform-badge'),
    handle: document.querySelector('#slot-right .presenter-handle'),
    hideTimeout: null
  }
};

// Elementos de Escena Pantalla Completa
const sceneEl = document.getElementById('fullscreen-scene');
const sceneBadge = document.getElementById('scene-badge');
const sceneBadgeText = document.getElementById('scene-badge-text');
const sceneTitle = document.getElementById('scene-title');
const sceneSubtitle = document.getElementById('scene-subtitle');
const sceneTextBlock = document.getElementById('scene-text-block');
const sceneLogoWrapper = document.getElementById('scene-logo-wrapper');
const sceneLaser = document.getElementById('scene-laser');
const sceneRadarGlow = document.getElementById('scene-radar-glow');

// Elementos del Cronograma de Eventos en Pantallas de Espera (Máximo 2 en pantalla + barra de cola)
const sceneEventsScheduleWrap = document.getElementById('scene-events-schedule-wrap');
const sceneEventsVisibleGrid = document.getElementById('scene-events-visible-grid');
const sceneEventsQueueBar = document.getElementById('scene-events-queue-bar');

let currentEventCountdownState = {
  enabled: false,
  title: 'LA VELADA DEL CAOS',
  description: 'Transmisión especial en vivo • Prepárate para el gran evento',
  image: '',
  targetDate: '',
  targetTime: '22:00',
  targetTimestamp: null,
  events: []
};

let sceneHideTimeout = null;
let sceneTransitionTimer = null;
let sceneCleanupTimer = null;
let isSceneActive = false;
let currentSceneType = null;
let currentSceneTitle = '';
let currentSceneSubtitle = '';

// Elementos de la Tabla VS Boxeo (La Velada del Caos)
const vsOverlay = document.getElementById('vs-box-overlay');
const vsFightTitle = document.getElementById('vs-fight-title');
const vsFightSubtitle = document.getElementById('vs-fight-subtitle');

const vsF1CornerTag = document.getElementById('vs-f1-corner-tag');
const vsF1CornerText = document.getElementById('vs-f1-corner-text');
const vsF1Photo = document.getElementById('vs-f1-photo');
const vsF1Video = document.getElementById('vs-f1-video');
const vsF1Nick = document.getElementById('vs-f1-nick');
const vsF1Name = document.getElementById('vs-f1-name');
const vsF1Wins = document.getElementById('vs-f1-wins');
const vsF1Draws = document.getElementById('vs-f1-draws');
const vsF1Losses = document.getElementById('vs-f1-losses');
const vsF1Weight = document.getElementById('vs-f1-weight');
const vsF1Height = document.getElementById('vs-f1-height');

const vsF2CornerTag = document.getElementById('vs-f2-corner-tag');
const vsF2CornerText = document.getElementById('vs-f2-corner-text');
const vsF2Photo = document.getElementById('vs-f2-photo');
const vsF2Video = document.getElementById('vs-f2-video');
const vsF2Nick = document.getElementById('vs-f2-nick');
const vsF2Name = document.getElementById('vs-f2-name');
const vsF2Wins = document.getElementById('vs-f2-wins');
const vsF2Draws = document.getElementById('vs-f2-draws');
const vsF2Losses = document.getElementById('vs-f2-losses');
const vsF2Weight = document.getElementById('vs-f2-weight');
const vsF2Height = document.getElementById('vs-f2-height');

let vsHideTimeout = null;
let isVsActive = false;

function renderCornerTag(elTag, elText, corner) {
  if (!elTag) return;
  elTag.classList.remove('corner-red', 'corner-blue', 'corner-green', 'corner-gold');

  let c = corner || 'red';
  elTag.classList.add(`corner-${c}`);

  if (elText) {
    if (c === 'red') elText.textContent = 'ESQUINA ROJA';
    else if (c === 'blue') elText.textContent = 'ESQUINA AZUL';
    else if (c === 'green') elText.textContent = 'ESQUINA VERDE';
    else if (c === 'gold') elText.textContent = 'ESQUINA DORADA';
    else elText.textContent = `ESQUINA ${c.toUpperCase()}`;
  }
}

function isFighterVideoUrl(rawUrl) {
  const s = String(rawUrl || '').trim().toLowerCase();
  if (!s) return false;
  if (s.startsWith('data:video/')) return true;
  const clean = s.split('#')[0].split('?')[0];
  return /\.(mp4|webm|mov|m4v|ogv)$/.test(clean);
}

function isWebmVideoUrl(rawUrl) {
  const clean = String(rawUrl || '').trim().toLowerCase().split('#')[0].split('?')[0];
  return clean.endsWith('.webm') || clean.startsWith('data:video/webm');
}

function ensureVsVideoElement(imgEl, videoEl, fallbackId) {
  if (videoEl) return videoEl;
  if (!imgEl || !imgEl.parentElement) return null;
  const created = document.createElement('video');
  created.id = fallbackId;
  created.className = 'fighter-avatar-video is-hidden';
  created.setAttribute('autoplay', '');
  created.setAttribute('loop', '');
  created.setAttribute('muted', '');
  created.setAttribute('playsinline', '');
  created.setAttribute('preload', 'auto');
  imgEl.parentElement.insertBefore(created, imgEl.nextSibling);
  return created;
}

function playLoopingFighterVideo(videoEl) {
  if (!videoEl || !videoEl.src) return;
  videoEl.loop = true;
  videoEl.muted = true;
  videoEl.defaultMuted = true;
  videoEl.playsInline = true;
  videoEl.autoplay = true;
  videoEl.setAttribute('loop', '');
  videoEl.setAttribute('muted', '');
  videoEl.setAttribute('playsinline', '');
  videoEl.setAttribute('autoplay', '');
  const p = videoEl.play();
  if (p && typeof p.catch === 'function') {
    p.catch(() => {});
  }
}

function setVsFighterMedia(imgEl, videoEl, rawUrl, fallbackId) {
  const url = String(rawUrl || '').trim();
  const targetVideo = ensureVsVideoElement(imgEl, videoEl, fallbackId);

  if (isFighterVideoUrl(url) && targetVideo) {
    if (imgEl) {
      imgEl.classList.add('is-hidden');
      imgEl.style.display = 'none';
    }
    targetVideo.classList.remove('is-hidden', 'is-video-cover', 'is-video-contain');
    targetVideo.classList.add(isWebmVideoUrl(url) ? 'is-video-contain' : 'is-video-cover');
    targetVideo.style.display = 'block';

    if (!targetVideo.dataset.loopBound) {
      targetVideo.dataset.loopBound = '1';
      targetVideo.addEventListener('ended', () => {
        try { targetVideo.currentTime = 0; } catch (e) {}
        playLoopingFighterVideo(targetVideo);
      });
    }

    const srcChanged = targetVideo.getAttribute('data-src') !== url;
    if (srcChanged) {
      targetVideo.setAttribute('data-src', url);
      targetVideo.src = url;
      targetVideo.addEventListener('canplay', () => playLoopingFighterVideo(targetVideo), { once: true });
      targetVideo.addEventListener('loadeddata', () => playLoopingFighterVideo(targetVideo), { once: true });
      targetVideo.load();
    }
    playLoopingFighterVideo(targetVideo);
    return targetVideo;
  } else {
    if (targetVideo) {
      try { targetVideo.pause(); } catch (e) {}
      targetVideo.classList.add('is-hidden');
      targetVideo.style.display = 'none';
      targetVideo.removeAttribute('src');
      targetVideo.removeAttribute('data-src');
    }
    if (imgEl) {
      imgEl.classList.remove('is-hidden');
      imgEl.style.display = '';
      imgEl.src = url || '/assets/boxer-placeholder.svg';
    }
    return targetVideo;
  }
}

function showVsOverlay(fight) {
  if (!vsOverlay || !fight) return;

  if (vsHideTimeout) {
    clearTimeout(vsHideTimeout);
    vsHideTimeout = null;
  }

  // Título
  if (vsFightTitle) vsFightTitle.textContent = fight.title || 'PELEA ESTELAR';
  if (vsFightSubtitle) vsFightSubtitle.textContent = fight.subtitle || `${fight.category || 'PESO MEDIO'} • ${fight.rounds || '3 ROUNDS'}`;

  // Activar capa VS primero para que Chromium/OBS permita reproducción inmediata de <video>
  const wasAlreadyActive = isVsActive && vsOverlay.classList.contains('is-active');
  isVsActive = true;
  document.body.classList.add('vs-active');
  if (typeof stopAllOverlayTts === 'function') stopAllOverlayTts();
  else if ('speechSynthesis' in window) window.speechSynthesis.cancel();

  vsOverlay.classList.remove('is-exiting');
  if (!wasAlreadyActive) {
    vsOverlay.classList.remove('is-active');
    void vsOverlay.offsetWidth; // Reflow para disparar el SLAM de impacto
  }
  vsOverlay.classList.add('is-active');

  // Peleador 1
  const f1 = fight.fighter1 || {};
  if (vsF1Name) vsF1Name.textContent = f1.name || 'PELEADOR 1';
  if (vsF1Nick) vsF1Nick.textContent = f1.nickname ? `“${f1.nickname.replace(/["“”]/g, '')}”` : '';
  if (vsF1Weight) vsF1Weight.textContent = f1.weight || '-- KG';
  if (vsF1Height) vsF1Height.textContent = f1.height || '-- M';
  setVsFighterMedia(vsF1Photo, vsF1Video, f1.photo, 'vs-f1-video');
  if (vsF1Wins) vsF1Wins.textContent = f1.record?.wins ?? (f1.wins ?? 0);
  if (vsF1Draws) vsF1Draws.textContent = f1.record?.draws ?? (f1.draws ?? 0);
  if (vsF1Losses) vsF1Losses.textContent = f1.record?.losses ?? (f1.losses ?? 0);
  renderCornerTag(vsF1CornerTag, vsF1CornerText, f1.corner || 'red');

  // Peleador 2
  const f2 = fight.fighter2 || {};
  if (vsF2Name) vsF2Name.textContent = f2.name || 'PELEADOR 2';
  if (vsF2Nick) vsF2Nick.textContent = f2.nickname ? `“${f2.nickname.replace(/["“”]/g, '')}”` : '';
  if (vsF2Weight) vsF2Weight.textContent = f2.weight || '-- KG';
  if (vsF2Height) vsF2Height.textContent = f2.height || '-- M';
  setVsFighterMedia(vsF2Photo, vsF2Video, f2.photo, 'vs-f2-video');
  if (vsF2Wins) vsF2Wins.textContent = f2.record?.wins ?? (f2.wins ?? 0);
  if (vsF2Draws) vsF2Draws.textContent = f2.record?.draws ?? (f2.draws ?? 0);
  if (vsF2Losses) vsF2Losses.textContent = f2.record?.losses ?? (f2.losses ?? 0);
  renderCornerTag(vsF2CornerTag, vsF2CornerText, f2.corner || 'blue');
}

function hideVsOverlay() {
  if (!vsOverlay || !vsOverlay.classList.contains('is-active')) return;

  if (vsHideTimeout) {
    clearTimeout(vsHideTimeout);
    vsHideTimeout = null;
  }

  isVsActive = false;
  document.body.classList.remove('vs-active');
  vsOverlay.classList.remove('is-active');
  vsOverlay.classList.add('is-exiting');

  vsHideTimeout = setTimeout(() => {
    vsOverlay.classList.remove('is-exiting');
    if (vsF1Video) { try { vsF1Video.pause(); } catch (e) {} }
    if (vsF2Video) { try { vsF2Video.pause(); } catch (e) {} }
    vsHideTimeout = null;
  }, 480);
}

// Iconos oficiales
const PLATFORM_ICONS = {
  kick: `
    <span class="platform-badge kick-style">
      <svg class="kick-svg" viewBox="0 0 24 24" width="28" height="28" fill="#00ff66">
        <path d="M3 3h4v6h3V6h4v3h-3v6h3v3h-4v-3h-3v6H3V3zm15 3h3v12h-3V6z"/>
      </svg>
      KICK
    </span>
  `,
  twitch: `
    <span class="platform-badge modern-badge twitch-badge">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
        <path d="M2.149 0L.537 4.119v16.836h5.731V24h3.224l3.045-3.045h4.657l6.269-6.269V0H2.149zm19.164 13.612l-3.582 3.582H12l-3.045 3.045v-3.045H4.119V2.149h17.194v11.463zm-3.582-7.343v6.268h-2.149V6.269h2.149zm-5.731 0v6.268H9.851V6.269h2.15z"/>
      </svg>
      TWITCH
    </span>
  `,
  youtube: `
    <span class="platform-badge modern-badge youtube-badge">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
      </svg>
      YOUTUBE
    </span>
  `,
  x: `
    <span class="platform-badge modern-badge x-badge">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
      </svg>
      X
    </span>
  `,
  instagram: `
    <span class="platform-badge modern-badge instagram-badge">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
      </svg>
      INSTAGRAM
    </span>
  `,
  tiktok: `
    <span class="platform-badge modern-badge tiktok-badge">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
        <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.99v9.06c-.05 2.1-.8 4.17-2.2 5.76-1.4 1.58-3.4 2.53-5.5 2.58-1.76.04-3.52-.51-4.96-1.54-1.45-1.04-2.52-2.55-3.03-4.26-.51-1.71-.4-3.57.31-5.21.72-1.64 2-2.98 3.63-3.76.99-.47 2.08-.73 3.19-.77.16 0 .32 0 .48.02v4.06c-.34-.04-.69-.03-1.03.02-.91.13-1.76.62-2.34 1.34-.58.72-.85 1.64-.75 2.55.1 1 .64 1.91 1.48 2.47.84.56 1.89.73 2.87.46.98-.27 1.79-.98 2.22-1.91.24-.51.37-1.07.37-1.63V.02z"/>
      </svg>
      TIKTOK
    </span>
  `
};

function formatNickname(nick) {
  if (!nick) return '';
  nick = nick.trim();
  if (!nick.startsWith('“') && !nick.startsWith('"')) nick = `“${nick}`;
  if (!nick.endsWith('”') && !nick.endsWith('"')) nick = `${nick}”`;
  return nick;
}

function renderSlot(slotKey, presenter) {
  const s = slots[slotKey];
  if (!s || !presenter) return;

  s.name.textContent = presenter.name || 'PRESENTER';
  s.nick.textContent = formatNickname(presenter.nickname || '');
  s.role.textContent = presenter.role || '';
  s.handle.textContent = presenter.handle || '';

  // Todos los overlays muestran los logos oficiales de Kick + YouTube (multiplataforma)
  s.badge.innerHTML = `<img src="/assets/logo-kick.png" class="kick-logo-img" alt="KICK"><span class="platform-badge-sep"></span><img src="/assets/logo-youtube.svg" class="youtube-logo-img" alt="YOUTUBE">`;

  const accent = presenter.accentColor || '#00ff66';
  s.el.style.setProperty('--accent-color', accent);
  s.el.style.setProperty('--accent-glow', `${accent}B3`);
}

function showSlot(slotKey, presenter) {
  const s = slots[slotKey];
  if (!s || !presenter) return;

  if (s.hideTimeout) {
    clearTimeout(s.hideTimeout);
    s.hideTimeout = null;
  }

  renderSlot(slotKey, presenter);

  s.el.classList.remove('is-hiding');
  s.el.classList.remove('is-visible');
  void s.el.offsetWidth; // Trigger reflow

  s.el.classList.add('is-visible');
}

function hideSlot(slotKey) {
  const s = slots[slotKey];
  if (!s || !s.el.classList.contains('is-visible')) return;

  if (s.hideTimeout) {
    clearTimeout(s.hideTimeout);
    s.hideTimeout = null;
  }

  s.el.classList.remove('is-visible');
  s.el.classList.add('is-hiding');

  s.hideTimeout = setTimeout(() => {
    s.el.classList.remove('is-hiding');
    s.hideTimeout = null;
  }, 560);
}

// Obtener información normalizada y clases según el tipo de escena
function getSceneInfo(sceneData) {
  let badge = 'TRANSMISIÓN EN PAUSA';
  let title = sceneData.title || 'YA VOLVEMOS';
  let sub = sceneData.subtitle || 'Enseguida regresamos';
  let badgeClass = 'badge-brb';

  if (sceneData.type === 'starting') {
    badge = 'INICIANDO TRANSMISIÓN';
    if (!sceneData.title) title = 'ESTAMOS POR EMPEZAR';
    if (!sceneData.subtitle) sub = 'La transmisión comenzará en breve • Prepara tu birra';
    badgeClass = 'badge-starting';
  } else if (sceneData.type === 'ended') {
    badge = 'STREAM FINALIZADO';
    if (!sceneData.title) title = 'STREAM FINALIZADO';
    if (!sceneData.subtitle) sub = '¡Muchas gracias por acompañarnos hoy! • Nos vemos en el próximo stream';
    badgeClass = 'badge-ended';
  } else if (sceneData.type === 'brb') {
    badge = 'TRANSMISIÓN EN PAUSA';
    if (!sceneData.title) title = 'YA VOLVEMOS';
    if (!sceneData.subtitle) sub = 'Breve pausa comercial • Enseguida regresamos';
    badgeClass = 'badge-brb';
  }

  return { badge, title, sub, badgeClass, type: sceneData.type || 'brb' };
}

// Aplicar textos y estilos de badge en la escena
function applySceneContent(info) {
  if (sceneBadgeText) sceneBadgeText.textContent = info.badge;
  if (sceneTitle) sceneTitle.textContent = info.title;
  if (sceneSubtitle) sceneSubtitle.textContent = info.sub;

  if (sceneBadge) {
    sceneBadge.classList.remove('badge-starting', 'badge-brb', 'badge-ended');
    sceneBadge.classList.add(info.badgeClass);
  }

  renderEventCountdownOnScene();
}

function resolveEventTargetTimestamp(ev) {
  if (!ev) return null;
  if (typeof ev.targetTimestamp === 'number' && !isNaN(ev.targetTimestamp)) {
    return ev.targetTimestamp;
  }
  if (ev.targetTime && typeof ev.targetTime === 'string' && ev.targetTime.includes(':')) {
    const [hStr, mStr] = ev.targetTime.split(':');
    const h = parseInt(hStr, 10);
    const m = parseInt(mStr, 10);
    if (!isNaN(h) && !isNaN(m)) {
      const now = new Date();
      if (ev.targetDate && typeof ev.targetDate === 'string' && ev.targetDate.includes('-')) {
        const [yStr, moStr, dStr] = ev.targetDate.split('-');
        const y = parseInt(yStr, 10);
        const mo = parseInt(moStr, 10);
        const d = parseInt(dStr, 10);
        if (!isNaN(y) && !isNaN(mo) && !isNaN(d)) {
          return new Date(y, mo - 1, d, h, m, 0, 0).getTime();
        }
      }
      const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0, 0);
      if (target.getTime() < now.getTime() - 6 * 60 * 60 * 1000) {
        target.setDate(target.getDate() + 1);
      }
      return target.getTime();
    }
  }
  return null;
}

function formatEventDateLabel(dateStr, targetTs) {
  const MONTHS_ES = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
  let dObj = null;
  if (dateStr && typeof dateStr === 'string' && dateStr.includes('-')) {
    const [y, m, d] = dateStr.split('-').map(Number);
    if (!isNaN(y) && !isNaN(m) && !isNaN(d)) {
      dObj = new Date(y, m - 1, d);
    }
  } else if (typeof targetTs === 'number' && !isNaN(targetTs)) {
    dObj = new Date(targetTs);
  }
  if (!dObj) return 'HOY';

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const targetStart = new Date(dObj.getFullYear(), dObj.getMonth(), dObj.getDate()).getTime();
  const diffDays = Math.round((targetStart - todayStart) / 86400000);

  const dayNum = String(dObj.getDate()).padStart(2, '0');
  const monthName = MONTHS_ES[dObj.getMonth()] || '';
  if (diffDays === 0) return `HOY (${dayNum} ${monthName})`;
  if (diffDays === 1) return `MAÑANA (${dayNum} ${monthName})`;
  return `${dayNum} ${monthName} ${dObj.getFullYear()}`;
}

function escapeOverlayHtml(str) {
  return String(str || '').replace(/[&<>"']/g, (m) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[m]));
}

function getPublishedSortedOverlayEvents(evState) {
  if (!evState) return [];
  let raw = Array.isArray(evState.events) ? evState.events.filter(e => e && typeof e === 'object') : [];
  if (raw.length === 0 && evState.title) {
    raw = [{
      id: 'event-fallback-1',
      title: evState.title,
      description: evState.description || '',
      image: evState.image || '',
      targetDate: evState.targetDate || '',
      targetTime: evState.targetTime || '22:00',
      targetTimestamp: evState.targetTimestamp || null,
      published: true
    }];
  }

  const published = raw
    .filter(item => item.published !== false)
    .map((item, idx) => {
      const ts = resolveEventTargetTimestamp(item);
      return {
        ...item,
        id: item.id || `ev-pub-${idx}`,
        targetTimestamp: ts
      };
    });

  published.sort((a, b) => {
    const tsA = typeof a.targetTimestamp === 'number' ? a.targetTimestamp : Number.MAX_SAFE_INTEGER;
    const tsB = typeof b.targetTimestamp === 'number' ? b.targetTimestamp : Number.MAX_SAFE_INTEGER;
    if (tsA !== tsB) return tsA - tsB;
    return (a.createdAt || 0) - (b.createdAt || 0);
  });

  return published;
}

function tickEventCountdownOverlay() {
  if (!sceneEl || !sceneEventsVisibleGrid) return;
  if (!currentEventCountdownState || !currentEventCountdownState.enabled) return;

  const now = Date.now();
  const cards = sceneEventsVisibleGrid.querySelectorAll('.scene-event-card');
  cards.forEach((card) => {
    const rawTs = card.getAttribute('data-target-ts');
    const targetTs = rawTs ? Number(rawTs) : null;
    const remainingMs = (targetTs !== null && !isNaN(targetTs)) ? (targetTs - now) : 0;

    const daysEl = card.querySelector('.js-cd-days');
    const hoursEl = card.querySelector('.js-cd-hours');
    const minsEl = card.querySelector('.js-cd-minutes');
    const secsEl = card.querySelector('.js-cd-seconds');

    if (remainingMs > 0) {
      card.classList.remove('is-countdown-completed');
      const totalSeconds = Math.ceil(remainingMs / 1000);
      const days = Math.floor(totalSeconds / 86400);
      const hours = Math.floor((totalSeconds % 86400) / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;

      if (daysEl) daysEl.textContent = String(days).padStart(2, '0');
      if (hoursEl) hoursEl.textContent = String(hours).padStart(2, '0');
      if (minsEl) minsEl.textContent = String(minutes).padStart(2, '0');
      if (secsEl) secsEl.textContent = String(seconds).padStart(2, '0');
    } else {
      card.classList.add('is-countdown-completed');
      if (daysEl) daysEl.textContent = '00';
      if (hoursEl) hoursEl.textContent = '00';
      if (minsEl) minsEl.textContent = '00';
      if (secsEl) secsEl.textContent = '00';
    }
  });
}

function renderEventCountdownOnScene() {
  if (!sceneEl || !sceneEventsScheduleWrap || !sceneEventsVisibleGrid) return;

  const ev = currentEventCountdownState;
  const isWaitingScreen = !currentSceneType || ['starting', 'brb', 'ended'].includes(currentSceneType);
  const publishedEvents = getPublishedSortedOverlayEvents(ev);

  if (ev && ev.enabled && isWaitingScreen && publishedEvents.length > 0) {
    sceneEl.classList.add('has-event-countdown');

    // Solo mostrar máximo 2 eventos publicados en pantalla por orden del cronograma
    const visibleEvents = publishedEvents.slice(0, 2);
    // El resto (a partir del 3°) pasa a la cola
    const queuedEvents = publishedEvents.slice(2);

    sceneEventsVisibleGrid.classList.toggle('is-dual-events', visibleEvents.length === 2);

    sceneEventsVisibleGrid.innerHTML = visibleEvents.map((item, idx) => {
      const orderNum = idx + 1;
      const isPrimary = idx === 0;
      const hierarchyClass = isPrimary ? 'is-primary-event' : 'is-secondary-event';
      const targetTs = resolveEventTargetTimestamp(item);
      const dateLabel = formatEventDateLabel(item.targetDate, targetTs);
      const timeLabel = (item.targetTime || '').trim();
      const imgUrl = (item.image || '').trim();
      const hasImg = !!imgUrl;
      const tagLabel = isPrimary
        ? (visibleEvents.length > 1 ? 'PRÓXIMO EVENTO (#1)' : 'PRÓXIMO EVENTO')
        : `SIGUIENTE EN CRONOGRAMA (#${orderNum})`;

      return `
        <div class="scene-event-card ${hierarchyClass} ${hasImg ? '' : 'no-custom-image'}" data-event-id="${escapeOverlayHtml(item.id)}" data-target-ts="${targetTs || ''}">
          <div class="scene-event-shimmer"></div>
          <div class="scene-event-inner">
            <div class="scene-event-left">
              ${hasImg ? `
                <div class="scene-event-media">
                  <div class="scene-event-img-frame">
                    <img src="${escapeOverlayHtml(imgUrl)}" alt="" class="scene-event-img-blur">
                    <img src="${escapeOverlayHtml(imgUrl)}" alt="Evento" class="scene-event-img">
                  </div>
                </div>
              ` : ''}

              <div class="scene-event-details">
                <div class="scene-event-meta-row">
                  <span class="scene-event-tag">
                    <span class="scene-event-tag-dot"></span>
                    <span>${escapeOverlayHtml(tagLabel)}</span>
                  </span>
                  <span class="scene-event-time-pill">
                    📅 <strong>${escapeOverlayHtml(dateLabel)}</strong>
                  </span>
                  ${timeLabel ? `
                    <span class="scene-event-time-pill">
                      🕒 <strong>${escapeOverlayHtml(timeLabel)}</strong> HS
                    </span>
                  ` : ''}
                </div>

                <h2 class="scene-event-title">${escapeOverlayHtml(item.title || 'PRÓXIMO EVENTO EN VIVO')}</h2>
                ${item.description ? `<p class="scene-event-desc">${escapeOverlayHtml(item.description)}</p>` : ''}
              </div>
            </div>

            <div class="scene-event-right">
              <div class="scene-countdown-box">
                <div class="scene-countdown-label">⏳ TIEMPO RESTANTE</div>
                <div class="scene-countdown-grid">
                  <div class="scene-cd-unit">
                    <div class="scene-cd-digits js-cd-days">00</div>
                    <div class="scene-cd-unit-label">DÍAS</div>
                  </div>
                  <div class="scene-cd-sep">:</div>
                  <div class="scene-cd-unit">
                    <div class="scene-cd-digits js-cd-hours">00</div>
                    <div class="scene-cd-unit-label">HRS</div>
                  </div>
                  <div class="scene-cd-sep">:</div>
                  <div class="scene-cd-unit">
                    <div class="scene-cd-digits js-cd-minutes">00</div>
                    <div class="scene-cd-unit-label">MIN</div>
                  </div>
                  <div class="scene-cd-sep">:</div>
                  <div class="scene-cd-unit">
                    <div class="scene-cd-digits js-cd-seconds">00</div>
                    <div class="scene-cd-unit-label">SEG</div>
                  </div>
                </div>
              </div>

              <div class="scene-countdown-completed">
                <div class="scene-completed-badge">
                  <span class="scene-completed-dot"></span>
                  <span>¡TIEMPO COMPLETADO!</span>
                </div>
                <div class="scene-completed-title">ESTAMOS POR EMPEZAR</div>
                <div class="scene-completed-sub">Comenzamos en breve</div>
              </div>
            </div>
          </div>
        </div>
      `;
    }).join('');

    if (sceneEventsQueueBar) {
      if (queuedEvents.length > 0) {
        sceneEventsQueueBar.classList.add('has-queued-events');
        const pillsHtml = queuedEvents.map((qEv, qIdx) => {
          const scheduleOrder = qIdx + 3;
          const qTs = resolveEventTargetTimestamp(qEv);
          const qDate = formatEventDateLabel(qEv.targetDate, qTs);
          const qTime = qEv.targetTime ? ` • ${qEv.targetTime} HS` : '';
          return `
            <span class="scene-queue-pill">
              <span class="scene-queue-pill-order">#${scheduleOrder}</span>
              <span class="scene-queue-pill-title">${escapeOverlayHtml(qEv.title || 'EVENTO')}</span>
              <span class="scene-queue-pill-time">(${escapeOverlayHtml(qDate + qTime)})</span>
            </span>
          `;
        }).join('');

        sceneEventsQueueBar.innerHTML = `
          <span class="scene-queue-label">
            <span>⏳ EN COLA (${queuedEvents.length})</span>
          </span>
          ${pillsHtml}
        `;
      } else {
        sceneEventsQueueBar.classList.remove('has-queued-events');
        sceneEventsQueueBar.innerHTML = '';
      }
    }

    tickEventCountdownOverlay();
  } else {
    sceneEl.classList.remove('has-event-countdown');
    sceneEventsVisibleGrid.innerHTML = '';
    if (sceneEventsQueueBar) {
      sceneEventsQueueBar.classList.remove('has-queued-events');
      sceneEventsQueueBar.innerHTML = '';
    }
  }
}

setInterval(tickEventCountdownOverlay, 1000);

// Disparar animación de transición con escaneo láser minimalista de arriba a abajo
function triggerSceneTransition(info) {
  if (sceneTransitionTimer) {
    clearTimeout(sceneTransitionTimer);
    sceneTransitionTimer = null;
  }
  if (sceneCleanupTimer) {
    clearTimeout(sceneCleanupTimer);
    sceneCleanupTimer = null;
  }

  // 1. Activar la línea láser en primer plano barriendo de arriba a abajo
  if (sceneLaser) {
    sceneLaser.classList.remove('is-active');
    void sceneLaser.offsetWidth; // Trigger reflow
    sceneLaser.classList.add('is-active');
  }

  // 2. Justo al paso de la línea láser (~260ms) se coloca la nueva escena de inmediato
  // (sin recargas posteriores ni re-animaciones en los bloques)
  sceneTransitionTimer = setTimeout(() => {
    applySceneContent(info);
    sceneTransitionTimer = null;
  }, 260);

  // 3. Al completar el paso del láser por abajo (~720ms), se desactiva el láser
  sceneCleanupTimer = setTimeout(() => {
    if (sceneLaser) sceneLaser.classList.remove('is-active');
    sceneCleanupTimer = null;
  }, 720);
}

// Manejo de Escena Pantalla Completa
function showScene(sceneData) {
  if (!sceneEl) return;

  const info = getSceneInfo(sceneData);

  // Si había un temporizador de salida pendiente, cancelarlo
  if (sceneHideTimeout) {
    clearTimeout(sceneHideTimeout);
    sceneHideTimeout = null;
    sceneEl.classList.remove('is-exiting');
  }

  // Verificar si la escena ya está visible y activa en pantalla
  const isAlreadyActive = isSceneActive && 
                          sceneEl.classList.contains('is-active') && 
                          !sceneEl.classList.contains('is-exiting');

  // CASO A: Si ya estamos en una escena activa (ej: pasar de "ya vuelvo" a "stream finalizado")
  if (isAlreadyActive) {
    // Si la información no cambió, ignorar para evitar transiciones innecesarias
    if (currentSceneType === info.type && 
        currentSceneTitle === info.title && 
        currentSceneSubtitle === info.sub) {
      return;
    }

    currentSceneType = info.type;
    currentSceneTitle = info.title;
    currentSceneSubtitle = info.sub;

    // Ejecutar escaneo láser minimalista de arriba a abajo sin transparentar la pantalla
    triggerSceneTransition(info);
    return;
  }

  // CASO B: Entrada inicial desde escena inactiva / apagada
  isSceneActive = true;
  document.body.classList.add('scene-active');
  if (typeof stopAllOverlayTts === 'function') stopAllOverlayTts();
  else if ('speechSynthesis' in window) window.speechSynthesis.cancel();

  currentSceneType = info.type;
  currentSceneTitle = info.title;
  currentSceneSubtitle = info.sub;

  applySceneContent(info);

  if (sceneLaser) sceneLaser.classList.remove('is-active');

  sceneEl.classList.remove('is-exiting');
  sceneEl.classList.remove('is-active');
  sceneEl.classList.remove('is-initial-entering');
  void sceneEl.offsetWidth; // Trigger reflow para la entrada inicial

  sceneEl.classList.add('is-active');
  sceneEl.classList.add('is-initial-entering');

  setTimeout(() => {
    if (sceneEl) sceneEl.classList.remove('is-initial-entering');
  }, 850);
}

function hideScene() {
  if (!sceneEl || !sceneEl.classList.contains('is-active')) return;

  if (sceneHideTimeout) {
    clearTimeout(sceneHideTimeout);
    sceneHideTimeout = null;
  }
  if (sceneTransitionTimer) {
    clearTimeout(sceneTransitionTimer);
    sceneTransitionTimer = null;
  }
  if (sceneCleanupTimer) {
    clearTimeout(sceneCleanupTimer);
    sceneCleanupTimer = null;
  }

  isSceneActive = false;
  document.body.classList.remove('scene-active');
  currentSceneType = null;
  currentSceneTitle = '';
  currentSceneSubtitle = '';

  if (sceneLaser) sceneLaser.classList.remove('is-active');
  sceneEl.classList.remove('is-initial-entering');
  sceneEl.classList.remove('is-active');
  sceneEl.classList.add('is-exiting');

  sceneHideTimeout = setTimeout(() => {
    sceneEl.classList.remove('is-exiting');
    sceneHideTimeout = null;
  }, 580);
}

// Sincronizar estado global
socket.on('state-update', (state) => {
  if (!state) return;

  // Escala
  if (state.scale) {
    const scaleVal = state.scale / 100;
    document.documentElement.style.setProperty('--overlay-scale', scaleVal);
  }

  // Contador de Evento en Pantallas de Espera
  if (state.eventCountdown && typeof state.eventCountdown === 'object') {
    currentEventCountdownState = {
      ...currentEventCountdownState,
      ...state.eventCountdown
    };
  }

  // Escena Pantalla Completa
  if (state.scene && state.scene.isActive) {
    showScene(state.scene);
    renderEventCountdownOnScene();
  } else {
    hideScene();
  }

  // Banco de Animaciones - Tabla VS Boxeo (La Velada del Caos)
  if (state.vs && state.vs.isActive && state.vs.fight) {
    showVsOverlay(state.vs.fight);
  } else {
    hideVsOverlay();
  }

  // Lower Thirds
  if (state.left && state.left.isVisible && state.left.presenter) {
    showSlot('left', state.left.presenter);
  } else {
    hideSlot('left');
  }

  if (state.right && state.right.isVisible && state.right.presenter) {
    showSlot('right', state.right.presenter);
  } else {
    hideSlot('right');
  }

  // Overlay Superior Dinámico (HUD BirraVerde y Barra de Eventos)
  if (state.topHud) {
    updateTopHud(state.topHud);
  }

  // Overlay Inferior Dinámico (Recuadro de Chat y TTS)
  if (state.chatOverlay) {
    updateChatOverlayState(state.chatOverlay);
  }

  // Mute Maestro Global de toda la plataforma
  if (typeof state.masterMuted === 'boolean') {
    isMasterMuted = state.masterMuted;
    syncAllOverlayAudioState();
  }

  // Alerta de MODS en esquina inferior izquierda
  if (state.modAlert) {
    updateModAlertVisualState(state.modAlert);
  }

  // Banco de Animaciones: Escena Multicam / Videollamada en Vivo
  if (state.multicam && state.multicam.isActive) {
    showMulticamOverlay();
  } else {
    hideMulticamOverlay();
  }

  // Banco de Animaciones: Sistema de Preguntas (Estilo ¿Quién Quiere Ser Millonario?)
  if (state.quizGame) {
    currentObsQuizGameState = state.quizGame;
  }
  if (state.quiz) {
    updateMillionaireQuizHud(state.quiz, state.quizGame || currentObsQuizGameState);
  }
  if (state.quizGame) {
    updateQuizGameObsHud(state.quizGame, state.quiz);
  }

  if (state.music && typeof updateOverlayMusicFromState === 'function') {
    updateOverlayMusicFromState(state.music);
  }
});

// ============================================================
// OVERLAY SUPERIOR DINÁMICO (HUD BIRRAVERDE Y BARRA DE EVENTOS)
// ============================================================
const streamTopHud = document.getElementById('stream-top-hud');
const hudTickerTrack = document.getElementById('hud-ticker-track');
const hudTickerItemLive = document.getElementById('hud-ticker-item-live');
const hudTickerItemFeed = document.getElementById('hud-ticker-item-feed');
const hudTickerMainText = document.getElementById('hud-ticker-main-text');
const hudFeedText = document.getElementById('hud-feed-text');
const hudAlertLayer = document.getElementById('hud-alert-layer');
const hudAlertBadge = document.getElementById('hud-alert-badge');
const hudAlertIcon = document.getElementById('hud-alert-icon');
const hudAlertType = document.getElementById('hud-alert-type');
const hudAlertUser = document.getElementById('hud-alert-user');
const hudAlertDetail = document.getElementById('hud-alert-detail');
const hudBottomSpectrum = document.getElementById('hud-bottom-spectrum');
const hudSpectrumBarsContainer = document.getElementById('hud-spectrum-bars');

let hudTickerIndex = 0;
let hudAlertTimeout = null;
let isHudAlertActive = false;
let isTopHudSpectrumEnabled = true;

function updateTopHud(topHud) {
  if (!streamTopHud) return;

  if (topHud.isVisible !== false) {
    streamTopHud.classList.add('is-visible');
  } else {
    streamTopHud.classList.remove('is-visible');
  }

  if (topHud.customText && hudFeedText) {
    hudFeedText.textContent = topHud.customText;
  }

  isTopHudSpectrumEnabled = topHud.spectrumEnabled !== false;
  if (hudBottomSpectrum) {
    hudBottomSpectrum.classList.toggle('is-enabled', isTopHudSpectrumEnabled);
  }
}

// Rotación automática del ticker
setInterval(() => {
  if (isHudAlertActive) return;

  hudTickerIndex = (hudTickerIndex + 1) % 2;
  if (hudTickerIndex === 0) {
    if (hudTickerItemFeed) hudTickerItemFeed.classList.remove('is-active');
    if (hudTickerItemLive) hudTickerItemLive.classList.add('is-active');
  } else {
    if (hudTickerItemLive) hudTickerItemLive.classList.remove('is-active');
    if (hudTickerItemFeed) hudTickerItemFeed.classList.add('is-active');
  }
}, 6000);

// Escuchar alertas de eventos (Follows, Donaciones, Subs, Raids, Recompensas, Comentarios)
socket.on('hud-alert', (data) => {
  if (!streamTopHud || !hudAlertLayer || !data) return;

  streamTopHud.classList.add('is-visible');
  isHudAlertActive = true;

  if (hudAlertTimeout) clearTimeout(hudAlertTimeout);

  if (data.type === 'donation') {
    if (hudAlertBadge) hudAlertBadge.className = 'hud-alert-badge type-donation';
    if (hudAlertIcon) hudAlertIcon.textContent = '💎';
    if (hudAlertType) hudAlertType.textContent = 'DONACIÓN';
    if (hudAlertUser) hudAlertUser.textContent = data.user || 'Donador';
    if (hudAlertDetail) {
      hudAlertDetail.textContent = data.detail
        ? (data.amount ? `(${data.amount}) ${data.detail}` : data.detail)
        : `donó ${data.amount || ''}`.trim();
    }
  } else if (data.type === 'subscription') {
    if (hudAlertBadge) hudAlertBadge.className = 'hud-alert-badge type-donation';
    if (hudAlertIcon) hudAlertIcon.textContent = '👑';
    if (hudAlertType) hudAlertType.textContent = 'SUSCRIPCIÓN';
    if (hudAlertUser) hudAlertUser.textContent = data.user || '@suscriptor';
    if (hudAlertDetail) hudAlertDetail.textContent = data.detail || 'se suscribió al canal';
  } else if (data.type === 'gifted_sub') {
    if (hudAlertBadge) hudAlertBadge.className = 'hud-alert-badge type-donation';
    if (hudAlertIcon) hudAlertIcon.textContent = '🎁';
    if (hudAlertType) hudAlertType.textContent = 'SUBS REGALADAS';
    if (hudAlertUser) hudAlertUser.textContent = data.user || '@generoso';
    if (hudAlertDetail) hudAlertDetail.textContent = data.detail || 'regaló suscripciones al canal';
  } else if (data.type === 'raid') {
    if (hudAlertBadge) hudAlertBadge.className = 'hud-alert-badge type-comment';
    if (hudAlertIcon) hudAlertIcon.textContent = '🚀';
    if (hudAlertType) hudAlertType.textContent = 'RAID / HOST';
    if (hudAlertUser) hudAlertUser.textContent = data.user || '@canal';
    if (hudAlertDetail) hudAlertDetail.textContent = data.detail || 'trajo su comunidad al stream';
  } else if (data.type === 'reward') {
    if (hudAlertBadge) hudAlertBadge.className = 'hud-alert-badge type-comment';
    if (hudAlertIcon) hudAlertIcon.textContent = '🎯';
    if (hudAlertType) hudAlertType.textContent = 'RECOMPENSA';
    if (hudAlertUser) hudAlertUser.textContent = data.user || '@espectador';
    if (hudAlertDetail) hudAlertDetail.textContent = data.detail || 'canjeó una recompensa';
  } else if (data.type === 'comment') {
    if (hudAlertBadge) hudAlertBadge.className = 'hud-alert-badge type-comment';
    if (hudAlertIcon) hudAlertIcon.textContent = '💬';
    if (hudAlertType) hudAlertType.textContent = 'CHAT';
    if (hudAlertUser) hudAlertUser.textContent = data.user || '@usuario';
    if (hudAlertDetail) hudAlertDetail.textContent = data.detail || 'comentó en el stream';
  } else {
    if (hudAlertBadge) hudAlertBadge.className = 'hud-alert-badge';
    if (hudAlertIcon) hudAlertIcon.textContent = '⭐';
    if (hudAlertType) hudAlertType.textContent = 'NUEVO FOLLOWER';
    if (hudAlertUser) hudAlertUser.textContent = data.user || '@nuevo_seguidor';
    if (hudAlertDetail) hudAlertDetail.textContent = data.detail || 'se acaba de seguir al canal';
  }

  // Para pruebas manuales desde el panel (Follow / Donación), leer también por TTS
  if (data.speakOnHudAlert && data.rawTtsPhrase && currentChatOverlayState.ttsEnabled !== false) {
    playTTS('', '', {
      rawPhrase: data.rawTtsPhrase,
      chime: true,
      isHighlighted: true,
      ttsRate: typeof data.ttsRate === 'number' ? data.ttsRate : (currentChatOverlayState.ttsRate || 0.93),
      ttsPitch: typeof data.ttsPitch === 'number' ? data.ttsPitch : (currentChatOverlayState.ttsPitch || 0.82),
      ttsVoiceName: data.ttsVoiceName || currentChatOverlayState.ttsVoiceName || ''
    });
  }

  if (hudTickerTrack) hudTickerTrack.style.opacity = '0';
  hudAlertLayer.classList.add('is-showing');

  hudAlertTimeout = setTimeout(() => {
    hudAlertLayer.classList.remove('is-showing');
    setTimeout(() => {
      if (hudTickerTrack) hudTickerTrack.style.opacity = '1';
      isHudAlertActive = false;
    }, 400);
  }, 7000);
});

// ============================================================
// OVERLAY INFERIOR DINÁMICO (RECUADRO DE CHAT Y ANUNCIOS CON TTS)
// ============================================================
const streamBottomChat = document.getElementById('stream-bottom-chat');
const chatHudIcon = document.getElementById('chat-hud-icon');
const chatHudTitle = document.getElementById('chat-hud-title');
const chatAvatarIcon = document.getElementById('chat-avatar-icon');
const chatHudPrefixBadge = document.getElementById('chat-hud-prefix-badge');
const chatHudPlatformBadge = document.getElementById('chat-hud-platform-badge');
const chatHudTtsIndicator = document.getElementById('chat-hud-tts-indicator');
const chatTtsStatusLabel = document.getElementById('chat-tts-status-label');
const chatHudUsername = document.getElementById('chat-hud-username');
const chatHudMessage = document.getElementById('chat-hud-message');
const chatHudTime = document.getElementById('chat-hud-time');

// Alerta de MODS en esquina inferior izquierda
const obsCornerModAlert = document.getElementById('obs-corner-mod-alert');
const obsModAlertSub = document.getElementById('obs-mod-alert-sub');

function updateModAlertVisualState(modAlert) {
  if (!obsCornerModAlert) return;
  if (modAlert && modAlert.isActive) {
    obsCornerModAlert.classList.add('is-active');
    if (obsModAlertSub) {
      obsModAlertSub.textContent = modAlert.triggeredBy
        ? `Alerta de ${modAlert.triggeredBy}`
        : 'Revisar apartado MODS';
    }
  } else {
    obsCornerModAlert.classList.remove('is-active');
  }
}

// Sonido de notificación de 1 segundo exacto al recibir la alerta de MODS
function playModAlertOneSecondSound() {
  if (isMasterMuted || (typeof multicamSettingsCurrent !== 'undefined' && multicamSettingsCurrent.audioMutedOverall) || isOverlayEmbeddedPreview) {
    return;
  }
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // Doble timbre de campana cristalina que dura exactamente ~0.95 segundos (1er segundo)
    const freqs = [
      { f: 880, start: 0, dur: 0.42 },
      { f: 1174.66, start: 0.14, dur: 0.42 },
      { f: 1318.51, start: 0.30, dur: 0.65 }
    ];

    freqs.forEach(({ f, start, dur }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + start);

      gain.gain.setValueAtTime(0.001, now + start);
      gain.gain.exponentialRampToValueAtTime(0.28, now + start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + start + dur);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + start);
      osc.stop(now + start + dur + 0.02);
    });

    setTimeout(() => {
      try { ctx.close(); } catch (e) {}
    }, 1050);
  } catch (err) {
    console.warn('[Overlay ModAlert] Error reproduciendo sonido de 1s:', err);
  }
}

socket.on('mod-alert-triggered', (modAlert) => {
  updateModAlertVisualState(modAlert || { isActive: true });
  playModAlertOneSecondSound();
});

socket.on('mod-alert-cleared', () => {
  updateModAlertVisualState({ isActive: false });
});

let chatDismissTimeout = null;
let isMasterMuted = false;
let currentChatOverlayState = {
  ttsEnabled: true,
  commandPrefix: '!anuncio',
  ttsStyle: 'butler',
  ttsRate: 0.93,
  ttsPitch: 0.92
};

function updateChatOverlayState(chatState) {
  currentChatOverlayState = { ...currentChatOverlayState, ...chatState };
  if (chatHudPrefixBadge && chatState.commandPrefix) {
    chatHudPrefixBadge.textContent = chatState.commandPrefix;
  }

  if (chatTtsStatusLabel) {
    chatTtsStatusLabel.textContent = chatState.ttsEnabled ? 'TTS VOZ' : 'TTS MUTE';
  }

  if (streamBottomChat) {
    if (!chatState.isVisible) {
      streamBottomChat.classList.remove('is-active');
    }
  }
}

// Voces disponibles en el navegador y selector de mayordomo servicial
let availableVoices = [];
function loadVoices() {
  if ('speechSynthesis' in window) {
    availableVoices = window.speechSynthesis.getVoices();
  }
}
if ('speechSynthesis' in window) {
  loadVoices();
  window.speechSynthesis.onvoiceschanged = loadVoices;
}

function findBestButlerVoice(preferredVoiceName = '') {
  const voices = (availableVoices && availableVoices.length > 0) 
    ? availableVoices 
    : (('speechSynthesis' in window) ? window.speechSynthesis.getVoices() : []);
  if (!voices || voices.length === 0) return null;

  // 1. Si el usuario seleccionó una voz específica por nombre
  if (preferredVoiceName) {
    const exact = voices.find(v => v.name === preferredVoiceName || v.voiceURI === preferredVoiceName);
    if (exact) return exact;
  }

  const esVoices = voices.filter(v => v.lang && (v.lang.toLowerCase().startsWith('es') || v.lang.toLowerCase().includes('spanish')));
  if (esVoices.length === 0) return voices[0];

  const preferredNames = ['alvaro', 'álvaro', 'alonso', 'jorge', 'raul', 'raúl', 'enrique', 'pablo', 'diego', 'carlos'];

  // 2. Voces masculinas naturales/neurales en español (estilo mayordomo distinguido)
  for (const name of preferredNames) {
    const found = esVoices.find(v => {
      const n = v.name.toLowerCase();
      return n.includes(name) && (n.includes('natural') || n.includes('online') || n.includes('neural'));
    });
    if (found) return found;
  }

  // 3. Cualquier voz masculina distinguida en español
  for (const name of preferredNames) {
    const found = esVoices.find(v => v.name.toLowerCase().includes(name));
    if (found) return found;
  }

  // 4. Voces naturales/neurales en español de España (acento formal castellano de mayordomo)
  const esESNatural = esVoices.find(v => {
    const l = v.lang.toLowerCase();
    const n = v.name.toLowerCase();
    return (l === 'es-es' || l.startsWith('es_es')) && (n.includes('natural') || n.includes('online') || n.includes('neural') || n.includes('google'));
  });
  if (esESNatural) return esESNatural;

  // 5. Cualquier voz en español de España
  const esES = esVoices.find(v => v.lang.toLowerCase().startsWith('es-es') || v.lang.toLowerCase().startsWith('es_es'));
  if (esES) return esES;

  return esVoices[0];
}

function formatButlerSpeech(text, user, style = 'equipo') {
  const cleanUser = (user || 'alguien')
    .replace(/^@/, '')
    .replace(/_/g, ' ')
    .trim();
  
  // Limpieza de emotes Kick, enlaces y caracteres repetitivos para un habla humana y elegante
  let cleanText = (text || '')
    .replace(/\[emote:\d+:([^\]]+)\]/gi, '')
    .replace(/https?:\/\/\S+/gi, 'un enlace web')
    .replace(/([a-zA-ZáéíóúÁÉÍÓÚñÑ])\1{3,}/g, '$1$1')
    .replace(/([?!.,;:]){2,}/g, '$1')
    .replace(/\b(jaj+a*|jeje+|kjj+|jaskjsa+|xd+)\b/gi, 'risas en el chat')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleanText) return '';

  if (style === 'equipo' || style === 'senor' || style === 'butler') {
    const equipoPhrases = [
      `Equipo, ${cleanUser} nos comunica: ${cleanText}`,
      `Equipo, mensaje de ${cleanUser}: ${cleanText}`,
      `Equipo, ${cleanUser} comparte lo siguiente: ${cleanText}`,
      `Equipo, anuncio de ${cleanUser}: ${cleanText}`,
      `Equipo, ${cleanUser} dice: ${cleanText}`
    ];
    const index = Math.abs(cleanUser.length + cleanText.length) % equipoPhrases.length;
    return equipoPhrases[index];
  } else if (style === 'equipo_breve' || style === 'senor_breve') {
    return `Equipo, mensaje de ${cleanUser}: ${cleanText}`;
  } else {
    return `${cleanUser} dice: ${cleanText}`;
  }
}

// ============================================================
// VECTOR DE AUDIO REACTIVO EN ESQUINA INFERIOR DERECHA (OBS TTS)
// ============================================================
const obsCornerAudioVector = document.getElementById('obs-corner-audio-vector');
let cornerAudioAnimFrame = null;
let cornerAudioActive = false;
let cornerAudioBoost = 0;
let cornerAudioFallbackTimeout = null;

function boostCornerAudioVector(amount = 0.65) {
  cornerAudioBoost = Math.min(1.2, cornerAudioBoost + amount);
}

function startCornerAudioVectorAnimation(maxDurationMs = 9000) {
  if (!obsCornerAudioVector) return;
  if (cornerAudioFallbackTimeout) {
    clearTimeout(cornerAudioFallbackTimeout);
    cornerAudioFallbackTimeout = null;
  }

  cornerAudioActive = true;
  cornerAudioBoost = 0.8;
  obsCornerAudioVector.classList.add('is-active');

  const eqBars = obsCornerAudioVector.querySelectorAll('.eq-bar');

  if (cornerAudioAnimFrame) {
    cancelAnimationFrame(cornerAudioAnimFrame);
  }

  const startTime = performance.now();
  function animateVector(now) {
    if (!cornerAudioActive) return;
    const t = (now - startTime) / 1000;

    // Envolvente reactiva orgánica simulando modulación de sílabas + impulsos de onboundary
    const syllableWave =
      Math.abs(Math.sin(t * 9.5)) * 0.45 +
      Math.abs(Math.sin(t * 15.2 + 1.1)) * 0.35 +
      Math.abs(Math.cos(t * 5.8)) * 0.2;

    cornerAudioBoost *= 0.91;
    const intensity = Math.min(1.45, Math.max(0.45, 0.5 + syllableWave * 0.75 + cornerAudioBoost * 0.5));
    obsCornerAudioVector.style.setProperty('--voice-pulse', intensity.toFixed(3));

    if (eqBars && eqBars.length > 0) {
      eqBars.forEach((bar, idx) => {
        const barWave = Math.abs(Math.sin(t * (10 + idx * 2.7) + idx * 0.9));
        const heightPx = Math.round(6 + (barWave * 0.65 + (intensity - 0.45) * 0.55) * 20);
        bar.style.height = `${Math.min(28, Math.max(5, heightPx))}px`;
      });
    }

    cornerAudioAnimFrame = requestAnimationFrame(animateVector);
  }

  cornerAudioAnimFrame = requestAnimationFrame(animateVector);

  if (maxDurationMs > 0) {
    cornerAudioFallbackTimeout = setTimeout(() => {
      stopCornerAudioVectorAnimation();
    }, maxDurationMs);
  }
}

function stopCornerAudioVectorAnimation() {
  cornerAudioActive = false;
  cornerAudioBoost = 0;
  if (cornerAudioAnimFrame) {
    cancelAnimationFrame(cornerAudioAnimFrame);
    cornerAudioAnimFrame = null;
  }
  if (cornerAudioFallbackTimeout) {
    clearTimeout(cornerAudioFallbackTimeout);
    cornerAudioFallbackTimeout = null;
  }
  if (obsCornerAudioVector) {
    obsCornerAudioVector.classList.remove('is-active');
    obsCornerAudioVector.style.setProperty('--voice-pulse', '0.4');
    const eqBars = obsCornerAudioVector.querySelectorAll('.eq-bar');
    eqBars.forEach(bar => {
      bar.style.height = '6px';
    });
  }
}

// ============================================================
// MOTOR TTS HÍBRIDO PARA OBS (HTML5 <audio> /api/tts + CHIME + FALLBACK)
// Compatible 100% con "Controlar audio vía OBS" (CEF) y navegadores
// ============================================================
const obsTtsAudio = document.getElementById('obs-tts-audio');
let isTtsAudioSpeaking = false;
let ttsQueue = [];
let isProcessingTtsQueue = false;
let activeTtsUtterance = null; // Referencia global para evitar GC prematuro en Chromium
let activeTtsBlobUrl = null;
let pendingBlockedTtsItem = null;
let ttsPlaybackToken = 0;

function isOverlayAudioMutedOrPreview() {
  return Boolean(
    isMasterMuted ||
    (typeof multicamSettingsCurrent !== 'undefined' && multicamSettingsCurrent.audioMutedOverall) ||
    new URLSearchParams(window.location.search).get('preview') === '1'
  );
}

// Timbre cyber breve y limpio al entrar un mensaje destacado / anuncio del bot
function playChatAnnouncementChime(isHighlighted = false) {
  if (isOverlayAudioMutedOrPreview()) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    const notes = isHighlighted
      ? [
          { f: 659.25, start: 0.0, dur: 0.16, peak: 0.22 },
          { f: 880.0, start: 0.09, dur: 0.18, peak: 0.24 },
          { f: 1174.66, start: 0.18, dur: 0.34, peak: 0.22 }
        ]
      : [
          { f: 587.33, start: 0.0, dur: 0.15, peak: 0.20 },
          { f: 880.0, start: 0.10, dur: 0.28, peak: 0.22 }
        ];

    notes.forEach(({ f, start, dur, peak }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + start);

      gain.gain.setValueAtTime(0.001, now + start);
      gain.gain.exponentialRampToValueAtTime(peak, now + start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + start + dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.02);
    });

    setTimeout(() => {
      try { ctx.close(); } catch (e) {}
    }, 650);
  } catch (err) {
    console.warn('[Overlay TTS] Error reproduciendo timbre:', err);
  }
}

function setTtsSpeakingUiState(speaking) {
  isTtsAudioSpeaking = !!speaking;
  if (chatHudTtsIndicator) {
    chatHudTtsIndicator.classList.toggle('is-speaking', !!speaking);
  }
  if (speaking) {
    startCornerAudioVectorAnimation(30000);
  } else {
    stopCornerAudioVectorAnimation();
  }
  if (typeof applyObsMusicVolume === 'function') {
    applyObsMusicVolume();
  }
}

function revokeActiveTtsBlobUrl() {
  if (activeTtsBlobUrl) {
    try { URL.revokeObjectURL(activeTtsBlobUrl); } catch (e) {}
    activeTtsBlobUrl = null;
  }
}

function stopAllOverlayTts() {
  ttsPlaybackToken++;
  ttsQueue = [];
  isProcessingTtsQueue = false;
  pendingBlockedTtsItem = null;

  if (obsTtsAudio) {
    try {
      obsTtsAudio.onended = null;
      obsTtsAudio.onerror = null;
      obsTtsAudio.pause();
      obsTtsAudio.removeAttribute('src');
      obsTtsAudio.load();
    } catch (e) {}
  }
  revokeActiveTtsBlobUrl();

  activeTtsUtterance = null;
  if ('speechSynthesis' in window) {
    try { window.speechSynthesis.cancel(); } catch (e) {}
  }

  setTtsSpeakingUiState(false);
}

function resolveTtsLangFromVoice(voiceName = '') {
  const v = String(voiceName || '').toLowerCase();
  if (v.includes('mx') || v.includes('méxico') || v.includes('mexico') || v.includes('dalia') || v.includes('jorge') || v.includes('sabina') || v.includes('raul')) {
    return 'es-MX';
  }
  if (v.includes('ar') || v.includes('argentina') || v.includes('elena') || v.includes('tomas')) {
    return 'es-AR';
  }
  if (v.includes('co') || v.includes('colombia') || v.includes('salome') || v.includes('gonzalo')) {
    return 'es-CO';
  }
  if (v.includes('us') || v.includes('estados unidos') || v.includes('alonso') || v.includes('paloma')) {
    return 'es-US';
  }
  return 'es-ES';
}

async function speakViaServerAudio(phrase, options, token) {
  if (!obsTtsAudio) return false;
  const voiceName = options.ttsVoiceName || currentChatOverlayState.ttsVoiceName || 'es-ES-AlvaroNeural';
  const rawRate = typeof options.ttsRate === 'number'
    ? options.ttsRate
    : (currentChatOverlayState.ttsRate || 0.93);
  const rawPitch = typeof options.ttsPitch === 'number'
    ? options.ttsPitch
    : (currentChatOverlayState.ttsPitch || 0.82);

  const ttsUrl = `/api/tts?text=${encodeURIComponent(phrase)}&voice=${encodeURIComponent(voiceName)}&rate=${encodeURIComponent(rawRate)}&pitch=${encodeURIComponent(rawPitch)}`;

  let blob;
  let ttsEngine = 'edge-neural';
  try {
    const resp = await fetch(ttsUrl);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    ttsEngine = resp.headers.get('X-TTS-Engine') || 'edge-neural';
    blob = await resp.blob();
    if (!blob || blob.size < 128) throw new Error('Audio TTS vacío');
  } catch (err) {
    console.warn('[Overlay TTS] Falló /api/tts, usando respaldo Web Speech:', err.message);
    return false;
  }

  if (token !== ttsPlaybackToken || isOverlayAudioMutedOrPreview()) {
    return true;
  }

  return new Promise((resolve) => {
    let settled = false;
    let safetyTimer = null;

    const finish = (ok) => {
      if (settled) return;
      settled = true;
      if (safetyTimer) clearTimeout(safetyTimer);
      obsTtsAudio.onended = null;
      obsTtsAudio.onerror = null;
      revokeActiveTtsBlobUrl();
      setTtsSpeakingUiState(false);
      resolve(ok);
    };

    try {
      revokeActiveTtsBlobUrl();
      const objUrl = URL.createObjectURL(blob);
      activeTtsBlobUrl = objUrl;

      const safeRate = Math.max(0.75, Math.min(1.35, Number(rawRate) || 0.95));

      obsTtsAudio.onended = () => finish(true);
      obsTtsAudio.onerror = () => finish(false);
      obsTtsAudio.muted = false;
      obsTtsAudio.volume = 1.0;
      obsTtsAudio.src = objUrl;
      obsTtsAudio.preservesPitch = true;
      // Si Edge Neural ya aplicó velocidad y tono reales en el MP3, reproducir a 1.0x sin doble distorsión
      obsTtsAudio.playbackRate = ttsEngine === 'edge-neural' ? 1.0 : safeRate;

      const maxWaitMs = Math.max(12000, Math.min(45000, phrase.length * 145 + 4000));
      safetyTimer = setTimeout(() => {
        try { obsTtsAudio.pause(); } catch (e) {}
        finish(true);
      }, maxWaitMs);

      setTtsSpeakingUiState(true);
      const playPromise = obsTtsAudio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise.then(() => {
          if (typeof clearOverlayAudioUnlockPrompt === 'function') {
            clearOverlayAudioUnlockPrompt();
          }
        }).catch((err) => {
          console.warn('[Overlay TTS] Autoplay bloqueado o error al reproducir audio TTS:', err && err.name, err && err.message);
          if (err && err.name === 'NotAllowedError') {
            pendingBlockedTtsItem = { phrase, options };
            if (typeof showOverlayAudioUnlockPrompt === 'function') {
              showOverlayAudioUnlockPrompt();
            }
            finish(true);
          } else {
            finish(false);
          }
        });
      }
    } catch (err) {
      console.warn('[Overlay TTS] Excepción reproduciendo <audio> TTS:', err);
      finish(false);
    }
  });
}

function speakViaWebSpeechFallback(phrase, options, token) {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window) || token !== ttsPlaybackToken || isOverlayAudioMutedOrPreview()) {
      resolve();
      return;
    }

    let settled = false;
    let safetyTimer = null;
    const finish = () => {
      if (settled) return;
      settled = true;
      if (safetyTimer) clearTimeout(safetyTimer);
      activeTtsUtterance = null;
      setTtsSpeakingUiState(false);
      resolve();
    };

    try {
      const needsCancel = window.speechSynthesis.speaking || window.speechSynthesis.pending;
      if (needsCancel) {
        window.speechSynthesis.cancel();
      }
      if (typeof window.speechSynthesis.resume === 'function') {
        window.speechSynthesis.resume();
      }

      const startSpeak = () => {
        if (settled || token !== ttsPlaybackToken || isOverlayAudioMutedOrPreview()) {
          finish();
          return;
        }
        const utterance = new SpeechSynthesisUtterance(phrase);
        activeTtsUtterance = utterance;

        utterance.lang = 'es-ES';
        utterance.rate = typeof options.ttsRate === 'number' ? options.ttsRate : (currentChatOverlayState.ttsRate || 0.93);
        utterance.pitch = typeof options.ttsPitch === 'number' ? options.ttsPitch : (currentChatOverlayState.ttsPitch || 0.82);
        utterance.volume = 1.0;

        const voiceName = options.ttsVoiceName || currentChatOverlayState.ttsVoiceName || '';
        const butlerVoice = findBestButlerVoice(voiceName);
        if (butlerVoice) {
          utterance.voice = butlerVoice;
        }

        utterance.onstart = () => {
          setTtsSpeakingUiState(true);
        };
        utterance.onboundary = () => {
          boostCornerAudioVector(0.75);
        };
        utterance.onend = () => finish();
        utterance.onerror = (e) => {
          console.warn('[Overlay TTS] Web Speech fallback error:', e && e.error);
          if (e && e.error === 'not-allowed') {
            pendingBlockedTtsItem = { phrase, options };
            if (typeof showOverlayAudioUnlockPrompt === 'function') {
              showOverlayAudioUnlockPrompt();
            }
          }
          finish();
        };

        const maxWaitMs = Math.max(10000, Math.min(35000, phrase.length * 140 + 4000));
        safetyTimer = setTimeout(finish, maxWaitMs);

        setTtsSpeakingUiState(true);
        window.speechSynthesis.speak(utterance);
      };

      // Evita el bug de Chromium donde cancel() + speak() en el mismo tick descarta el audio
      if (needsCancel) {
        setTimeout(startSpeak, 85);
      } else {
        startSpeak();
      }
    } catch (err) {
      console.error('[Overlay TTS] Error en fallback Web Speech:', err);
      finish();
    }
  });
}

async function processTtsQueue() {
  if (isProcessingTtsQueue) return;
  isProcessingTtsQueue = true;

  try {
    while (ttsQueue.length > 0) {
      const item = ttsQueue.shift();
      if (!item || !item.phrase) continue;
      if (item.token !== ttsPlaybackToken) continue;
      if (isOverlayAudioMutedOrPreview()) {
        if (typeof item.options.onComplete === 'function') item.options.onComplete();
        continue;
      }

      if (item.options.chime) {
        playChatAnnouncementChime(Boolean(item.options.isHighlighted));
        await new Promise(r => setTimeout(r, 240));
        if (item.token !== ttsPlaybackToken) continue;
      }

      const playedViaServer = await speakViaServerAudio(item.phrase, item.options, item.token);
      if (!playedViaServer && item.token === ttsPlaybackToken && !isOverlayAudioMutedOrPreview()) {
        await speakViaWebSpeechFallback(item.phrase, item.options, item.token);
      }

      if (typeof item.options.onComplete === 'function') {
        try { item.options.onComplete(); } catch (e) {}
      }
    }
  } finally {
    isProcessingTtsQueue = false;
    setTtsSpeakingUiState(false);
  }
}

function replayPendingBlockedTts() {
  if (!pendingBlockedTtsItem || isOverlayAudioMutedOrPreview()) return;
  const item = pendingBlockedTtsItem;
  pendingBlockedTtsItem = null;
  playTTS('', '', {
    ...item.options,
    rawPhrase: item.phrase,
    chime: false
  });
}

// Reproductor TTS (Text-To-Speech) híbrido optimizado para OBS Studio y navegadores
function playTTS(text, user, options = {}) {
  if (isMasterMuted || (typeof multicamSettingsCurrent !== 'undefined' && multicamSettingsCurrent.audioMutedOverall)) {
    if (typeof options.onComplete === 'function') options.onComplete();
    return;
  }
  // Si es el iframe de vista previa del panel (?preview=1), mostrar la animación visual pero no duplicar la voz
  if (new URLSearchParams(window.location.search).get('preview') === '1') {
    startCornerAudioVectorAnimation(4200);
    if (typeof options.onComplete === 'function') setTimeout(options.onComplete, 400);
    return;
  }

  const style = options.ttsStyle || currentChatOverlayState.ttsStyle || 'equipo';
  const phrase = (options.rawPhrase || formatButlerSpeech(text, user, style) || '').trim();
  if (!phrase) {
    if (typeof options.onComplete === 'function') options.onComplete();
    return;
  }

  if (options.interrupt) {
    stopAllOverlayTts();
  }

  const token = ttsPlaybackToken;
  ttsQueue.push({ phrase, options, token });
  processTtsQueue();
}

// Aviso TTS y Vector de Audio en esquina inferior derecha cuando un usuario solicita entrar en la sala
socket.on('multicam-join-request-tts-start', (payload) => {
  if (!payload || !payload.peer) return;
  const peer = payload.peer;
  const roomId = payload.roomId || 'main';
  const cleanName = (peer.name || 'un invitado').replace(/[_@#]/g, ' ').trim();
  const phrase = `Equipo, el usuario ${cleanName} está intentando entrar en la sala.`;

  // Si todo el audio de OBS está muteado, no emitir sonido ni vector de audio y liberar notificación rápido
  if (isMasterMuted || (typeof multicamSettingsCurrent !== 'undefined' && multicamSettingsCurrent.audioMutedOverall)) {
    if (!isOverlayEmbeddedPreview) {
      socket.emit('multicam-join-request-tts-complete', { roomId, peerId: peer.id });
    }
    return;
  }

  // Activar siempre el vector de audio brillante en verde en la esquina inferior derecha (tanto en OBS como en el monitor)
  startCornerAudioVectorAnimation(8000);

  // Solo el overlay real de OBS (no el iframe preview incrustado en el panel) pronuncia la voz aquí
  // y avisa al servidor cuando termina de hablar para mostrar la notificación en Escenas
  if (!isOverlayEmbeddedPreview) {
    socket.emit('join-request-tts-ack', { peerId: peer.id });

    let completed = false;
    const finishJoinTts = () => {
      if (completed) return;
      completed = true;
      stopCornerAudioVectorAnimation();
      socket.emit('multicam-join-request-tts-complete', { roomId, peerId: peer.id });
    };

    // Respaldo de seguridad por si el navegador bloquea el evento de fin del TTS
    const safetyTimer = setTimeout(finishJoinTts, 7500);

    playTTS('', '', {
      rawPhrase: phrase,
      chime: true,
      ttsRate: currentChatOverlayState.ttsRate || 0.93,
      ttsPitch: currentChatOverlayState.ttsPitch || 0.82,
      ttsVoiceName: currentChatOverlayState.ttsVoiceName || '',
      onComplete: () => {
        clearTimeout(safetyTimer);
        finishJoinTts();
      }
    });
  }
});

socket.on('multicam-join-request-tts-ended', () => {
  stopCornerAudioVectorAnimation();
});

// Recibir nuevo anuncio o mensaje destacado del chat (Kick / YouTube)
socket.on('chat-announcement', (payload) => {
  if (!streamBottomChat || !payload) return;

  // No mostrar anuncios del chat sobre escenas de pantalla completa ni tabla VS (pero sí permitir pruebas manuales de TTS)
  if ((isSceneActive || isVsActive) && !payload.isTest) {
    return;
  }

  if (chatDismissTimeout) clearTimeout(chatDismissTimeout);

  const isBotAlert = Boolean(payload.isBotAlert || payload.source === 'kickbot');
  const isHighlightedMsg = Boolean(payload.isHighlighted && (payload.source === 'kick' || payload.source === 'youtube' || isBotAlert));
  const resolvedPlatform = (payload.platform === 'youtube' || payload.source === 'youtube')
    ? 'youtube'
    : ((payload.platform === 'kick' || payload.source === 'kick' || payload.source === 'kickbot') ? 'kick' : '');

  streamBottomChat.classList.remove('is-mod-special');
  streamBottomChat.classList.toggle('is-platform-youtube', resolvedPlatform === 'youtube');
  streamBottomChat.classList.toggle('is-platform-kick', resolvedPlatform === 'kick');

  if (chatHudPlatformBadge) {
    if (resolvedPlatform === 'youtube') {
      chatHudPlatformBadge.className = 'chat-hud-platform-badge is-youtube';
      chatHudPlatformBadge.innerHTML = '<img src="/assets/logo-youtube.svg" class="chat-platform-logo-yt" alt="YouTube"><span>YOUTUBE</span>';
    } else if (resolvedPlatform === 'kick') {
      chatHudPlatformBadge.className = 'chat-hud-platform-badge is-kick';
      chatHudPlatformBadge.innerHTML = '<img src="/assets/logo-kick.png" class="chat-platform-logo-kick" alt="Kick">';
    } else {
      chatHudPlatformBadge.className = 'chat-hud-platform-badge is-hidden';
      chatHudPlatformBadge.innerHTML = '';
    }
  }

  if (chatHudIcon) chatHudIcon.textContent = payload.customIcon || (isHighlightedMsg ? '⭐' : '📢');
  if (chatHudTitle) chatHudTitle.textContent = payload.customTitle || (isHighlightedMsg ? 'MENSAJE DESTACADO' : 'ANUNCIO DESTACADO');
  if (chatAvatarIcon) chatAvatarIcon.textContent = payload.customIcon || (isHighlightedMsg ? '⭐' : '💬');

  if (chatHudUsername) chatHudUsername.textContent = payload.user || '@espectador';
  if (chatHudMessage) chatHudMessage.textContent = payload.text || '';
  if (chatHudPrefixBadge) chatHudPrefixBadge.textContent = payload.prefix || '!anuncio';
  if (chatHudTime) {
    const now = new Date();
    chatHudTime.textContent = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
  }

  // Mostrar recuadro inferior (visible sobre el mosaico de multicam y cámaras)
  streamBottomChat.classList.add('is-active');

  // Si TTS está habilitado, emitir timbre y pronunciar en vivo (misma locución para Kick y YouTube)
  if (payload.tts !== false && currentChatOverlayState.ttsEnabled !== false) {
    playTTS(payload.text, payload.user, {
      rawPhrase: payload.rawTtsPhrase || '',
      chime: true,
      isHighlighted: isHighlightedMsg,
      interrupt: Boolean(payload.isTest),
      ttsStyle: payload.ttsStyle,
      ttsRate: payload.ttsRate,
      ttsPitch: payload.ttsPitch,
      ttsVoiceName: payload.ttsVoiceName
    });
  }

  // Auto-ocultar tras 12 segundos
  chatDismissTimeout = setTimeout(() => {
    streamBottomChat.classList.remove('is-active');
  }, 12000);
});

socket.on('stop-chat-tts', () => {
  if (chatDismissTimeout) clearTimeout(chatDismissTimeout);
  if (streamBottomChat) {
    streamBottomChat.classList.remove('is-active');
    streamBottomChat.classList.remove('is-mod-special');
    streamBottomChat.classList.remove('is-platform-youtube');
    streamBottomChat.classList.remove('is-platform-kick');
  }
  stopAllOverlayTts();
});

// Recibir TTS Especial exclusivo de MODS (hablar en el stream)
socket.on('mod-tts-announcement', (payload) => {
  if (!streamBottomChat || !payload) return;

  if (chatDismissTimeout) clearTimeout(chatDismissTimeout);

  streamBottomChat.classList.remove('is-platform-youtube', 'is-platform-kick');
  if (chatHudPlatformBadge) {
    chatHudPlatformBadge.className = 'chat-hud-platform-badge is-hidden';
    chatHudPlatformBadge.innerHTML = '';
  }
  streamBottomChat.classList.add('is-mod-special');
  if (chatHudIcon) chatHudIcon.textContent = '🛡️';
  if (chatHudTitle) chatHudTitle.textContent = 'COMUNICADO DE MODERACIÓN';
  if (chatAvatarIcon) chatAvatarIcon.textContent = '🛡️';

  if (chatHudUsername) chatHudUsername.textContent = payload.user || '🛡️ MODS';
  if (chatHudMessage) chatHudMessage.textContent = payload.text || '';
  if (chatHudPrefixBadge) chatHudPrefixBadge.textContent = payload.prefix || 'MODS TTS';
  if (chatHudTime) {
    const now = new Date();
    chatHudTime.textContent = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
  }

  streamBottomChat.classList.add('is-active');

  // Formatear locución especial para MODS y leerla siempre por TTS
  const cleanUser = (payload.user || 'Moderación').replace(/^@/, '').replace(/_/g, ' ').trim();
  const cleanText = (payload.text || '')
    .replace(/\[emote:\d+:([^\]]+)\]/gi, '')
    .replace(/https?:\/\/\S+/gi, 'un enlace web')
    .replace(/([a-zA-ZáéíóúÁÉÍÓÚñÑ])\1{3,}/g, '$1$1')
    .replace(/([?!.,;:]){2,}/g, '$1')
    .trim();

  let rawPhrase = `Atención equipo, moderación informa: ${cleanText}`;
  if (payload.introStyle === 'mod_user') {
    rawPhrase = `Equipo, comunicado de ${cleanUser}: ${cleanText}`;
  } else if (payload.introStyle === 'direct') {
    rawPhrase = cleanText;
  }

  playTTS('', '', {
    rawPhrase,
    chime: true,
    isHighlighted: true,
    interrupt: true,
    ttsRate: typeof payload.ttsRate === 'number' ? payload.ttsRate : (currentChatOverlayState.ttsRate || 0.93),
    ttsPitch: typeof payload.ttsPitch === 'number' ? payload.ttsPitch : (currentChatOverlayState.ttsPitch || 0.82),
    ttsVoiceName: payload.ttsVoiceName || currentChatOverlayState.ttsVoiceName || ''
  });

  chatDismissTimeout = setTimeout(() => {
    streamBottomChat.classList.remove('is-active');
    streamBottomChat.classList.remove('is-mod-special');
  }, 14000);
});

socket.on('stop-mod-tts', () => {
  if (chatDismissTimeout) clearTimeout(chatDismissTimeout);
  if (streamBottomChat) {
    streamBottomChat.classList.remove('is-active');
    streamBottomChat.classList.remove('is-mod-special');
  }
  stopAllOverlayTts();
});


// ============================================================
// MOTOR MULTICAM INTEGRADO EN EL OVERLAY PRINCIPAL (WEBRTC RECEIVER)
// ============================================================
const sceneMulticamLayer = document.getElementById('scene-multicam');
const multicamStage = document.getElementById('multicam-stage');
const camsContainer = document.getElementById('cams-container');
const audioContainer = document.getElementById('audio-container');

let isMulticamActive = false;

function showMulticamOverlay() {
  if (isMulticamActive) return;
  isMulticamActive = true;

  if (sceneMulticamLayer) {
    sceneMulticamLayer.classList.add('is-active');
  }

  // Si está en modo grid completo, añadir clase a body para suprimir HUD superior si se desea
  if (multicamSettingsCurrent.activeScene === 'grid') {
    document.body.classList.add('multicam-grid-active');
  } else {
    document.body.classList.remove('multicam-grid-active');
  }
}

function hideMulticamOverlay() {
  if (!isMulticamActive) return;
  isMulticamActive = false;

  if (sceneMulticamLayer) {
    sceneMulticamLayer.classList.remove('is-active');
  }
  document.body.classList.remove('multicam-grid-active');
}

// Configuración WebRTC con STUN y TURN Relay
const MULTICAM_RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:openrelay.metered.ca:80' },
    {
      urls: 'turn:openrelay.metered.ca:80',
      username: 'openrelayproject',
      credential: 'openrelayproject'
    },
    {
      urls: 'turn:openrelay.metered.ca:443',
      username: 'openrelayproject',
      credential: 'openrelayproject'
    },
    {
      urls: 'turn:openrelay.metered.ca:443?transport=tcp',
      username: 'openrelayproject',
      credential: 'openrelayproject'
    }
  ],
  iceCandidatePoolSize: 10
};

const MULTICAM_AVATAR_GRADIENTS = [
  'linear-gradient(135deg, #10b981, #047857)',
  'linear-gradient(135deg, #06b6d4, #0e7490)',
  'linear-gradient(135deg, #8b5cf6, #5b21b6)',
  'linear-gradient(135deg, #f59e0b, #b45309)',
  'linear-gradient(135deg, #ec4899, #be185d)',
  'linear-gradient(135deg, #3b82f6, #1d4ed8)',
  'linear-gradient(135deg, #f43f5e, #9f1239)'
];

function getMulticamGradient(name) {
  if (!name) return MULTICAM_AVATAR_GRADIENTS[0];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return MULTICAM_AVATAR_GRADIENTS[Math.abs(hash) % MULTICAM_AVATAR_GRADIENTS.length];
}

const multicamOverlayPeerId = 'obs-main-' + Math.random().toString(36).substring(2, 7);
const multicamRoomId = 'main';

let multicamSettingsCurrent = {
  activeScene: 'pip-corner-tr',
  showLabels: true,
  audioMutedOverall: false
};

const multicamKnownPeers = new Map();
const multicamPeerConnections = new Map();
const multicamRemoteStreams = new Map();
const multicamAudioAnalysers = new Map();
const multicamPendingIceCandidates = new Map();

// Conectarse a la sala de multicam como overlay receptor en el socket existente
socket.on('connect', () => {
  socket.emit('multicam-join', {
    roomId: multicamRoomId,
    peerId: multicamOverlayPeerId,
    role: 'overlay',
    userInfo: {
      name: 'OBS Main Overlay',
      hasVideo: false,
      hasAudio: false
    }
  }, (res) => {
    if (res && res.settings) {
      applyMulticamSettings(res.settings);
    }
    if (res && Array.isArray(res.peers)) {
      res.peers.forEach(peer => {
        if (peer.role !== 'overlay' && peer.id !== multicamOverlayPeerId) {
          multicamKnownPeers.set(peer.id, peer);
          prepareMulticamPeerConnection(peer.id);
        }
      });
      renderAllMulticamCams();
    }
  });
});

socket.on('multicam-settings-updated', (settings) => {
  applyMulticamSettings(settings);
});

function applyMulticamSettings(settings) {
  if (!settings) return;
  multicamSettingsCurrent = { ...multicamSettingsCurrent, ...settings };
  if (multicamStage) {
    multicamStage.className = 'scene-' + (multicamSettingsCurrent.activeScene || 'pip-corner-tr');
    if (typeof multicamSettingsCurrent.camScale !== 'undefined') {
      multicamStage.style.setProperty('--cam-scale', multicamSettingsCurrent.camScale);
    }
  }
  if (isMulticamActive) {
    if (multicamSettingsCurrent.activeScene === 'grid') {
      document.body.classList.add('multicam-grid-active');
    } else {
      document.body.classList.remove('multicam-grid-active');
    }
  }
  syncAllOverlayAudioState();
}

// Solo es vista previa incrustada del Panel de Host cuando la URL lleva explícitamente ?preview=1
const isOverlayEmbeddedPreview = new URLSearchParams(window.location.search).get('preview') === '1';

function syncAllOverlayAudioState() {
  const globalMuted = !!(isMasterMuted || multicamSettingsCurrent.audioMutedOverall || isOverlayEmbeddedPreview);
  if (isMasterMuted || multicamSettingsCurrent.audioMutedOverall) {
    if (typeof stopAllOverlayTts === 'function') {
      stopAllOverlayTts();
    } else if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (e) {}
    }
  } else if (isOverlayEmbeddedPreview) {
    if (obsTtsAudio) {
      try { obsTtsAudio.pause(); } catch (e) {}
    }
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (e) {}
    }
  }

  // 1. Nivel WebRTC Receiver: silenciar o reactivar pistas de audio entrantes directamente en cada RTCPeerConnection
  multicamPeerConnections.forEach((pc, peerId) => {
    const peer = multicamKnownPeers.get(peerId);
    const isHost = !!(peer && (peer.isHost || peer.role === 'host'));
    const shouldMute = globalMuted || isHost || !!(peer && peer.isStreamMuted);
    try {
      pc.getReceivers().forEach(receiver => {
        if (receiver.track && receiver.track.kind === 'audio') {
          receiver.track.enabled = !shouldMute;
        }
      });
    } catch (e) {}
  });

  // 2. Nivel MediaStream: silenciar o reactivar los AudioTracks de cada stream remoto y su elemento <audio>
  multicamRemoteStreams.forEach((stream, peerId) => {
    const peer = multicamKnownPeers.get(peerId);
    const isHost = !!(peer && (peer.isHost || peer.role === 'host'));
    const shouldMute = globalMuted || isHost || !!(peer && peer.isStreamMuted);
    try {
      stream.getAudioTracks().forEach(track => {
        track.enabled = !shouldMute;
      });
    } catch (e) {}

    const audioElem = document.getElementById('audio-' + peerId);
    if (audioElem) {
      audioElem.muted = shouldMute;
      audioElem.volume = shouldMute ? 0 : 1;
      if (shouldMute) {
        try { audioElem.pause(); } catch (e) {}
        audioElem.srcObject = null;
      } else {
        const audioTracks = stream.getAudioTracks();
        if (!audioElem.srcObject && audioTracks.length > 0) {
          audioElem.srcObject = new MediaStream(audioTracks);
        }
        audioElem.play().catch(e => console.warn('[Overlay Multicam] Reanudando audio:', e));
      }
    } else if (!shouldMute && stream.getAudioTracks().length > 0) {
      attachMulticamAudio(peerId, stream);
    }
  });

  // 3. Nivel DOM de Multicam: afectar ÚNICAMENTE a los elementos <audio> de #audio-container (NUNCA a #obs-music-audio)
  document.querySelectorAll('#audio-container audio').forEach(audioElem => {
    if (audioElem.id === 'obs-music-audio') return;
    const peerId = (audioElem.id || '').replace(/^audio-/, '');
    const peer = multicamKnownPeers.get(peerId);
    const isHost = !!(peer && (peer.isHost || peer.role === 'host'));
    const shouldMute = globalMuted || isHost || !!(peer && peer.isStreamMuted);
    audioElem.muted = shouldMute;
    audioElem.volume = shouldMute ? 0 : 1;
    if (shouldMute) {
      try { audioElem.pause(); } catch (e) {}
      audioElem.srcObject = null;
    } else {
      const stream = multicamRemoteStreams.get(peerId);
      if (stream && !audioElem.srcObject) {
        const audioTracks = stream.getAudioTracks();
        if (audioTracks.length > 0) {
          audioElem.srcObject = new MediaStream(audioTracks);
        }
      }
      if (audioElem.srcObject) {
        audioElem.play().catch(() => {});
      }
    }
  });

  if (typeof applyObsMusicVolume === 'function') {
    applyObsMusicVolume();
  }
}

socket.on('master-mute-changed', (data) => {
  if (data && typeof data.muted === 'boolean') {
    isMasterMuted = data.muted;
    multicamSettingsCurrent.audioMutedOverall = data.muted;
    syncAllOverlayAudioState();
  }
});

socket.on('multicam-peers-updated', ({ peers }) => {
  if (!Array.isArray(peers)) return;

  const incomingIds = new Set();
  peers.forEach(peer => {
    if (peer.role !== 'overlay' && peer.id !== multicamOverlayPeerId) {
      incomingIds.add(peer.id);
      const existing = multicamKnownPeers.get(peer.id);
      multicamKnownPeers.set(peer.id, peer);

      // Actualizar mute específico de stream en audio activo (el Anfitrión y los iframes de vista previa NUNCA suenan para evitar eco)
      const audioElem = document.getElementById('audio-' + peer.id);
      if (audioElem) {
        const isHost = !!(peer.isHost || peer.role === 'host');
        const isMuted = isHost || isMasterMuted || isOverlayEmbeddedPreview || !!multicamSettingsCurrent.audioMutedOverall || !!peer.isStreamMuted;
        audioElem.muted = isMuted;
        audioElem.volume = isMuted ? 0 : 1;
        if (isMuted) {
          audioElem.pause();
        } else {
          audioElem.play().catch(() => {});
        }
      }

      if (!existing) {
        prepareMulticamPeerConnection(peer.id);
      }
    }
  });

  multicamKnownPeers.forEach((p, id) => {
    if (!incomingIds.has(id)) {
      cleanupMulticamPeer(id);
    }
  });

  syncAllOverlayAudioState();
  renderAllMulticamCams();
});

socket.on('multicam-peer-left', ({ peerId }) => {
  cleanupMulticamPeer(peerId);
  renderAllMulticamCams();
});

function prepareMulticamPeerConnection(remotePeerId) {
  if (multicamPeerConnections.has(remotePeerId)) {
    return multicamPeerConnections.get(remotePeerId);
  }

  const pc = new RTCPeerConnection(MULTICAM_RTC_CONFIG);
  multicamPeerConnections.set(remotePeerId, pc);

  pc.onicecandidate = (event) => {
    if (event.candidate) {
      socket.emit('multicam-signal', {
        toPeerId: remotePeerId,
        fromPeerId: multicamOverlayPeerId,
        roomId: multicamRoomId,
        signal: { type: 'candidate', candidate: event.candidate }
      });
    }
  };

  pc.ontrack = (event) => {
    let stream = multicamRemoteStreams.get(remotePeerId);
    if (!stream) {
      stream = event.streams[0] || new MediaStream();
      multicamRemoteStreams.set(remotePeerId, stream);
    }
    if (event.track && !stream.getTracks().some(t => t.id === event.track.id)) {
      stream.addTrack(event.track);
    }
    if (event.streams && event.streams[0]) {
      event.streams[0].getTracks().forEach(t => {
        if (!stream.getTracks().some(existing => existing.id === t.id)) {
          stream.addTrack(t);
        }
      });
    }

    attachMulticamAudio(remotePeerId, stream);
    setupMulticamSpeakingDetector(remotePeerId, stream);
    renderAllMulticamCams();
  };

  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed' || pc.connectionState === 'closed') {
      cleanupMulticamPeer(remotePeerId);
      renderAllMulticamCams();
    }
  };

  return pc;
}

socket.on('multicam-signal', async ({ fromPeerId, signal }) => {
  let pc = multicamPeerConnections.get(fromPeerId);
  if (!pc) {
    pc = prepareMulticamPeerConnection(fromPeerId);
  }

  try {
    if (signal.type === 'offer') {
      await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));

      const pending = multicamPendingIceCandidates.get(fromPeerId) || [];
      for (const cand of pending) {
        try { await pc.addIceCandidate(new RTCIceCandidate(cand)); } catch (e) {}
      }
      multicamPendingIceCandidates.delete(fromPeerId);

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      socket.emit('multicam-signal', {
        toPeerId: fromPeerId,
        fromPeerId: multicamOverlayPeerId,
        roomId: multicamRoomId,
        signal: { type: 'answer', sdp: pc.localDescription }
      });
    } else if (signal.type === 'answer') {
      await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
      const pending = multicamPendingIceCandidates.get(fromPeerId) || [];
      for (const cand of pending) {
        try { await pc.addIceCandidate(new RTCIceCandidate(cand)); } catch (e) {}
      }
      multicamPendingIceCandidates.delete(fromPeerId);
    } else if (signal.type === 'candidate' && signal.candidate) {
      if (pc.remoteDescription && pc.remoteDescription.type) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
        } catch (e) {}
      } else {
        if (!multicamPendingIceCandidates.has(fromPeerId)) multicamPendingIceCandidates.set(fromPeerId, []);
        multicamPendingIceCandidates.get(fromPeerId).push(signal.candidate);
      }
    }
  } catch (err) {
    console.error('[Overlay Multicam] Error de señal WebRTC:', err);
  }
});

function cleanupMulticamPeer(peerId) {
  if (multicamPeerConnections.has(peerId)) {
    multicamPeerConnections.get(peerId).close();
    multicamPeerConnections.delete(peerId);
  }
  multicamRemoteStreams.delete(peerId);
  multicamKnownPeers.delete(peerId);
  multicamPendingIceCandidates.delete(peerId);

  if (multicamAudioAnalysers.has(peerId)) {
    try { multicamAudioAnalysers.get(peerId).context.close(); } catch (e) {}
    multicamAudioAnalysers.delete(peerId);
  }

  const audioElem = document.getElementById('audio-' + peerId);
  if (audioElem) audioElem.remove();

  const card = document.getElementById('cam-card-' + peerId);
  if (card) card.remove();
}

function attachMulticamAudio(peerId, stream) {
  if (!audioContainer) return;
  const audioTracks = stream.getAudioTracks();
  if (audioTracks.length === 0) return;

  let audioElem = document.getElementById('audio-' + peerId);
  if (!audioElem) {
    audioElem = document.createElement('audio');
    audioElem.id = 'audio-' + peerId;
    audioElem.autoplay = true;
    audioElem.playsInline = true;
    audioContainer.appendChild(audioElem);
  }
  const peerData = multicamKnownPeers.get(peerId);
  const isHost = !!(peerData && (peerData.isHost || peerData.role === 'host'));
  const isMuted = !!(isHost || isMasterMuted || multicamSettingsCurrent.audioMutedOverall || isOverlayEmbeddedPreview || (peerData && peerData.isStreamMuted));

  audioTracks.forEach(track => {
    track.enabled = !isMuted;
  });

  audioElem.muted = isMuted;
  audioElem.volume = isMuted ? 0 : 1;
  if (!isMuted) {
    audioElem.srcObject = new MediaStream(audioTracks);
    audioElem.play().catch(e => console.warn('[Overlay Multicam] Audio play error:', e));
  } else {
    audioElem.pause();
    audioElem.srcObject = null;
  }
}

const multicamSpeakingPeers = new Set();

socket.on('multicam-peer-speaking', ({ peerId, speaking }) => {
  if (!peerId) return;
  if (speaking) {
    multicamSpeakingPeers.add(peerId);
  } else {
    multicamSpeakingPeers.delete(peerId);
  }
  const peerData = multicamKnownPeers.get(peerId);
  const canShowSpeaking = speaking && (!peerData || !peerData.isStreamMuted || peerData.isHost) && (!peerData || peerData.hasAudio !== false);
  const card = document.getElementById('cam-card-' + peerId);
  if (card) {
    if (canShowSpeaking) {
      card.classList.add('is-speaking');
    } else {
      card.classList.remove('is-speaking');
    }
  }
});

function setupMulticamSpeakingDetector(peerId, stream) {
  if (multicamAudioAnalysers.has(peerId) || stream.getAudioTracks().length === 0) return;

  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    const audioContext = new AudioCtx();
    const source = audioContext.createMediaStreamSource(stream);
    const analyser = audioContext.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.4;
    source.connect(analyser);

    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    multicamAudioAnalysers.set(peerId, { context: audioContext, analyser, source });

    function check() {
      if (!multicamAudioAnalysers.has(peerId)) return;
      analyser.getByteFrequencyData(dataArray);
      let sum = 0;
      for (let i = 0; i < bufferLength; i++) sum += dataArray[i];
      const avg = sum / bufferLength;
      const peerData = multicamKnownPeers.get(peerId);
      const isSpeaking = (avg > 15 || multicamSpeakingPeers.has(peerId)) && (!peerData || !peerData.isStreamMuted || peerData.isHost) && (!peerData || peerData.hasAudio !== false);

      const card = document.getElementById('cam-card-' + peerId);
      if (card) {
        if (isSpeaking) {
          card.classList.add('is-speaking');
        } else {
          card.classList.remove('is-speaking');
        }
      }

      requestAnimationFrame(check);
    }
    check();
  } catch (e) {
    console.warn('[Overlay Multicam] AudioContext error:', e);
  }
}

function renderAllMulticamCams() {
  if (!multicamStage || !camsContainer) return;

  const visiblePeers = Array.from(multicamKnownPeers.values())
    .filter(peer => !peer.isHidden)
    .sort((a, b) => {
      if (a.slot !== null && b.slot !== null) return a.slot - b.slot;
      if (a.slot !== null) return -1;
      if (b.slot !== null) return 1;
      return a.joinedAt - b.joinedAt;
    });

  multicamStage.setAttribute('data-count', visiblePeers.length);

  const visibleIds = new Set(visiblePeers.map(p => p.id));
  Array.from(camsContainer.children).forEach(child => {
    const pId = child.getAttribute('data-peer-id');
    if (pId && !visibleIds.has(pId)) child.remove();
  });

  visiblePeers.forEach(peer => {
    renderMulticamCamCard(peer);
  });
}

function renderMulticamCamCard(peer) {
  let card = document.getElementById('cam-card-' + peer.id);
  const stream = multicamRemoteStreams.get(peer.id);
  const hasActiveVideo = peer.hasVideo && stream && stream.getVideoTracks().some(t => t.enabled && t.readyState === 'live');

  if (!card) {
    card = document.createElement('div');
    card.id = 'cam-card-' + peer.id;
    card.className = 'cam-card';
    card.setAttribute('data-peer-id', peer.id);
    camsContainer.appendChild(card);
  }
  if (multicamSpeakingPeers.has(peer.id) && peer.hasAudio !== false && (!peer.isStreamMuted || peer.isHost)) {
    card.classList.add('is-speaking');
  }

  const gradient = getMulticamGradient(peer.name);
  const initials = peer.initials || 'BV';

  card.innerHTML = `
    <video id="video-${peer.id}" autoplay playsinline muted class="cam-video ${hasActiveVideo ? '' : 'hidden'}"></video>

    <div id="avatar-box-${peer.id}" class="cam-avatar-box ${hasActiveVideo ? 'hidden' : ''}">
      <div class="cam-avatar-circle" style="background: ${peer.photo ? 'none' : gradient}">
        ${peer.photo ? `<img src="${peer.photo}" class="cam-avatar-img" alt="${peer.name}">` : `<span>${initials}</span>`}
      </div>
    </div>

    <div class="cam-lower-third">
      <span class="cam-status-dot ${hasActiveVideo ? '' : 'no-video'}"></span>
      <span class="cam-name-text">${peer.name || 'Invitado'}</span>
      ${peer.isHost ? '<span style="background: rgba(6, 182, 212, 0.3); color: #22d3ee; border: 1px solid rgba(6, 182, 212, 0.6); font-size: 10px; font-weight: bold; padding: 1px 6px; border-radius: 4px; margin-left: 6px; font-family: monospace;">👑 HOST</span>' : ''}
      ${peer.isStreamMuted ? '<span style="background: rgba(239, 68, 68, 0.3); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.5); font-size: 10px; font-weight: bold; padding: 1px 6px; border-radius: 4px; margin-left: 6px; font-family: sans-serif;">MUTE STREAM</span>' : ''}
      <svg class="cam-speaking-indicator" viewBox="0 0 24 24" fill="none" stroke="#00ff66" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"></path>
        <path d="M19 10v2a7 7 0 0 1-14 0v-2"></path>
      </svg>
    </div>
  `;

  const vElem = card.querySelector('#video-' + peer.id);
  if (vElem) {
    vElem.muted = true;
    vElem.defaultMuted = true;
    vElem.volume = 0;
    if (hasActiveVideo && stream) {
      // AISLAR PISTAS: El elemento <video> SOLO debe contener pistas de video, NUNCA de audio.
      // El audio en el overlay se procesa exclusivamente vía attachMulticamAudio en <audio id="audio-${peer.id}">
      const videoTracks = stream.getVideoTracks();
      vElem.srcObject = videoTracks.length > 0 ? new MediaStream(videoTracks) : null;
      vElem.play().catch(e => console.warn('[Overlay Multicam] Video play retry:', e));
    } else {
      vElem.srcObject = null;
    }
  }
}

// ============================================================
// SISTEMA DE PREGUNTAS ESTILO ¿QUIÉN QUIERE SER MILLONARIO? (HUD OBS)
// ============================================================
const millionaireQuizHud = document.getElementById('millionaire-quiz-hud');
const quizObsGameLogoWrap = document.getElementById('quiz-obs-game-logo-wrap');
const quizObsGameLogo = document.getElementById('quiz-obs-game-logo');
const quizObsCategoryText = document.getElementById('quiz-obs-category-text');
const quizObsQuestion = document.getElementById('quiz-obs-question');

const OBS_GAME_LOGOS = {
  'minecraft': { name: 'MINECRAFT', src: '/assets/games/minecraft.png' },
  'fortnite': { name: 'FORTNITE', src: '/assets/games/fortnite.png', invertWhite: true },
  'free-fire': { name: 'FREE FIRE', src: '/assets/games/free-fire.png', lightBadge: true },
  'lol': { name: 'LEAGUE OF LEGENDS', src: '/assets/games/lol.png' },
  'cod': { name: 'CALL OF DUTY', src: '/assets/games/cod.png' },
  'assassins-creed': { name: "ASSASSIN'S CREED", src: '/assets/games/assassins-creed.png', lightBadge: true },
  'wow': { name: 'WORLD OF WARCRAFT', src: '/assets/games/wow.png' },
  'dota2': { name: 'DOTA 2', src: '/assets/games/dota2.png', lightBadge: true },
  'overwatch': { name: 'OVERWATCH', src: '/assets/games/overwatch.png', lightBadge: true },
  'gtavi': { name: 'GRAND THEFT AUTO VI', src: '/assets/games/gtavi.png' },
  'warcraft': { name: 'WARCRAFT', src: '/assets/games/warcraft.png' },
  'among-us': { name: 'AMONG US', src: '/assets/games/among-us.png', invertWhite: true },
  'hearthstone': { name: 'HEARTHSTONE', src: '/assets/games/hearthstone.png' },
  'diablo': { name: 'DIABLO', src: '/assets/games/diablo.svg' },
  'final-fantasy': { name: 'FINAL FANTASY', src: '/assets/games/final-fantasy.png', invertWhite: true }
};

function resolveObsQuizHeaderMeta(quizState) {
  const stage = String(quizState.stage || '').toLowerCase().trim();
  const rawCat = String(quizState.category || '').trim();
  const gameEntry = OBS_GAME_LOGOS[stage] || null;

  if (gameEntry) {
    // Extraer subtexto tipo "(PREGUNTA 4 DE 10)" si existe en category
    const parenMatch = rawCat.match(/\(([^)]+)\)/);
    const subText = parenMatch ? `JUEGOS • ${parenMatch[1].toUpperCase()}` : 'TRIVIA GEEK • JUEGOS';
    return {
      title: (quizState.game ? String(quizState.game).toUpperCase() : gameEntry.name),
      sub: subText,
      logoSrc: gameEntry.src,
      invertWhite: !!gameEntry.invertWhite,
      lightBadge: !!gameEntry.lightBadge
    };
  }

  // Si es sección Anime o personalizada
  if (quizState.section === 'anime' || stage.startsWith('etapa')) {
    const cleanMain = rawCat.split('(')[0].replace(/ETAPA\s*\d+\s*•\s*/i, '').trim() || 'TRIVIA ANIME';
    const parenMatch = rawCat.match(/\(([^)]+)\)/);
    return {
      title: `ANIME • ${cleanMain}`,
      sub: parenMatch ? parenMatch[1].toUpperCase() : 'BIRRAVERDE STREAM',
      logoSrc: '/assets/isotipo.png',
      invertWhite: false,
      lightBadge: false
    };
  }

  return {
    title: rawCat || 'TRIVIA EN VIVO • BIRRAVERDE',
    sub: 'BIRRAVERDE STREAM',
    logoSrc: '/assets/isotipo.png',
    invertWhite: false,
    lightBadge: false
  };
}

const quizOptionEls = {
  A: {
    wrapper: document.getElementById('quiz-obs-opt-A'),
    text: document.getElementById('quiz-obs-text-A'),
    badge: document.getElementById('quiz-obs-badge-A')
  },
  B: {
    wrapper: document.getElementById('quiz-obs-opt-B'),
    text: document.getElementById('quiz-obs-text-B'),
    badge: document.getElementById('quiz-obs-badge-B')
  },
  C: {
    wrapper: document.getElementById('quiz-obs-opt-C'),
    text: document.getElementById('quiz-obs-text-C'),
    badge: document.getElementById('quiz-obs-badge-C')
  },
  D: {
    wrapper: document.getElementById('quiz-obs-opt-D'),
    text: document.getElementById('quiz-obs-text-D'),
    badge: document.getElementById('quiz-obs-badge-D')
  }
};

let lastQuizCorrectRevealedState = false;

// ============================================================
// MOTOR DE AUDIO REAL PARA CONCURSO DE PREGUNTAS (MP3 DE ESTUDIO)
// ============================================================
const OBS_QUIZ_SFX_CONFIG = {
  buzz: { url: '/assets/sfx/buzzer-alert.mp3?v=4', volume: 0.65, maxDurationMs: 1800 },
  rebound: { url: '/assets/sfx/rebound-alert.mp3?v=4', volume: 0.58, maxDurationMs: 1800 },
  check: { url: '/assets/sfx/answer-correct.mp3?v=2', volume: 0.72, maxDurationMs: 3200 },
  fail: { url: '/assets/sfx/answer-wrong.mp3?v=2', volume: 0.68, maxDurationMs: 2600 },
  tick: { url: '/assets/sfx/countdown-tick.mp3?v=3', volume: 0.62, loop: true },
  winner: { url: '/assets/sfx/winner-fanfare.mp3?v=2', volume: 0.78, maxDurationMs: 4200 }
};

const obsQuizSfxInstances = {};
const obsQuizSfxTimers = {};
const obsQuizSfxLastPlayedAt = {};
let isObsClockTicking = false;

function preloadObsQuizSfx() {
  Object.entries(OBS_QUIZ_SFX_CONFIG).forEach(([key, cfg]) => {
    try {
      const audio = new Audio(cfg.url);
      audio.preload = 'auto';
      audio.volume = cfg.volume;
      if (cfg.loop) audio.loop = true;
      obsQuizSfxInstances[key] = audio;
    } catch (e) {}
  });
}
preloadObsQuizSfx();

function stopObsClockTickTock() {
  isObsClockTicking = false;
  stopObsQuizSfx('tick');
}

function startObsClockTickTock() {
  if (isObsClockTicking || !canPlayObsQuizSfx()) return;
  const cfg = OBS_QUIZ_SFX_CONFIG.tick;
  if (!cfg) return;
  try {
    const audio = obsQuizSfxInstances.tick || new Audio(cfg.url);
    obsQuizSfxInstances.tick = audio;
    audio.loop = true;
    audio.volume = cfg.volume;
    audio.currentTime = 0;
    const p = audio.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
    isObsClockTicking = true;
  } catch (e) {}
}

function stopObsQuizSfx(key) {
  if (obsQuizSfxTimers[key]) {
    clearTimeout(obsQuizSfxTimers[key]);
    obsQuizSfxTimers[key] = null;
  }
  const audio = obsQuizSfxInstances[key];
  if (audio) {
    try {
      audio.pause();
      audio.currentTime = 0;
    } catch (e) {}
  }
}

function playObsRealQuizSfx(key, options = {}) {
  if (!canPlayObsQuizSfx()) return;
  const cfg = OBS_QUIZ_SFX_CONFIG[key];
  if (!cfg) return;

  const nowMs = Date.now();
  if (obsQuizSfxLastPlayedAt[key] && (nowMs - obsQuizSfxLastPlayedAt[key]) < 350) {
    return;
  }
  obsQuizSfxLastPlayedAt[key] = nowMs;

  // Cortar alertas anteriores y tic-tac de reloj al cambiar de evento
  if (key === 'check' || key === 'fail' || key === 'winner' || key === 'rebound' || key === 'buzz') {
    stopObsClockTickTock();
    if (key !== 'buzz') stopObsQuizSfx('buzz');
  }
  stopObsQuizSfx(key);

  try {
    const audio = obsQuizSfxInstances[key] || new Audio(cfg.url);
    obsQuizSfxInstances[key] = audio;
    const baseVol = typeof options.volume === 'number' ? options.volume : cfg.volume;
    audio.volume = Math.max(0, Math.min(1, baseVol));
    audio.currentTime = 0;

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch((err) => {
        console.warn(`[Overlay Quiz SFX] No se pudo reproducir ${key}:`, err.message || err);
      });
    }

    const maxMs = typeof options.maxDurationMs === 'number' ? options.maxDurationMs : cfg.maxDurationMs;
    if (maxMs && maxMs > 0) {
      const fadeStartMs = Math.max(80, maxMs - 180);
      obsQuizSfxTimers[key] = setTimeout(() => {
        // Desvanecimiento breve para corte limpio sin "clic"
        const startVol = audio.volume;
        let step = 0;
        const steps = 6;
        const fadeInt = setInterval(() => {
          step++;
          if (step >= steps) {
            clearInterval(fadeInt);
            stopObsQuizSfx(key);
            audio.volume = baseVol;
          } else {
            audio.volume = Math.max(0, startVol * (1 - step / steps));
          }
        }, 30);
      }, fadeStartMs);
    }
  } catch (err) {
    console.warn(`[Overlay Quiz SFX] Error reproduciendo ${key}:`, err);
  }
}

function playMillionaireRevealSound() {
  playObsRealQuizSfx('check');
}

function updateMillionaireQuizHud(quizState, quizGameState = null) {
  if (!millionaireQuizHud || !quizState) return;

  const qg = quizGameState || currentObsQuizGameState;
  const isGameActive = !!(qg && qg.enabled);
  const wrongOptionsList = (isGameActive && Array.isArray(qg.wrongOptions)) ? qg.wrongOptions : [];
  const correctMeta = (isGameActive && qg.correctAnswerMeta) ? qg.correctAnswerMeta : null;

  const isVisible = !!quizState.isVisible;
  const showCorrect = !!quizState.showCorrect;
  const isBoolean = quizState.type === 'boolean';
  const correctOpt = ['A', 'B', 'C', 'D'].includes(quizState.correctOption) ? quizState.correctOption : 'A';
  const selectedOpt = ['A', 'B', 'C', 'D'].includes(quizState.selectedOption) ? quizState.selectedOption : null;
  const opts = quizState.options || {};

  millionaireQuizHud.classList.toggle('is-boolean-mode', isBoolean);

  // Solo Logo del Juego + Nombre Destacado
  const headerMeta = resolveObsQuizHeaderMeta(quizState);
  if (quizObsCategoryText) {
    quizObsCategoryText.textContent = headerMeta.title;
  }
  if (quizObsGameLogo) {
    if (quizObsGameLogo.getAttribute('src') !== headerMeta.logoSrc) {
      quizObsGameLogo.setAttribute('src', headerMeta.logoSrc);
    }
    quizObsGameLogo.classList.toggle('is-invert-white', !!headerMeta.invertWhite);
  }
  if (quizObsGameLogoWrap) {
    quizObsGameLogoWrap.classList.toggle('is-light-badge', !!headerMeta.lightBadge);
  }

  // Texto de la Pregunta
  if (quizObsQuestion) {
    const qText = quizState.question || '¿PREGUNTA EN VIVO?';
    quizObsQuestion.textContent = qText;
    if (qText.length > 95) {
      quizObsQuestion.classList.add('is-long-text');
    } else {
      quizObsQuestion.classList.remove('is-long-text');
    }
  }

  // Actualizar las opciones (A, B, C, D)
  ['A', 'B', 'C', 'D'].forEach((letter) => {
    const item = quizOptionEls[letter];
    if (!item || !item.wrapper) return;

    if (item.text) {
      if (isBoolean && letter === 'A') {
        item.text.textContent = opts.A || 'VERDADERO';
      } else if (isBoolean && letter === 'B') {
        item.text.textContent = opts.B || 'FALSO';
      } else {
        item.text.textContent = opts[letter] || `Opción ${letter}`;
      }
    }

    // Limpiar clases de estado previas
    item.wrapper.classList.remove('is-selected', 'is-correct-revealed', 'is-wrong-revealed', 'is-dimmed');

    const wrongPick = wrongOptionsList.find(w => w.option === letter);

    if (showCorrect) {
      if (letter === correctOpt) {
        item.wrapper.classList.add('is-correct-revealed');
        if (item.badge) {
          item.badge.textContent = (correctMeta && correctMeta.option === letter && correctMeta.teamName)
            ? `✓ ${correctMeta.teamName}`
            : '✓ CORRECTA';
        }
      } else if (wrongPick) {
        // Mantener en ROJO todas las respuestas incorrectas elegidas por los equipos
        item.wrapper.classList.add('is-wrong-revealed');
        if (item.badge) {
          item.badge.textContent = `✕ ${wrongPick.teamName || 'INCORRECTA'}`;
        }
      } else if (selectedOpt && letter === selectedOpt && selectedOpt !== correctOpt) {
        item.wrapper.classList.add('is-wrong-revealed');
        if (item.badge) item.badge.textContent = '✕ INCORRECTA';
      } else {
        item.wrapper.classList.add('is-dimmed');
      }
    } else if (wrongPick) {
      // Mostrar inmediatamente en ROJO cuando un equipo marcó mal desde el teléfono
      item.wrapper.classList.add('is-wrong-revealed');
      if (item.badge) {
        item.badge.textContent = `✕ ${wrongPick.teamName || 'INCORRECTA'}`;
      }
    } else if (selectedOpt && letter === selectedOpt) {
      item.wrapper.classList.add('is-selected');
    }
  });

  if (showCorrect) {
    millionaireQuizHud.classList.add('is-answer-revealed');
    if (!lastQuizCorrectRevealedState && isVisible) {
      playMillionaireRevealSound();
    }
  } else {
    millionaireQuizHud.classList.remove('is-answer-revealed');
  }
  lastQuizCorrectRevealedState = showCorrect;

  if (isVisible) {
    millionaireQuizHud.classList.add('is-visible');
    document.body.classList.add('quiz-hud-active');
  } else {
    millionaireQuizHud.classList.remove('is-visible');
    document.body.classList.remove('quiz-hud-active');
  }
}

// ============================================================
// JUEGO ACTIVO POR EQUIPOS + SONIDO DE EMERGENCIA + CRONÓMETRO 10s (OBS)
// ============================================================
const quizObsScreenEdgeGlow = document.getElementById('quiz-obs-screen-edge-glow');
const quizObsScoreboard = document.getElementById('quiz-obs-scoreboard');

let currentObsQuizGameState = null;
let lastObsBuzzerEventId = null;
let lastObsTickSec = null;
let obsEdgeGlowTimer = null;

function triggerObsScreenEdgeFlash(color) {
  if (!quizObsScreenEdgeGlow) return;
  const accent = color || '#00ff66';
  quizObsScreenEdgeGlow.style.setProperty('--edge-color', accent);
  quizObsScreenEdgeGlow.classList.remove('is-flashing');
  void quizObsScreenEdgeGlow.offsetWidth;
  quizObsScreenEdgeGlow.classList.add('is-flashing');

  if (obsEdgeGlowTimer) clearTimeout(obsEdgeGlowTimer);
  obsEdgeGlowTimer = setTimeout(() => {
    obsEdgeGlowTimer = null;
    quizObsScreenEdgeGlow.classList.remove('is-flashing');
  }, 1220);
}

function canPlayObsQuizSfx() {
  return !(isMasterMuted || (typeof multicamSettingsCurrent !== 'undefined' && multicamSettingsCurrent.audioMutedOverall) || isOverlayEmbeddedPreview);
}

// Sonido REAL de Botón de Alerta / Emergencia de concurso de preguntas
function playQuizEmergencyBuzzerSound() {
  playObsRealQuizSfx('buzz');
}

// Sonido REAL de Rebote / Cambio de turno
function playQuizReboundSound() {
  playObsRealQuizSfx('rebound');
}

// Sonido REAL CHECK (respuesta correcta)
function playQuizCheckSound() {
  playObsRealQuizSfx('check');
}

// Sonido REAL FAIL (buzzer de respuesta incorrecta / tiempo agotado)
function playQuizFailSound() {
  playObsRealQuizSfx('fail');
}

// Sonido de tiempo agotado para todos
function playQuizExpiredSound() {
  playObsRealQuizSfx('fail');
}

// Tick real de alerta en los últimos 3 segundos
function playQuizCountdownTickSound() {
  playObsRealQuizSfx('tick');
}

// Fanfarria real triunfal cuando un equipo llega a la meta (100 pts)
function playQuizWinnerFanfareSound() {
  playObsRealQuizSfx('winner');
}

function escapeObsHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function updateQuizGameObsHud(quizGame, quizState) {
  currentObsQuizGameState = quizGame;
  if (!quizGame) return;

  const isEnabled = !!quizGame.enabled;
  const activeCount = Math.max(2, Math.min(4, quizGame.teamCount || 2));
  const activeTeams = Array.isArray(quizGame.teams) ? quizGame.teams.slice(0, activeCount) : [];
  const target = Math.max(10, quizGame.targetScore || 100);
  const lockedIds = Array.isArray(quizGame.lockedOutTeamIds) ? quizGame.lockedOutTeamIds : [];

  // 1. Marcador grande en esquinas + Cronómetro de 10s al lado del equipo en turno
  if (quizObsScoreboard) {
    if (isEnabled && quizGame.showScoreboardOnObs !== false) {
      const totalSec = Math.max(3, quizGame.turnDurationSec || 10);
      const initialTimerText = quizGame.buzzerState === 'paused' && typeof quizGame.pausedRemainingMs === 'number'
        ? (quizGame.pausedRemainingMs / 1000).toFixed(1)
        : (quizGame.turnEndsAt ? Math.max(0, (quizGame.turnEndsAt - Date.now()) / 1000).toFixed(1) : totalSec.toFixed(1));

      const renderTeamSlot = (team, side) => {
        const hasWinner = !!quizGame.winnerTeamId;
        const isWinner = hasWinner && quizGame.winnerTeamId === team.id;
        const isRunnerUp = hasWinner && !isWinner;
        const isTurn = !hasWinner && quizGame.activeTurnTeamId === team.id && (quizGame.buzzerState === 'answering' || quizGame.buzzerState === 'paused');
        const isLocked = !hasWinner && lockedIds.includes(team.id);
        const pct = Math.min(100, Math.round(((team.score || 0) / target) * 100));
        const players = Array.isArray(team.players) ? team.players : [];
        const playersCount = players.length;
        const playerLabel = quizGame.buzzedByPlayer ? String(quizGame.buzzedByPlayer).toUpperCase() : 'EN TURNO';
        const statusTxt = isWinner
          ? '👑 ¡GANADOR!'
          : isTurn
            ? (quizGame.buzzerState === 'paused' ? '⏸ PAUSADO' : (quizGame.isReboundTurn ? '⚡ REBOTE' : `🚨 ${escapeObsHtml(playerLabel)}`))
            : isLocked
              ? '✕ SIN TURNO'
              : `${playersCount} JUG.`;

        const accent = escapeObsHtml(team.color || '#00ff66');
        const crownHtml = isWinner ? `<div class="quiz-obs-corner-crown">👑</div>` : '';
        const winnerPlayersHtml = (isWinner && players.length > 0)
          ? `<div class="quiz-obs-winner-players-row">${players.map(p => `<span class="quiz-obs-winner-mini-pill">⭐ ${escapeObsHtml(p.name)}</span>`).join('')}</div>`
          : '';

        const cardHtml = `
          <div class="quiz-obs-team-card-wrap${isWinner ? ' is-winner-wrap' : ''}${isRunnerUp ? ' is-runner-up' : ''}">
            ${crownHtml}
            <div class="quiz-obs-team-card${isWinner ? ' is-winner' : ''}${isTurn ? ' is-active-turn' : ''}${isLocked ? ' is-locked-out' : ''}" style="--team-accent:${accent};">
              <div class="quiz-obs-team-top">
                <div class="quiz-obs-team-name">${escapeObsHtml(team.name)}</div>
                <div class="quiz-obs-team-score">${team.score || 0}<span>/${target}</span></div>
              </div>
              <div class="quiz-obs-team-bar">
                <div class="quiz-obs-team-bar-fill" style="width:${pct}%;"></div>
              </div>
              <div class="quiz-obs-team-sub">
                <span style="${isWinner ? 'color:#fde047;' : ''}">${statusTxt}</span>
                <span>${pct}%</span>
              </div>
              ${winnerPlayersHtml}
            </div>
          </div>
        `;

        const timerHtml = isTurn ? `
          <div class="quiz-obs-side-timer" style="--team-accent:${accent};">
            <div class="quiz-obs-side-timer-row">
              <span class="quiz-obs-side-timer-digits" data-active-timer-digits="1">${initialTimerText}</span>
              <span class="quiz-obs-side-timer-unit">SEG</span>
            </div>
            <div class="quiz-obs-side-timer-track">
              <div class="quiz-obs-side-timer-fill" data-active-timer-fill="1" style="width:100%;"></div>
            </div>
          </div>
        ` : '';

        // En esquina izquierda: [Recuadro] [Cronómetro]
        // En esquina derecha:   [Cronómetro] [Recuadro]
        return `
          <div class="quiz-obs-team-slot">
            ${side === 'right' ? timerHtml + cardHtml : cardHtml + timerHtml}
          </div>
        `;
      };

      const leftTeams = activeTeams.filter((_, idx) => idx % 2 === 0);
      const rightTeams = activeTeams.filter((_, idx) => idx % 2 === 1);

      quizObsScoreboard.innerHTML = `
        <div class="quiz-obs-corner-stack quiz-obs-corner-left">
          ${leftTeams.map(t => renderTeamSlot(t, 'left')).join('')}
        </div>
        <div class="quiz-obs-corner-stack quiz-obs-corner-right">
          ${rightTeams.map(t => renderTeamSlot(t, 'right')).join('')}
        </div>
      `;
      quizObsScoreboard.classList.add('is-visible');
    } else {
      quizObsScoreboard.classList.remove('is-visible');
    }
  }
}

// Reaccionar instantáneamente a eventos de Buzzer: sonidos reales + calado en bordes de pantalla
socket.on('quiz-buzzer-event', (evt) => {
  if (!evt || evt.id === lastObsBuzzerEventId) return;
  lastObsBuzzerEventId = evt.id;

  if (evt.type === 'buzz') {
    playQuizEmergencyBuzzerSound();
    triggerObsScreenEdgeFlash(evt.teamColor || '#ef4444');
  } else if (evt.type === 'rebound') {
    playQuizReboundSound();
    triggerObsScreenEdgeFlash(evt.teamColor || '#38bdf8');
  } else if (evt.type === 'answer_correct') {
    playQuizCheckSound();
  } else if (evt.type === 'answer_wrong') {
    playQuizFailSound();
  } else if (evt.type === 'all_expired') {
    playQuizFailSound();
  } else if (evt.type === 'winner') {
    playQuizCheckSound();
    triggerObsScreenEdgeFlash(evt.teamColor || '#00ff66');
    setTimeout(() => playQuizWinnerFanfareSound(), 280);
  }
});

// Reloj suave de 10 segundos al lado del recuadro del equipo en turno + tic-tac clásico real al acabarse el tiempo
function tickObsQuizGameTimer() {
  const qg = currentObsQuizGameState;
  if (qg && qg.enabled && quizObsScoreboard) {
    const digitsEl = quizObsScoreboard.querySelector('[data-active-timer-digits="1"]');
    const fillEl = quizObsScoreboard.querySelector('[data-active-timer-fill="1"]');
    if (digitsEl && fillEl) {
      const totalMs = Math.max(3, qg.turnDurationSec || 10) * 1000;
      if (qg.buzzerState === 'answering' && qg.turnEndsAt) {
        const remMs = Math.max(0, qg.turnEndsAt - Date.now());
        digitsEl.textContent = (remMs / 1000).toFixed(1);
        const pct = Math.max(0, Math.min(100, (remMs / totalMs) * 100));
        fillEl.style.width = `${pct}%`;

        if (remMs <= 4200 && remMs > 120) {
          digitsEl.classList.add('is-urgent');
          startObsClockTickTock();
        } else {
          digitsEl.classList.remove('is-urgent');
          if (isObsClockTicking) stopObsClockTickTock();
        }
      } else if (qg.buzzerState === 'paused' && typeof qg.pausedRemainingMs === 'number') {
        digitsEl.textContent = (qg.pausedRemainingMs / 1000).toFixed(1);
        const pct = Math.max(0, Math.min(100, (qg.pausedRemainingMs / totalMs) * 100));
        fillEl.style.width = `${pct}%`;
        digitsEl.classList.remove('is-urgent');
        if (isObsClockTicking) stopObsClockTickTock();
      } else {
        if (isObsClockTicking) stopObsClockTickTock();
      }
    } else if (isObsClockTicking) {
      stopObsClockTickTock();
    }
  } else if (isObsClockTicking) {
    stopObsClockTickTock();
  }
  requestAnimationFrame(tickObsQuizGameTimer);
}
requestAnimationFrame(tickObsQuizGameTimer);

// ============================================================
// REPRODUCTOR DE MÚSICA EN STREAM Y HUD DE NOTIFICACIÓN "SONANDO AHORA" (OBS)
// ============================================================
const DEFAULT_OBS_MUSIC_COVER = '/assets/music-default-cover.svg';
const obsMusicAudio = document.getElementById('obs-music-audio');
const musicNowPlayingHud = document.getElementById('music-now-playing-hud');
const obsMusicCover = document.getElementById('obs-music-cover');
const obsMusicTitle = document.getElementById('obs-music-title');
const obsMusicArtist = document.getElementById('obs-music-artist');
const sceneMusicMiniHud = document.getElementById('scene-music-mini-hud');
const sceneMusicMiniTitle = document.getElementById('scene-music-mini-title');
const sceneMusicMiniArtist = document.getElementById('scene-music-mini-artist');

let currentObsMusicState = {
  isPlaying: false,
  currentTrackId: null,
  currentTrack: null,
  volume: 75,
  isMuted: false,
  notificationDurationSec: 8,
  loadingSceneMiniHud: true
};

function updateSceneMusicMiniHud() {
  if (!sceneMusicMiniHud) return;
  const track = currentObsMusicState && currentObsMusicState.currentTrack;
  if (track) {
    if (sceneMusicMiniTitle) {
      sceneMusicMiniTitle.textContent = track.title || 'CANCIÓN EN VIVO';
    }
    if (sceneMusicMiniArtist) {
      sceneMusicMiniArtist.textContent = track.artist || 'Artista';
    }
  }
  const isMainHudVisible = !!(musicNowPlayingHud && musicNowPlayingHud.classList.contains('is-visible'));
  const shouldShowMini = !!(
    currentObsMusicState &&
    currentObsMusicState.loadingSceneMiniHud !== false &&
    currentObsMusicState.isPlaying &&
    track &&
    track.title &&
    !isMainHudVisible
  );
  sceneMusicMiniHud.classList.toggle('is-visible', shouldShowMini);
}
let musicHudHideTimer = null;
let lastNotifiedPlayKeyOnObs = null;

// Controlador de Fade-In / Fade-Out suave para Play, Pause, Stop y cambio de canciones (Siguiente / Anterior)
const OBS_MUSIC_FADE_IN_MS = 650;
const OBS_MUSIC_FADE_OUT_MS = 520;
const OBS_MUSIC_SWITCH_FADE_OUT_MS = 480;
let obsMusicFadeTimer = null;
let activeMusicFadeMode = null; // 'in' | 'out-pause' | 'out-stop' | 'out-switch' | null
let musicTransitionToken = 0;
let pendingTargetTrackUrl = '';
let lastExecutedPlayTriggerKey = '';

function isObsMusicEffectivelyMuted() {
  return !!(
    isOverlayEmbeddedPreview ||
    isMasterMuted ||
    currentObsMusicState.isMuted
  );
}

function getTargetObsMusicVolume() {
  if (isObsMusicEffectivelyMuted()) return 0;
  const vol = typeof currentObsMusicState.volume === 'number' ? currentObsMusicState.volume : 75;
  const baseVol = Math.max(0, Math.min(1, vol / 100));
  // Atenuar música de fondo automáticamente mientras el bot TTS habla para máxima claridad
  return isTtsAudioSpeaking ? Number((baseVol * 0.22).toFixed(3)) : baseVol;
}

function stopObsMusicFadeTimer() {
  if (obsMusicFadeTimer) {
    clearInterval(obsMusicFadeTimer);
    obsMusicFadeTimer = null;
  }
}

function fadeObsMusicVolumeTo(targetVolGetter, durationMs, mode, onComplete) {
  if (!obsMusicAudio) {
    if (typeof onComplete === 'function') onComplete();
    return;
  }
  stopObsMusicFadeTimer();
  activeMusicFadeMode = mode;

  const startVol = Math.max(0, Math.min(1, Number(obsMusicAudio.volume) || 0));
  const initialTarget = typeof targetVolGetter === 'function' ? targetVolGetter() : Number(targetVolGetter) || 0;

  if (durationMs <= 0 || Math.abs(startVol - initialTarget) < 0.008) {
    obsMusicAudio.volume = Math.max(0, Math.min(1, initialTarget));
    activeMusicFadeMode = null;
    if (typeof onComplete === 'function') onComplete();
    return;
  }

  const startedAt = performance.now();
  const stepMs = 20;

  obsMusicFadeTimer = setInterval(() => {
    const elapsed = performance.now() - startedAt;
    const progress = Math.max(0, Math.min(1, elapsed / durationMs));
    // Curva suave ease-in-out para que el oído perciba una transición natural y progresiva
    const eased = progress < 0.5
      ? 2 * progress * progress
      : 1 - Math.pow(-2 * progress + 2, 2) / 2;

    const dynamicTarget = typeof targetVolGetter === 'function' ? targetVolGetter() : initialTarget;
    const nextVol = startVol + (dynamicTarget - startVol) * eased;
    obsMusicAudio.volume = Math.max(0, Math.min(1, nextVol));

    if (progress >= 1) {
      stopObsMusicFadeTimer();
      obsMusicAudio.volume = Math.max(0, Math.min(1, dynamicTarget));
      activeMusicFadeMode = null;
      if (typeof onComplete === 'function') onComplete();
    }
  }, stepMs);
}

function applyObsMusicVolume() {
  if (!obsMusicAudio) return;
  const muted = isObsMusicEffectivelyMuted();
  obsMusicAudio.muted = muted;

  // Si hay un fade-out activo (pausa, stop o cambio de canción), no interrumpir la caída suave de volumen
  if (activeMusicFadeMode === 'out-pause' || activeMusicFadeMode === 'out-stop' || activeMusicFadeMode === 'out-switch') {
    if (muted) {
      obsMusicAudio.volume = 0;
    }
    return;
  }

  // Si hay un fade-in activo, el timer ya lee getTargetObsMusicVolume() dinámicamente en cada paso
  if (activeMusicFadeMode === 'in' && obsMusicFadeTimer) {
    return;
  }

  obsMusicAudio.volume = getTargetObsMusicVolume();
}

function fadeOutAndPauseObsMusic(offsetSec) {
  if (!obsMusicAudio) return;
  if (isOverlayEmbeddedPreview) {
    stopObsMusicFadeTimer();
    activeMusicFadeMode = null;
    obsMusicAudio.volume = 0;
    if (!obsMusicAudio.paused) {
      try { obsMusicAudio.pause(); } catch (e) {}
    }
    return;
  }

  // Si ya está haciendo fade-out de pausa o stop, dejar que termine suavemente
  if (activeMusicFadeMode === 'out-pause' || activeMusicFadeMode === 'out-stop') {
    return;
  }

  if (obsMusicAudio.paused || obsMusicAudio.volume <= 0.01) {
    stopObsMusicFadeTimer();
    activeMusicFadeMode = null;
    obsMusicAudio.volume = 0;
    try { obsMusicAudio.pause(); } catch (e) {}
    if (typeof offsetSec === 'number' && obsMusicAudio.readyState >= 1) {
      try { obsMusicAudio.currentTime = offsetSec; } catch (e) {}
    }
    return;
  }

  const token = ++musicTransitionToken;
  fadeObsMusicVolumeTo(0, OBS_MUSIC_FADE_OUT_MS, 'out-pause', () => {
    if (token !== musicTransitionToken) return;
    try { obsMusicAudio.pause(); } catch (e) {}
    if (typeof offsetSec === 'number' && obsMusicAudio.readyState >= 1) {
      try { obsMusicAudio.currentTime = offsetSec; } catch (e) {}
    }
  });
}

function fadeOutAndStopObsMusic() {
  if (!obsMusicAudio) return;
  pendingTargetTrackUrl = '';
  if (isOverlayEmbeddedPreview || obsMusicAudio.paused || obsMusicAudio.volume <= 0.01) {
    stopObsMusicFadeTimer();
    activeMusicFadeMode = null;
    obsMusicAudio.volume = 0;
    try { obsMusicAudio.pause(); } catch (e) {}
    try { obsMusicAudio.currentTime = 0; } catch (e) {}
    return;
  }

  if (activeMusicFadeMode === 'out-stop') {
    return;
  }

  const token = ++musicTransitionToken;
  fadeObsMusicVolumeTo(0, OBS_MUSIC_FADE_OUT_MS, 'out-stop', () => {
    if (token !== musicTransitionToken) return;
    try { obsMusicAudio.pause(); } catch (e) {}
    try { obsMusicAudio.currentTime = 0; } catch (e) {}
  });
}

function showOverlayAudioUnlockPrompt() {
  if (isOverlayEmbeddedPreview) return;
  let banner = document.getElementById('obs-audio-unlock-banner');
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'obs-audio-unlock-banner';
    banner.style.cssText = 'position:fixed;top:18px;right:18px;z-index:200000;background:rgba(6,16,12,0.96);border:2px solid #00ff66;color:#00ff66;padding:10px 18px;border-radius:12px;font-family:Chakra Petch,sans-serif;font-size:14px;font-weight:800;cursor:pointer;pointer-events:auto;box-shadow:0 0 25px rgba(0,255,102,0.45);display:flex;align-items:center;gap:8px;';
    banner.innerHTML = '<span>🔊 Haz clic aquí en /overlay para activar el audio del navegador</span>';
    document.body.appendChild(banner);
    banner.addEventListener('click', () => {
      banner.remove();
      if (typeof replayPendingBlockedTts === 'function') {
        replayPendingBlockedTts();
      }
      if (obsMusicAudio && currentObsMusicState.isPlaying) {
        obsMusicAudio.muted = isObsMusicEffectivelyMuted();
        obsMusicAudio.volume = 0;
        obsMusicAudio.play().then(() => {
          fadeObsMusicVolumeTo(getTargetObsMusicVolume, OBS_MUSIC_FADE_IN_MS, 'in');
        }).catch(() => {});
      }
    });
  }
}

function clearOverlayAudioUnlockPrompt() {
  const banner = document.getElementById('obs-audio-unlock-banner');
  if (banner) banner.remove();
}

['click', 'pointerdown', 'keydown', 'touchstart'].forEach((evtName) => {
  window.addEventListener(evtName, () => {
    clearOverlayAudioUnlockPrompt();
    if (typeof replayPendingBlockedTts === 'function') {
      replayPendingBlockedTts();
    }
    if (!isOverlayEmbeddedPreview && obsMusicAudio && currentObsMusicState.isPlaying && obsMusicAudio.paused && !activeMusicFadeMode) {
      obsMusicAudio.muted = isObsMusicEffectivelyMuted();
      obsMusicAudio.volume = 0;
      obsMusicAudio.play().then(() => {
        fadeObsMusicVolumeTo(getTargetObsMusicVolume, OBS_MUSIC_FADE_IN_MS, 'in');
      }).catch(() => {});
    }
  }, { passive: true });
});

function startObsTrackWithFadeIn(trackUrl, targetOffsetSec, token) {
  if (!obsMusicAudio || token !== musicTransitionToken) return;

  const currentTrackUrl = obsMusicAudio.getAttribute('data-track-url') || '';
  const isNewUrl = currentTrackUrl !== trackUrl;

  obsMusicAudio.muted = isObsMusicEffectivelyMuted();

  if (isNewUrl) {
    obsMusicAudio.setAttribute('data-track-url', trackUrl);
    obsMusicAudio.src = trackUrl;
    if (targetOffsetSec > 1.2) {
      obsMusicAudio.addEventListener('loadedmetadata', () => {
        if (token !== musicTransitionToken) return;
        try { obsMusicAudio.currentTime = targetOffsetSec; } catch (e) {}
      }, { once: true });
    }
  } else if (typeof targetOffsetSec === 'number') {
    if (targetOffsetSec <= 0.3 && (obsMusicAudio.currentTime || 0) > 1.0) {
      if (obsMusicAudio.readyState >= 1) {
        try { obsMusicAudio.currentTime = 0; } catch (e) {}
      }
    } else if (Math.abs((obsMusicAudio.currentTime || 0) - targetOffsetSec) > 2.0) {
      if (obsMusicAudio.readyState >= 1) {
        try { obsMusicAudio.currentTime = targetOffsetSec; } catch (e) {}
      }
    }
  }

  // Si la canción estaba pausada (o empezando), arrancar desde volumen 0 y hacer Fade-In suave
  const startFromVol = obsMusicAudio.paused ? 0 : Math.min(obsMusicAudio.volume || 0, 0.05);
  obsMusicAudio.volume = startFromVol;

  const playPromise = obsMusicAudio.play();
  if (playPromise && typeof playPromise.then === 'function') {
    playPromise.then(() => {
      if (token !== musicTransitionToken) return;
      clearOverlayAudioUnlockPrompt();
      fadeObsMusicVolumeTo(getTargetObsMusicVolume, OBS_MUSIC_FADE_IN_MS, 'in');
    }).catch((err) => {
      console.warn('[Overlay Music] Autoplay bloqueado por el navegador hasta hacer clic en /overlay:', err.message);
      if (err && err.name === 'NotAllowedError') {
        showOverlayAudioUnlockPrompt();
      }
    });
  } else {
    fadeObsMusicVolumeTo(getTargetObsMusicVolume, OBS_MUSIC_FADE_IN_MS, 'in');
  }
}

function loadAndPlayObsMusicTrack(trackUrl, targetOffsetSec = 0, options = {}) {
  if (!obsMusicAudio || !trackUrl || isOverlayEmbeddedPreview) return;

  const currentTrackUrl = obsMusicAudio.getAttribute('data-track-url') || '';
  const isNewUrl = currentTrackUrl !== trackUrl;
  const forceCrossfade = !!options.forceCrossfade;

  // Caso 1: Se estaba haciendo fade-out de pausa en la MISMA canción y el usuario le dio Play de nuevo
  if (!isNewUrl && !forceCrossfade && (activeMusicFadeMode === 'out-pause' || activeMusicFadeMode === 'out-stop') && !obsMusicAudio.paused) {
    pendingTargetTrackUrl = trackUrl;
    const token = ++musicTransitionToken;
    obsMusicAudio.muted = isObsMusicEffectivelyMuted();
    fadeObsMusicVolumeTo(getTargetObsMusicVolume, OBS_MUSIC_FADE_IN_MS, 'in');
    return;
  }

  // Caso 2: Ya está sonando esta misma canción sin pedir reinicio (evitar cortar el fade-in en curso)
  if (!isNewUrl && !forceCrossfade && !obsMusicAudio.paused && activeMusicFadeMode !== 'out-switch') {
    if (typeof targetOffsetSec === 'number' && Math.abs((obsMusicAudio.currentTime || 0) - targetOffsetSec) > 2.5) {
      if (obsMusicAudio.readyState >= 1) {
        try { obsMusicAudio.currentTime = targetOffsetSec; } catch (e) {}
      }
    }
    if (!activeMusicFadeMode) {
      fadeObsMusicVolumeTo(getTargetObsMusicVolume, 250, 'in');
    }
    return;
  }

  pendingTargetTrackUrl = trackUrl;
  const token = ++musicTransitionToken;

  // Caso 3: Hay una canción sonando actualmente y se cambia de tema (Siguiente, Anterior o elección de otro tema)
  // Primero hacemos Fade-Out suave del tema actual y al llegar a 0 cargamos el nuevo tema con Fade-In
  const isCurrentlyAudible = !obsMusicAudio.paused && (Number(obsMusicAudio.volume) || 0) > 0.015;
  if (isCurrentlyAudible && (isNewUrl || forceCrossfade)) {
    fadeObsMusicVolumeTo(0, OBS_MUSIC_SWITCH_FADE_OUT_MS, 'out-switch', () => {
      if (token !== musicTransitionToken) return;
      try { obsMusicAudio.pause(); } catch (e) {}
      startObsTrackWithFadeIn(trackUrl, targetOffsetSec, token);
    });
    return;
  }

  // Caso 4: El reproductor estaba en pausa o detenido -> Arrancar directamente con Fade-In suave
  startObsTrackWithFadeIn(trackUrl, targetOffsetSec, token);
}

function showMusicNowPlayingHud(track, durationSec = 8) {
  if (!musicNowPlayingHud || !track) return;
  if (musicHudHideTimer) {
    clearTimeout(musicHudHideTimer);
    musicHudHideTimer = null;
  }

  const coverSrc = (track.coverUrl && String(track.coverUrl).trim()) ? track.coverUrl : DEFAULT_OBS_MUSIC_COVER;
  if (obsMusicCover) {
    obsMusicCover.src = coverSrc;
    obsMusicCover.onerror = () => {
      obsMusicCover.src = DEFAULT_OBS_MUSIC_COVER;
    };
  }
  if (obsMusicTitle) {
    obsMusicTitle.textContent = track.title || 'CANCIÓN EN VIVO';
  }
  if (obsMusicArtist) {
    obsMusicArtist.textContent = track.artist || 'Artista Desconocido';
  }

  // Reiniciar animación suavemente si ya estaba en pantalla para que se note el cambio de canción o el nuevo Play
  if (musicNowPlayingHud.classList.contains('is-visible')) {
    musicNowPlayingHud.classList.remove('is-pop-refresh');
    void musicNowPlayingHud.offsetWidth;
    musicNowPlayingHud.classList.add('is-pop-refresh');
  } else {
    musicNowPlayingHud.classList.add('is-visible');
  }

  currentObsMusicState.currentTrack = track;
  updateSceneMusicMiniHud();

  const dur = typeof durationSec === 'number' ? durationSec : 8;
  if (dur > 0) {
    musicHudHideTimer = setTimeout(() => {
      musicNowPlayingHud.classList.remove('is-visible', 'is-pop-refresh');
      updateSceneMusicMiniHud();
    }, dur * 1000);
  }
}

function hideMusicNowPlayingHud() {
  if (musicHudHideTimer) {
    clearTimeout(musicHudHideTimer);
    musicHudHideTimer = null;
  }
  if (musicNowPlayingHud) {
    musicNowPlayingHud.classList.remove('is-visible', 'is-pop-refresh');
  }
  updateSceneMusicMiniHud();
}

if (obsMusicAudio) {
  obsMusicAudio.addEventListener('ended', () => {
    if (isOverlayEmbeddedPreview) return;
    socket.emit('music-track-ended', {
      trackId: currentObsMusicState.currentTrackId
    });
  });
}

socket.on('music-now-playing-notification', (payload) => {
  if (!payload || !payload.track) return;
  if (payload.timestamp) {
    lastNotifiedPlayKeyOnObs = `${payload.track.id || ''}:${payload.timestamp}`;
  }
  const dur = typeof payload.durationSec === 'number'
    ? payload.durationSec
    : currentObsMusicState.notificationDurationSec;
  showMusicNowPlayingHud(payload.track, dur);
});

socket.on('music-hide-now-playing', () => {
  hideMusicNowPlayingHud();
});

socket.on('music-command', (cmd) => {
  if (!cmd || !obsMusicAudio) return;

  if (typeof cmd.volume === 'number') currentObsMusicState.volume = cmd.volume;
  if (typeof cmd.isMuted === 'boolean') currentObsMusicState.isMuted = cmd.isMuted;
  applyObsMusicVolume();

  if (cmd.action === 'play' && cmd.track && cmd.track.url) {
    currentObsMusicState.isPlaying = true;
    currentObsMusicState.currentTrackId = cmd.track.id || null;
    currentObsMusicState.currentTrack = cmd.track;

    const triggerKey = `${cmd.track.id || cmd.track.url}:${cmd.playTriggeredAt || cmd.startedAt || ''}`;

    // Mostrar notificación visual siempre (tanto en OBS como en el mini-monitor del panel)
    if (cmd.showNotification !== false) {
      const playKey = `${cmd.track.id || ''}:${cmd.playTriggeredAt || ''}`;
      if (!cmd.playTriggeredAt || lastNotifiedPlayKeyOnObs !== playKey) {
        lastNotifiedPlayKeyOnObs = playKey;
        const dur = typeof cmd.notificationDurationSec === 'number'
          ? cmd.notificationDurationSec
          : currentObsMusicState.notificationDurationSec;
        showMusicNowPlayingHud(cmd.track, dur);
      }
    }
    updateSceneMusicMiniHud();

    // Si es el iframe de vista previa (?preview=1) dentro del Panel de Host, NUNCA reproducir sonido para evitar eco
    if (isOverlayEmbeddedPreview) {
      obsMusicAudio.muted = true;
      obsMusicAudio.volume = 0;
      if (!obsMusicAudio.paused) {
        try { obsMusicAudio.pause(); } catch (e) {}
      }
      return;
    }

    // Evitar doble disparo si state-update ya inició este mismo trigger hace 1ms
    if (cmd.playTriggeredAt && lastExecutedPlayTriggerKey === triggerKey) {
      return;
    }
    if (cmd.playTriggeredAt) {
      lastExecutedPlayTriggerKey = triggerKey;
    }

    loadAndPlayObsMusicTrack(
      cmd.track.url,
      typeof cmd.offsetSec === 'number' ? cmd.offsetSec : 0,
      { forceCrossfade: !!cmd.forceRestart }
    );
  } else if (cmd.action === 'pause') {
    currentObsMusicState.isPlaying = false;
    lastExecutedPlayTriggerKey = '';
    fadeOutAndPauseObsMusic(cmd.offsetSec);
    updateSceneMusicMiniHud();
  } else if (cmd.action === 'stop') {
    currentObsMusicState.isPlaying = false;
    lastExecutedPlayTriggerKey = '';
    fadeOutAndStopObsMusic();
    hideMusicNowPlayingHud();
    updateSceneMusicMiniHud();
  } else if (cmd.action === 'seek' && typeof cmd.offsetSec === 'number') {
    if (!isOverlayEmbeddedPreview && obsMusicAudio.readyState >= 1) {
      try { obsMusicAudio.currentTime = cmd.offsetSec; } catch (e) {}
    }
  } else if (cmd.action === 'volume') {
    applyObsMusicVolume();
  }
});

function updateOverlayMusicFromState(music) {
  if (!music) return;
  currentObsMusicState = {
    ...currentObsMusicState,
    ...music
  };
  applyObsMusicVolume();

  const track = music.currentTrack;
  if (music.notificationVisible === false) {
    hideMusicNowPlayingHud();
  } else if (music.notificationVisible === true && track && musicNowPlayingHud && !musicNowPlayingHud.classList.contains('is-visible')) {
    let remSec = typeof music.notificationDurationSec === 'number' ? music.notificationDurationSec : 8;
    if (remSec > 0 && typeof music.notificationExpiresAt === 'number') {
      remSec = Math.max(1, Math.ceil((music.notificationExpiresAt - Date.now()) / 1000));
    }
    showMusicNowPlayingHud(track, remSec);
  }
  updateSceneMusicMiniHud();

  if (!obsMusicAudio || !track || !track.url) {
    if (!music.isPlaying && obsMusicAudio && !obsMusicAudio.paused) {
      fadeOutAndPauseObsMusic();
    }
    return;
  }

  if (music.isPlaying) {
    const playKey = `${track.id || ''}:${music.lastPlayTriggeredAt || music.startedAt || ''}`;
    if (music.showNotificationOnChange !== false && lastNotifiedPlayKeyOnObs !== playKey) {
      lastNotifiedPlayKeyOnObs = playKey;
      showMusicNowPlayingHud(track, music.notificationDurationSec);
    }

    // Si es el iframe de vista previa (?preview=1) incrustado en el Panel de Host, NUNCA reproducir audio
    if (isOverlayEmbeddedPreview) {
      obsMusicAudio.muted = true;
      obsMusicAudio.volume = 0;
      if (!obsMusicAudio.paused) {
        try { obsMusicAudio.pause(); } catch (e) {}
      }
      return;
    }

    const triggerKey = `${track.id || track.url}:${music.lastPlayTriggeredAt || music.startedAt || ''}`;
    if (music.lastPlayTriggeredAt && lastExecutedPlayTriggerKey === triggerKey) {
      return;
    }

    let targetOffset = typeof music.pausedAtOffset === 'number' ? music.pausedAtOffset : 0;
    if (typeof music.startedAt === 'number' && music.startedAt > 0) {
      targetOffset = Math.max(0, (Date.now() - music.startedAt) / 1000);
    }

    const currentTrackUrl = obsMusicAudio.getAttribute('data-track-url') || '';
    const isSwitchingToThisUrl = activeMusicFadeMode === 'out-switch' && pendingTargetTrackUrl === track.url;
    const isResumingFromPauseFade = (activeMusicFadeMode === 'out-pause' || activeMusicFadeMode === 'out-stop');

    if (!isSwitchingToThisUrl && (currentTrackUrl !== track.url || obsMusicAudio.paused || isResumingFromPauseFade)) {
      if (music.lastPlayTriggeredAt) {
        lastExecutedPlayTriggerKey = triggerKey;
      }
      loadAndPlayObsMusicTrack(track.url, targetOffset, {
        forceCrossfade: currentTrackUrl !== '' && currentTrackUrl !== track.url
      });
    }
  } else {
    lastExecutedPlayTriggerKey = '';
    if (!obsMusicAudio.paused) {
      fadeOutAndPauseObsMusic(music.pausedAtOffset);
    }
  }
}

socket.on('master-mute-changed', () => {
  setTimeout(applyObsMusicVolume, 20);
});

// ============================================================
// ESPECTRO MUSICAL EN TIEMPO REAL BAJO EL HUD SUPERIOR (BAJOS • MEDIOS • AGUDOS)
// Picos pronunciados y respuesta ultra-rápida (bajan y suben con agilidad)
// ============================================================
const HUD_SPECTRUM_BAR_COUNT = 54; // 18 Bajos (Izq) + 18 Medios (Centro) + 18 Agudos (Der)
const hudSpectrumBarEls = [];
const sceneSpectrumBarEls = [];
const sceneSpectrumBarsContainer = document.getElementById('scene-spectrum-bars');
const hudSpectrumBarValues = new Float32Array(HUD_SPECTRUM_BAR_COUNT);
const sceneSpectrumBarValues = new Float32Array(HUD_SPECTRUM_BAR_COUNT);
const hudSpectrumSlowEnv = new Float32Array(HUD_SPECTRUM_BAR_COUNT);
const hudSpectrumContour = new Float32Array(HUD_SPECTRUM_BAR_COUNT);

let obsSpectrumAudioCtx = null;
let obsSpectrumAnalyser = null;
let obsSpectrumDataArray = null;
let isObsAudioConnectedToSpectrum = false;

function initHudSpectrumDomBars() {
  if (hudSpectrumBarsContainer) {
    hudSpectrumBarsContainer.innerHTML = '';
    hudSpectrumBarEls.length = 0;
  }
  if (sceneSpectrumBarsContainer) {
    sceneSpectrumBarsContainer.innerHTML = '';
    sceneSpectrumBarEls.length = 0;
  }

  for (let i = 0; i < HUD_SPECTRUM_BAR_COUNT; i++) {
    let bandClass = 'band-mid';
    if (i < 18) {
      bandClass = 'band-bass';
    } else if (i >= 36) {
      bandClass = 'band-treble';
    }

    if (hudSpectrumBarsContainer) {
      const bar = document.createElement('span');
      bar.className = `hud-spec-bar ${bandClass}`;
      hudSpectrumBarsContainer.appendChild(bar);
      hudSpectrumBarEls.push(bar);
    }

    if (sceneSpectrumBarsContainer) {
      const sceneBar = document.createElement('span');
      sceneBar.className = `hud-spec-bar ${bandClass}`;
      sceneSpectrumBarsContainer.appendChild(sceneBar);
      sceneSpectrumBarEls.push(sceneBar);
    }

    hudSpectrumBarValues[i] = 0.06;
    sceneSpectrumBarValues[i] = 0.14;
    hudSpectrumSlowEnv[i] = 0.15;
    // Perfil de silueta con picos y valles naturales para que las barras vecinas nunca se vean planas
    const notch = 0.72 + 0.36 * Math.abs(Math.sin(i * 1.37)) + 0.18 * Math.cos(i * 2.71);
    hudSpectrumContour[i] = notch;
  }
}

function ensureObsMusicSpectrumAnalyser() {
  if (isOverlayEmbeddedPreview || !obsMusicAudio) return;
  if (isObsAudioConnectedToSpectrum) {
    if (obsSpectrumAudioCtx && obsSpectrumAudioCtx.state === 'suspended') {
      obsSpectrumAudioCtx.resume().catch(() => {});
    }
    return;
  }

  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    obsSpectrumAudioCtx = new AudioCtx();
    obsSpectrumAnalyser = obsSpectrumAudioCtx.createAnalyser();
    obsSpectrumAnalyser.fftSize = 1024; // 512 bins de alta resolución para separar cada barra
    obsSpectrumAnalyser.minDecibels = -80;
    obsSpectrumAnalyser.maxDecibels = -22;
    obsSpectrumAnalyser.smoothingTimeConstant = 0.30; // Muy bajo para que suban y bajen súper rápido
    obsSpectrumDataArray = new Uint8Array(obsSpectrumAnalyser.frequencyBinCount);

    const sourceNode = obsSpectrumAudioCtx.createMediaElementSource(obsMusicAudio);
    sourceNode.connect(obsSpectrumAnalyser);
    obsSpectrumAnalyser.connect(obsSpectrumAudioCtx.destination);
    isObsAudioConnectedToSpectrum = true;

    if (obsSpectrumAudioCtx.state === 'suspended') {
      obsSpectrumAudioCtx.resume().catch(() => {});
    }
  } catch (err) {
    console.warn('[Overlay Spectrum] No se pudo inicializar AnalyserNode:', err.message);
  }
}

if (obsMusicAudio && !isOverlayEmbeddedPreview) {
  obsMusicAudio.addEventListener('play', () => {
    ensureObsMusicSpectrumAnalyser();
  });
}

['click', 'pointerdown', 'keydown', 'touchstart'].forEach((evtName) => {
  window.addEventListener(evtName, () => {
    if (obsSpectrumAudioCtx && obsSpectrumAudioCtx.state === 'suspended') {
      obsSpectrumAudioCtx.resume().catch(() => {});
    }
  }, { passive: true });
});

function samplePeakFrequencyBand(dataArr, startBin, endBin, gain = 1.0) {
  if (!dataArr || dataArr.length === 0) return 0;
  const s = Math.max(1, Math.min(dataArr.length - 1, Math.floor(startBin)));
  const e = Math.max(s, Math.min(dataArr.length - 1, Math.ceil(endBin)));
  let peak = 0;
  for (let b = s; b <= e; b++) {
    if (dataArr[b] > peak) peak = dataArr[b];
  }
  return Math.min(1, (peak / 255) * gain);
}

function shapeDynamicPeakLevel(barIdx, rawVal, gateFloor, exponent, transientMul) {
  // Actualizar envolvente lenta para detectar golpes/transientes (picos repentinos)
  const prevEnv = hudSpectrumSlowEnv[barIdx];
  hudSpectrumSlowEnv[barIdx] = prevEnv + (rawVal - prevEnv) * 0.11;

  // Diferencia entre el golpe instantáneo y el promedio reciente = pico explosivo
  const transientFlux = Math.max(0, rawVal - hudSpectrumSlowEnv[barIdx]) * transientMul;

  // Puerta de ruido para dejar los valles bien cortos arriba y expandir los picos hacia abajo
  const gated = Math.max(0, (rawVal - gateFloor) / (1 - gateFloor));
  const curved = Math.pow(gated, exponent);

  // Combinar la curva exponencial + golpe transiente + silueta de picos/valles por barra
  const combined = (curved * 0.78 + transientFlux) * hudSpectrumContour[barIdx];
  return Math.max(0.06, Math.min(1.0, 0.06 + combined * 0.94));
}

function computeIdleSampleLoopLevel(i, t) {
  // Loop de muestra continuo y elegante para las pantallas de carga cuando no hay música sonando
  if (i < 18) {
    const bassWave = Math.pow(Math.max(0, Math.sin(t * 4.4 - i * 0.36) * 0.65 + Math.cos(t * 2.3 + i * 0.22) * 0.35), 2.1);
    return 0.08 + Math.min(0.84, bassWave * 0.85 * hudSpectrumContour[i]);
  }
  if (i < 36) {
    const midWave = Math.pow(Math.abs(Math.sin(t * 5.6 + i * 0.45) * Math.cos(t * 3.1 - i * 0.28)), 1.9);
    return 0.08 + Math.min(0.86, midWave * 0.88 * hudSpectrumContour[i]);
  }
  const trebleWave = Math.pow(Math.abs(Math.sin(t * 7.2 + i * 0.62) * Math.sin(t * 3.9 - i * 0.34)), 2.0);
  return 0.08 + Math.min(0.80, trebleWave * 0.82 * hudSpectrumContour[i]);
}

function renderHudSpectrumFrame(nowMs) {
  requestAnimationFrame(renderHudSpectrumFrame);

  if (hudSpectrumBarEls.length === 0 && sceneSpectrumBarEls.length === 0) return;

  const isMusicActive = !!(
    currentObsMusicState &&
    currentObsMusicState.isPlaying &&
    !isObsMusicEffectivelyMuted() &&
    (isOverlayEmbeddedPreview || (obsMusicAudio && !obsMusicAudio.paused))
  );

  if (hudBottomSpectrum) {
    hudBottomSpectrum.classList.toggle('is-playing', isMusicActive && isTopHudSpectrumEnabled);
  }

  let hasLiveFftSignal = false;
  if (isMusicActive && obsSpectrumAnalyser && obsSpectrumDataArray && obsSpectrumAudioCtx && obsSpectrumAudioCtx.state === 'running') {
    obsSpectrumAnalyser.getByteFrequencyData(obsSpectrumDataArray);
    for (let k = 1; k < 120; k++) {
      if (obsSpectrumDataArray[k] > 5) {
        hasLiveFftSignal = true;
        break;
      }
    }
  }

  const t = (nowMs || performance.now()) * 0.001;

  for (let i = 0; i < HUD_SPECTRUM_BAR_COUNT; i++) {
    let targetLevel = 0.06;

    if (isMusicActive) {
      if (hasLiveFftSignal) {
        // Mapeo real de alta resolución (512 bins) con detector de picos y transientes:
        // 0..17  -> BAJOS  (Sub-grave, bombo y bajo: bins 1 a 19, ~20 Hz - 400 Hz)
        // 18..35 -> MEDIOS (Voces, guitarras, sintes: bins 20 a 135, ~400 Hz - 3.0 kHz)
        // 36..53 -> AGUDOS (Hi-hats, platillos, brillo: bins 136 a 380, ~3.0 kHz - 15 kHz)
        if (i < 18) {
          const binPos = 1 + i;
          const raw = samplePeakFrequencyBand(obsSpectrumDataArray, binPos, binPos + 1, 1.08);
          targetLevel = shapeDynamicPeakLevel(i, raw, 0.24, 2.35, 2.3);
        } else if (i < 36) {
          const norm = (i - 18) / 17;
          const binPos = 20 + Math.pow(norm, 1.35) * 112;
          const raw = samplePeakFrequencyBand(obsSpectrumDataArray, binPos, binPos + 3, 1.32);
          targetLevel = shapeDynamicPeakLevel(i, raw, 0.20, 2.15, 2.5);
        } else {
          const norm = (i - 36) / 17;
          const binPos = 136 + Math.pow(norm, 1.4) * 240;
          const raw = samplePeakFrequencyBand(obsSpectrumDataArray, binPos, binPos + 6, 1.65);
          targetLevel = shapeDynamicPeakLevel(i, raw, 0.16, 1.95, 2.6);
        }
      } else {
        // Simulación de alta velocidad con picos marcados para el mini-monitor (?preview=1)
        if (i < 18) {
          const kick = Math.pow(Math.max(0, Math.sin(t * 13.5 - i * 0.42) * Math.cos(t * 6.8 + i * 0.3)), 2.6);
          targetLevel = 0.06 + Math.min(0.94, kick * 1.15 * hudSpectrumContour[i]);
        } else if (i < 36) {
          const vocalPeak = Math.pow(Math.abs(Math.sin(t * 18.0 + i * 0.75) * Math.cos(t * 9.2 - i * 0.45)), 2.4);
          targetLevel = 0.06 + Math.min(0.94, vocalPeak * 1.1 * hudSpectrumContour[i]);
        } else {
          const hatPeak = Math.pow(Math.abs(Math.sin(t * 26.0 + i * 1.1) * Math.sin(t * 14.5 - i * 0.65)), 2.5);
          targetLevel = 0.06 + Math.min(0.92, hatPeak * 1.05 * hudSpectrumContour[i]);
        }
      }
    }

    // 1. Actualizar barras del HUD Superior (si está activado)
    if (isTopHudSpectrumEnabled && hudSpectrumBarEls[i]) {
      const currentVal = hudSpectrumBarValues[i];
      const speed = targetLevel > currentVal ? 0.82 : 0.48;
      const nextVal = currentVal + (targetLevel - currentVal) * speed;
      hudSpectrumBarValues[i] = nextVal;

      const el = hudSpectrumBarEls[i];
      el.style.transform = `scaleY(${nextVal.toFixed(3)})`;
      el.style.opacity = (0.38 + Math.min(0.62, nextVal * 0.85)).toFixed(2);
    }

    // 2. Actualizar barras en las Pantallas de Carga (#scene-visualizer):
    //    - Si hay música reproduciéndose, usa exactamente el mismo espectro real (targetLevel) con ataque/subida rápida
    //    - Si NO se está reproduciendo nada, ejecuta el loop de muestra continuo
    if (sceneSpectrumBarEls[i]) {
      const sceneTarget = isMusicActive ? targetLevel : computeIdleSampleLoopLevel(i, t);
      const currSceneVal = sceneSpectrumBarValues[i];
      const sceneSpeed = isMusicActive
        ? (sceneTarget > currSceneVal ? 0.82 : 0.48)
        : (sceneTarget > currSceneVal ? 0.35 : 0.25);
      const nextSceneVal = currSceneVal + (sceneTarget - currSceneVal) * sceneSpeed;
      sceneSpectrumBarValues[i] = nextSceneVal;

      const sceneElBar = sceneSpectrumBarEls[i];
      sceneElBar.style.transform = `scaleY(${nextSceneVal.toFixed(3)})`;
      sceneElBar.style.opacity = (0.45 + Math.min(0.55, nextSceneVal * 0.85)).toFixed(2);
    }
  }
}

initHudSpectrumDomBars();
requestAnimationFrame(renderHudSpectrumFrame);

// ============================================================
// HUD EN VIVO: LA VELADA DEL CAOS (1V1 CRONÓMETRO, MARCADOR Y RULETA)
// ============================================================
(function initVeladaCombatHud() {
  const hud = document.getElementById('velada-combat-hud');
  if (!hud) return;

  const redScoreEl = document.getElementById('velada-obs-red-score');
  const blueScoreEl = document.getElementById('velada-obs-blue-score');
  const redNameEl = document.getElementById('velada-obs-red-name');
  const blueNameEl = document.getElementById('velada-obs-blue-name');
  const roundPillEl = document.getElementById('velada-obs-round-pill');
  const timerEl = document.getElementById('velada-obs-timer');
  const progressEl = document.getElementById('velada-obs-progress');
  const bannerEl = document.getElementById('velada-obs-banner');
  const bannerTitleEl = document.getElementById('velada-obs-banner-title');
  const bannerDescEl = document.getElementById('velada-obs-banner-desc');
  const rouletteWrap = document.getElementById('velada-obs-roulette');
  const wheelCanvas = document.getElementById('velada-wheel-canvas');
  const wheelCtx = wheelCanvas ? wheelCanvas.getContext('2d') : null;
  const ruleCard = document.getElementById('velada-obs-rule-card');
  const ruleCountdownEl = document.getElementById('velada-obs-rule-countdown');
  const ruleIconEl = document.getElementById('velada-obs-rule-icon');
  const ruleNameEl = document.getElementById('velada-obs-rule-name');
  const ruleDescEl = document.getElementById('velada-obs-rule-desc');
  const ruleNoteEl = document.getElementById('velada-obs-rule-note');
  const winnerModal = document.getElementById('velada-obs-winner-modal');
  const winnerBox = document.getElementById('velada-obs-winner-box');
  const winnerNameEl = document.getElementById('velada-obs-winner-name');
  const winnerMethodEl = document.getElementById('velada-obs-winner-method');
  const winRedNameEl = document.getElementById('velada-obs-win-red-name');
  const winBlueNameEl = document.getElementById('velada-obs-win-blue-name');
  const winRedPtsEl = document.getElementById('velada-obs-win-red-pts');
  const winBluePtsEl = document.getElementById('velada-obs-win-blue-pts');

  const bellSfx = new Audio('/assets/sfx/campana.mp3');
  const tablillasSfx = new Audio('/assets/sfx/tablillas.mp3');

  let veladaRules = [
    { id: 'el_manco', name: 'El Manco', color: '#ef4444', icon: '🥊' },
    { id: 'solo_jab', name: 'Solo Jab', color: '#00ff66', icon: '⚡' },
    { id: 'cuerpo_a_cuerpo', name: 'Cuerpo a Cuerpo', color: '#f59e0b', icon: '🛡️' },
    { id: 'pies_cemento', name: 'Pies de Cemento', color: '#38bdf8', icon: '🧱' }
  ];

  let wheelAngle = 0;
  let wheelSpinning = false;
  let wheelHideTimer = null;
  let ruleCompactTimer = null;
  let bannerTimer = null;
  let lastShownRuleId = null;
  let confettiAnimId = null;
  let isHudCurrentlyVisible = false;

  function fmtTime(sec) {
    const s = Math.max(0, Number(sec) || 0);
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  function isVeladaAudioBlocked() {
    if (typeof isOverlayAudioMutedOrPreview === 'function' && isOverlayAudioMutedOrPreview()) return true;
    if (typeof isOverlayEmbeddedPreview !== 'undefined' && isOverlayEmbeddedPreview) return true;
    if (typeof isMasterMuted !== 'undefined' && isMasterMuted) return true;
    if (new URLSearchParams(window.location.search).get('preview') === '1') return true;
    try { if (window.self !== window.top) return true; } catch (e) { return true; }
    return false;
  }

  function playVeladaBeep(freqStart, freqEnd, dur, vol = 0.16) {
    if (isVeladaAudioBlocked()) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freqStart, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(freqEnd, ctx.currentTime + dur);
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur + 0.02);
      setTimeout(() => { try { ctx.close(); } catch (e) {} }, (dur + 0.15) * 1000);
    } catch (e) {}
  }

  function playVeladaSound(type) {
    if (!isHudCurrentlyVisible) return;
    if (isVeladaAudioBlocked()) return;
    try {
      if (type === 'bell') {
        const a = bellSfx.cloneNode(); a.volume = 0.9; a.play().catch(() => {});
      } else if (type === 'triple_bell') {
        [0, 450, 900].forEach(d => setTimeout(() => {
          const a = bellSfx.cloneNode(); a.volume = 0.9; a.play().catch(() => {});
        }, d));
      } else if (type === 'tablillas') {
        const a = tablillasSfx.cloneNode(); a.volume = 0.95; a.play().catch(() => {});
      } else if (type === 'tick') {
        playVeladaBeep(950, 320, 0.035, 0.12);
      } else if (type === 'point') {
        playVeladaBeep(480, 920, 0.08, 0.14);
      } else if (type === 'rule_selected') {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
          setTimeout(() => playVeladaBeep(f, f * 1.02, 0.25, 0.14), idx * 65);
        });
      } else if (type === 'victory') {
        const fanfare = new Audio('/assets/sfx/winner-fanfare.mp3');
        fanfare.volume = 0.85;
        fanfare.play().catch(() => {});
      }
    } catch (e) {}
  }

  function drawVeladaWheel(angle) {
    if (!wheelCtx || !wheelCanvas || !veladaRules.length) return;
    const n = veladaRules.length;
    const slice = (2 * Math.PI) / n;
    const cx = wheelCanvas.width / 2;
    const cy = wheelCanvas.height / 2;
    const r = cx - 10;

    wheelCtx.clearRect(0, 0, wheelCanvas.width, wheelCanvas.height);

    for (let i = 0; i < n; i++) {
      const a0 = angle + i * slice;
      const a1 = a0 + slice;
      const rule = veladaRules[i];

      wheelCtx.beginPath();
      wheelCtx.moveTo(cx, cy);
      wheelCtx.arc(cx, cy, r, a0, a1);
      wheelCtx.closePath();
      wheelCtx.fillStyle = rule.color || '#00ff66';
      wheelCtx.fill();

      wheelCtx.lineWidth = 4;
      wheelCtx.strokeStyle = '#060b0f';
      wheelCtx.stroke();

      wheelCtx.save();
      wheelCtx.translate(cx, cy);
      wheelCtx.rotate(a0 + slice / 2);
      wheelCtx.textAlign = 'right';
      wheelCtx.fillStyle = '#ffffff';
      wheelCtx.font = 'bold 24px "Chakra Petch", sans-serif';
      wheelCtx.shadowColor = 'rgba(0,0,0,0.9)';
      wheelCtx.shadowBlur = 8;
      wheelCtx.fillText(`${rule.icon || '🥊'} ${rule.name}`, r - 18, 8);
      wheelCtx.restore();
    }

    wheelCtx.beginPath();
    wheelCtx.arc(cx, cy, r, 0, 2 * Math.PI);
    wheelCtx.lineWidth = 8;
    wheelCtx.strokeStyle = '#00ff66';
    wheelCtx.stroke();
  }

  drawVeladaWheel(0);

  function animateVeladaSpin(targetRule, duration = 2200) {
    if (!isHudCurrentlyVisible || !targetRule) return;
    wheelSpinning = true;
    if (wheelHideTimer) clearTimeout(wheelHideTimer);
    if (rouletteWrap) rouletteWrap.classList.add('is-visible');
    if (ruleCard) ruleCard.classList.remove('is-visible', 'compact-mode');

    const n = veladaRules.length || 4;
    const slice = (2 * Math.PI) / n;
    const idx = Math.max(0, veladaRules.findIndex(r => r.id === targetRule.id));
    const pointerAngle = (3 * Math.PI) / 2;
    const targetMid = idx * slice + slice / 2;
    const extraSpins = 6 * 2 * Math.PI;
    const normCurr = wheelAngle % (2 * Math.PI);
    let finalAngle = pointerAngle - targetMid;
    while (finalAngle < normCurr + extraSpins) finalAngle += 2 * Math.PI;

    const startA = wheelAngle;
    const deltaA = finalAngle - startA;
    const t0 = performance.now();
    let lastTick = startA;

    function frame(now) {
      const p = Math.min((now - t0) / duration, 1);
      const ease = 1 - Math.pow(1 - p, 3.2);
      wheelAngle = startA + deltaA * ease;
      if (Math.abs(wheelAngle - lastTick) >= slice * 0.65) {
        playVeladaSound('tick');
        lastTick = wheelAngle;
      }
      drawVeladaWheel(wheelAngle);
      if (p < 1) {
        requestAnimationFrame(frame);
      } else {
        wheelAngle = finalAngle;
        drawVeladaWheel(wheelAngle);
        wheelSpinning = false;
        wheelHideTimer = setTimeout(() => {
          if (rouletteWrap) rouletteWrap.classList.remove('is-visible');
        }, 1200);
      }
    }
    requestAnimationFrame(frame);
  }

  function startVeladaConfetti() {
    const c = document.getElementById('velada-confetti-canvas');
    if (!c) return;
    const ctx = c.getContext('2d');
    c.width = window.innerWidth;
    c.height = window.innerHeight;
    const colors = ['#00ff66', '#ef4444', '#38bdf8', '#f59e0b', '#ffffff'];
    const parts = Array.from({ length: 140 }, () => ({
      x: Math.random() * c.width,
      y: Math.random() * c.height - c.height,
      s: Math.random() * 8 + 5,
      c: colors[Math.floor(Math.random() * colors.length)],
      vy: Math.random() * 4 + 2,
      vx: (Math.random() - 0.5) * 3,
      r: Math.random() * 360,
      vr: (Math.random() - 0.5) * 8
    }));
    if (confettiAnimId) cancelAnimationFrame(confettiAnimId);
    (function loop() {
      ctx.clearRect(0, 0, c.width, c.height);
      parts.forEach(p => {
        p.y += p.vy; p.x += p.vx; p.r += p.vr;
        if (p.y > c.height) { p.y = -20; p.x = Math.random() * c.width; }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.r * Math.PI / 180);
        ctx.fillStyle = p.c;
        ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.6);
        ctx.restore();
      });
      confettiAnimId = requestAnimationFrame(loop);
    })();
  }

  function stopVeladaConfetti() {
    if (confettiAnimId) { cancelAnimationFrame(confettiAnimId); confettiAnimId = null; }
  }

  function renderVeladaOverlay(st) {
    if (!st) return;
    if (Array.isArray(st.rules) && st.rules.length > 0) {
      veladaRules = st.rules;
      if (!wheelSpinning) drawVeladaWheel(wheelAngle);
    }

    const active = Boolean(st.isOverlayActive);
    isHudCurrentlyVisible = active;
    hud.classList.toggle('is-active', active);
    document.body.classList.toggle('velada-combat-active', active);
    if (!active) {
      stopVeladaConfetti();
      return;
    }

    if (redNameEl) redNameEl.textContent = st.redFighter || 'Esquina Roja';
    if (blueNameEl) blueNameEl.textContent = st.blueFighter || 'Esquina Azul';
    if (redScoreEl) redScoreEl.textContent = st.scores ? st.scores.red : 0;
    if (blueScoreEl) blueScoreEl.textContent = st.scores ? st.scores.blue : 0;

    if (roundPillEl) roundPillEl.className = 'velada-round-pill';
    if (timerEl) timerEl.classList.remove('urgent');

    if (st.phase === 'fighting' || st.phase === 'paused') {
      if (roundPillEl) roundPillEl.textContent = `ROUND ${st.currentRound} / ${st.maxRounds}${st.phase === 'paused' ? ' • PAUSA' : ''}`;
      if (timerEl) {
        timerEl.textContent = fmtTime(st.roundTimeLeft);
        if (st.roundTimeLeft <= 10 && st.roundTimeLeft > 0) timerEl.classList.add('urgent');
      }
      if (progressEl) progressEl.style.width = `${(st.roundTimeLeft / (st.roundDuration || 90)) * 100}%`;
    } else if (st.phase === 'rest') {
      if (roundPillEl) { roundPillEl.classList.add('rest-mode'); roundPillEl.textContent = st.restTimeLeft <= 10 ? '¡SEGUNDOS AFUERA!' : `DESCANSO • R${st.currentRound}`; }
      if (timerEl) { timerEl.textContent = fmtTime(st.restTimeLeft); if (st.restTimeLeft <= 10) timerEl.classList.add('urgent'); }
      if (progressEl) progressEl.style.width = `${(st.restTimeLeft / (st.restDuration || 60)) * 100}%`;
    } else if (st.phase === 'protection') {
      if (roundPillEl) { roundPillEl.classList.add('protection-mode'); roundPillEl.textContent = 'CUENTA DE PROTECCIÓN (8s)'; }
      if (timerEl) { timerEl.textContent = `00:0${st.protectionCount}`; timerEl.classList.add('urgent'); }
      if (progressEl) progressEl.style.width = `${(st.protectionCount / 8) * 100}%`;
    } else if (st.phase === 'recovery') {
      if (roundPillEl) { roundPillEl.classList.add('rest-mode'); roundPillEl.textContent = 'RECUPERACIÓN (1 MIN)'; }
      if (timerEl) timerEl.textContent = fmtTime(st.recoveryTimeLeft);
      if (progressEl) progressEl.style.width = `${(st.recoveryTimeLeft / 60) * 100}%`;
    } else if (st.phase === 'finished') {
      if (roundPillEl) roundPillEl.textContent = 'COMBATE FINALIZADO';
      if (timerEl) timerEl.textContent = '00:00';
      if (progressEl) progressEl.style.width = '0%';
    } else {
      if (roundPillEl) roundPillEl.textContent = 'LISTOS • ROUND 1 / 3';
      if (timerEl) timerEl.textContent = '01:30';
      if (progressEl) progressEl.style.width = '100%';
    }

    // Desafío activo de la ruleta (solo en la tarjeta inferior derecha, sin agrandar la barra superior)
    const hasRule = st.currentRule && (st.phase === 'fighting' || st.phase === 'paused') && !wheelSpinning;
    if (hasRule) {
      if (ruleIconEl) ruleIconEl.textContent = st.currentRule.icon || '🥊';
      if (ruleNameEl) ruleNameEl.textContent = st.currentRule.name;
      if (ruleDescEl) ruleDescEl.textContent = st.currentRule.description;
      if (ruleNoteEl) ruleNoteEl.textContent = st.currentRule.scoringNote || '1 pt por golpe válido (0 pts si incumple)';
      if (ruleCountdownEl) ruleCountdownEl.textContent = `⏳ ${st.rouletteTimeLeft}s`;

      if (ruleCard) {
        const ruleChanged = lastShownRuleId !== st.currentRule.id;
        if (ruleChanged) {
          lastShownRuleId = st.currentRule.id;
          ruleCard.classList.remove('compact-mode');
          ruleCard.classList.add('is-visible');
          if (ruleCompactTimer) clearTimeout(ruleCompactTimer);
          ruleCompactTimer = setTimeout(() => {
            if (ruleCard.classList.contains('is-visible')) ruleCard.classList.add('compact-mode');
          }, 7000);
        } else if (!ruleCard.classList.contains('is-visible')) {
          ruleCard.classList.add('is-visible');
        }
      }
    } else {
      lastShownRuleId = null;
      if (ruleCard) ruleCard.classList.remove('is-visible', 'compact-mode');
    }

    // Modal ganador
    if (st.winnerDeclaration && winnerModal) {
      const w = st.winnerDeclaration;
      if (winnerNameEl) winnerNameEl.textContent = w.winnerName;
      if (winnerMethodEl) winnerMethodEl.textContent = w.method;
      if (winRedNameEl) winRedNameEl.textContent = st.redFighter || 'Rojo';
      if (winBlueNameEl) winBlueNameEl.textContent = st.blueFighter || 'Azul';
      if (winRedPtsEl) winRedPtsEl.textContent = w.redScore ?? 0;
      if (winBluePtsEl) winBluePtsEl.textContent = w.blueScore ?? 0;
      if (winnerBox) winnerBox.className = `velada-winner-box ${w.winner === 'red' ? 'red-win' : w.winner === 'blue' ? 'blue-win' : ''}`;
      if (winnerModal.classList.contains('is-hidden')) {
        winnerModal.classList.remove('is-hidden');
        startVeladaConfetti();
      }
    } else if (winnerModal) {
      winnerModal.classList.add('is-hidden');
      stopVeladaConfetti();
    }
  }

  socket.on('velada-state', renderVeladaOverlay);
  socket.on('velada-spin', (data) => {
    if (data && data.rule) animateVeladaSpin(data.rule, data.duration || 2200);
  });
  socket.on('velada-sound', playVeladaSound);
  socket.on('velada-banner', (b) => {
    if (!isHudCurrentlyVisible || !bannerEl || !b || !b.title) return;
    if (bannerTitleEl) bannerTitleEl.textContent = b.title;
    if (bannerDescEl) bannerDescEl.textContent = b.message || '';
    bannerEl.className = `velada-obs-banner ${b.type === 'warning' ? 'warning' : ''}`;
    if (bannerTimer) clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => bannerEl.classList.add('is-hidden'), 5000);
  });
})();




