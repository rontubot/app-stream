// ============================================================
// CLIENTE MÓVIL: BOTÓN DE EMERGENCIA / JUEGO ACTIVO POR EQUIPOS
// Ruta pública: /buzzer (también /jugar, /trivia, /equipos)
// ============================================================
const socket = io();

const LS_PLAYER_KEY = 'birraverde_buzzer_player_v1';

const connPill = document.getElementById('conn-pill');
const connText = document.getElementById('conn-text');
const headerMetaSub = document.getElementById('header-meta-sub');

const screenJoin = document.getElementById('screen-join');
const screenBuzzer = document.getElementById('screen-buzzer');

const inputPlayerName = document.getElementById('input-player-name');
const teamsSelectGrid = document.getElementById('teams-select-grid');
const labelChooseTeam = document.getElementById('label-choose-team');
const joinError = document.getElementById('join-error');
const btnJoinGame = document.getElementById('btn-join-game');
const hintTargetScore = document.getElementById('hint-target-score');
const hintPtsPerQ = document.getElementById('hint-pts-per-q');

const playerBar = document.getElementById('player-bar');
const myTeamAvatar = document.getElementById('my-team-avatar');
const myPlayerNameEl = document.getElementById('my-player-name');
const myTeamNameEl = document.getElementById('my-team-name');
const btnToggleSound = document.getElementById('btn-toggle-sound');
const btnChangeTeam = document.getElementById('btn-change-team');

const liveScoreboard = document.getElementById('live-scoreboard');
const mobileQCat = document.getElementById('mobile-q-cat');
const mobileQText = document.getElementById('mobile-q-text');
const mobileOptionsGrid = document.getElementById('mobile-options-grid');
const turnBanner = document.getElementById('turn-banner');
const timerDisplay = document.getElementById('timer-display');
const timerDigits = document.getElementById('timer-digits');
const timerBarFill = document.getElementById('timer-bar-fill');
const buzzerHousing = document.getElementById('buzzer-housing');
const btnEmergencyBuzzer = document.getElementById('btn-emergency-buzzer');
const buzzerEmoji = document.getElementById('buzzer-emoji');
const buzzerMainText = document.getElementById('buzzer-main-text');
const buzzerSubText = document.getElementById('buzzer-sub-text');
const liveFooterHint = document.getElementById('live-footer-hint');

let currentState = null;
let selectedTeamId = 'team-1';
let isJoined = false;
let soundEnabled = true;
let audioCtx = null;
let lastPlayedEventId = null;
let lastUrgentBeepSec = null;

function loadSavedIdentity() {
  try {
    const raw = localStorage.getItem(LS_PLAYER_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.playerId) return parsed;
    }
  } catch (e) {}
  const fresh = {
    playerId: 'plr-' + Math.random().toString(36).slice(2, 10) + '-' + Date.now().toString(36),
    name: '',
    teamId: 'team-1'
  };
  saveIdentity(fresh);
  return fresh;
}

function saveIdentity(identity) {
  try {
    localStorage.setItem(LS_PLAYER_KEY, JSON.stringify(identity));
  } catch (e) {}
}

let myIdentity = loadSavedIdentity();
if (myIdentity.name && inputPlayerName) {
  inputPlayerName.value = myIdentity.name;
}
if (myIdentity.teamId) {
  selectedTeamId = myIdentity.teamId;
}

// ============================================================
// MOTOR DE AUDIO REAL PARA TELÉFONOS (MP3 DE CONCURSO DE PREGUNTAS)
// ============================================================
const MOBILE_SFX_CONFIG = {
  buzz: { url: '/assets/sfx/buzzer-alert.mp3?v=4', volume: 0.65, maxDurationMs: 1800 },
  rebound: { url: '/assets/sfx/rebound-alert.mp3?v=4', volume: 0.58, maxDurationMs: 1800 },
  check: { url: '/assets/sfx/answer-correct.mp3?v=2', volume: 0.72, maxDurationMs: 3000 },
  fail: { url: '/assets/sfx/answer-wrong.mp3?v=2', volume: 0.68, maxDurationMs: 2400 },
  tick: { url: '/assets/sfx/countdown-tick.mp3?v=3', volume: 0.6, loop: true },
  winner: { url: '/assets/sfx/winner-fanfare.mp3?v=2', volume: 0.78, maxDurationMs: 4200 }
};

const mobileSfxInstances = {};
const mobileSfxTimers = {};
let mobileAudioUnlocked = false;
let isMobileClockTicking = false;

function initMobileSfxPool() {
  Object.entries(MOBILE_SFX_CONFIG).forEach(([key, cfg]) => {
    try {
      const a = new Audio(cfg.url);
      a.preload = 'auto';
      a.volume = cfg.volume;
      if (cfg.loop) a.loop = true;
      mobileSfxInstances[key] = a;
    } catch (e) {}
  });
}
initMobileSfxPool();

function stopMobileClockTickTock() {
  isMobileClockTicking = false;
  stopMobileSfx('tick');
}

function startMobileClockTickTock() {
  if (isMobileClockTicking || !soundEnabled) return;
  const cfg = MOBILE_SFX_CONFIG.tick;
  if (!cfg) return;
  try {
    const a = mobileSfxInstances.tick || new Audio(cfg.url);
    mobileSfxInstances.tick = a;
    a.loop = true;
    a.muted = false;
    a.volume = cfg.volume;
    a.currentTime = 0;
    const p = a.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
    isMobileClockTicking = true;
  } catch (e) {}
}

function unlockAudio() {
  if (mobileAudioUnlocked) return;
  mobileAudioUnlocked = true;
  // Desbloquear reproducción en iOS Safari / Android Chrome tras el primer toque del usuario
  Object.entries(mobileSfxInstances).forEach(([key, audio]) => {
    try {
      const prevVol = audio.volume;
      audio.muted = true;
      const p = audio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          audio.pause();
          audio.currentTime = 0;
          audio.muted = false;
          audio.volume = prevVol;
        }).catch(() => {
          audio.muted = false;
          audio.volume = prevVol;
        });
      } else {
        audio.pause();
        audio.currentTime = 0;
        audio.muted = false;
        audio.volume = prevVol;
      }
    } catch (e) {}
  });
}

function stopMobileSfx(key) {
  if (mobileSfxTimers[key]) {
    clearTimeout(mobileSfxTimers[key]);
    mobileSfxTimers[key] = null;
  }
  const a = mobileSfxInstances[key];
  if (a) {
    try {
      a.pause();
      a.currentTime = 0;
    } catch (e) {}
  }
}

function playMobileRealSfx(key) {
  if (!soundEnabled) return;
  const cfg = MOBILE_SFX_CONFIG[key];
  if (!cfg) return;

  if (key === 'check' || key === 'fail' || key === 'winner' || key === 'rebound' || key === 'buzz') {
    stopMobileClockTickTock();
    if (key !== 'buzz') stopMobileSfx('buzz');
  }
  stopMobileSfx(key);

  try {
    const audio = mobileSfxInstances[key] || new Audio(cfg.url);
    mobileSfxInstances[key] = audio;
    audio.muted = false;
    audio.volume = cfg.volume;
    audio.currentTime = 0;
    const p = audio.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {});
    }

    if (cfg.maxDurationMs && cfg.maxDurationMs > 0) {
      const fadeStart = Math.max(80, cfg.maxDurationMs - 160);
      mobileSfxTimers[key] = setTimeout(() => {
        const startVol = audio.volume;
        let step = 0;
        const steps = 5;
        const fadeInt = setInterval(() => {
          step++;
          if (step >= steps) {
            clearInterval(fadeInt);
            stopMobileSfx(key);
            audio.volume = cfg.volume;
          } else {
            audio.volume = Math.max(0, startVol * (1 - step / steps));
          }
        }, 30);
      }, fadeStart);
    }
  } catch (e) {}
}

function playEmergencyAlarmSound() {
  playMobileRealSfx('buzz');
}

function playReboundSound() {
  playMobileRealSfx('rebound');
}

function playCheckSound() {
  playMobileRealSfx('check');
}

function playFailSound() {
  playMobileRealSfx('fail');
}

function playWinnerSound() {
  playMobileRealSfx('winner');
}

function playBeep() {
  playMobileRealSfx('tick');
}

function vibratePhone(pattern) {
  try {
    if (navigator.vibrate) navigator.vibrate(pattern);
  } catch (e) {}
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showJoinError(msg) {
  if (!joinError) return;
  if (!msg) {
    joinError.classList.remove('visible');
    joinError.textContent = '';
    return;
  }
  joinError.textContent = msg;
  joinError.classList.add('visible');
}

function showScreen(mode) {
  if (mode === 'buzzer') {
    screenJoin.classList.remove('active');
    screenBuzzer.classList.add('active');
  } else {
    document.body.classList.remove('is-answering-mode');
    screenBuzzer.classList.remove('active');
    screenJoin.classList.add('active');
  }
}

function getActiveTeams(qg) {
  if (!qg || !Array.isArray(qg.teams)) return [];
  const count = Math.max(2, Math.min(4, qg.teamCount || 2));
  return qg.teams.slice(0, count);
}

function renderJoinTeams(qg) {
  const teams = getActiveTeams(qg);
  const maxP = (qg && qg.maxPlayersPerTeam) || 4;
  if (labelChooseTeam) {
    labelChooseTeam.textContent = `2. Escoge tu Grupo (Máx. ${maxP} jugadores por equipo)`;
  }
  if (hintTargetScore && qg) hintTargetScore.textContent = `${qg.targetScore || 100} puntos`;
  if (hintPtsPerQ && qg) hintPtsPerQ.textContent = `${qg.pointsPerQuestion || 10}`;

  if (!teams.some(t => t.id === selectedTeamId) && teams.length > 0) {
    selectedTeamId = teams[0].id;
  }

  teamsSelectGrid.innerHTML = '';
  teams.forEach((team) => {
    const players = Array.isArray(team.players) ? team.players : [];
    const isMeIn = players.some(p => p.id === myIdentity.playerId);
    const isFull = players.length >= maxP && !isMeIn;
    const isSelected = selectedTeamId === team.id;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `team-choice-card${isSelected ? ' selected' : ''}${isFull ? ' is-full' : ''}`;
    btn.style.setProperty('--card-color', team.color || '#ef4444');
    btn.disabled = isFull;

    const chipsHtml = players.length > 0
      ? players.map(p => `<span class="player-mini-chip">${escapeHtml(p.name)}${p.connected === false ? ' •' : ''}</span>`).join('')
      : `<span class="player-mini-chip" style="opacity:0.5;">Sin jugadores aún</span>`;

    btn.innerHTML = `
      <div class="team-choice-top">
        <span class="team-color-dot"></span>
        <span class="team-choice-name">${escapeHtml(team.name)}</span>
      </div>
      <div class="team-choice-meta">
        <span>${players.length}/${maxP} jug.</span>
        <span style="color:${team.color};">${team.score || 0} pts</span>
      </div>
      <div class="team-players-chips">${chipsHtml}</div>
    `;

    btn.addEventListener('click', () => {
      if (isFull) return;
      unlockAudio();
      selectedTeamId = team.id;
      showJoinError('');
      renderJoinTeams(qg);
    });

    teamsSelectGrid.appendChild(btn);
  });
}

function renderLiveScreen(state) {
  if (!state || !state.quizGame) return;
  const qg = state.quizGame;
  const quiz = state.quiz || {};
  const teams = getActiveTeams(qg);
  const myTeam = teams.find(t => t.id === myIdentity.teamId) || teams[0];

  if (myTeam) {
    document.documentElement.style.setProperty('--team-color', myTeam.color || '#ef4444');
    myTeamAvatar.textContent = (myTeam.name || 'EQ').slice(0, 2).toUpperCase();
    myTeamNameEl.textContent = myTeam.name;
    myPlayerNameEl.textContent = myIdentity.name || 'Jugador';
  }

  if (headerMetaSub) {
    headerMetaSub.textContent = `Meta: ${qg.targetScore || 100} pts • +${qg.pointsPerQuestion || 10} por acierto`;
  }

  // Marcador en vivo
  const target = Math.max(10, qg.targetScore || 100);
  liveScoreboard.innerHTML = '';
  teams.forEach((team) => {
    const isTurn = qg.activeTurnTeamId === team.id && (qg.buzzerState === 'answering' || qg.buzzerState === 'paused');
    const isLocked = Array.isArray(qg.lockedOutTeamIds) && qg.lockedOutTeamIds.includes(team.id);
    const pct = Math.min(100, Math.round(((team.score || 0) / target) * 100));

    const el = document.createElement('div');
    el.className = `score-card${isTurn ? ' is-turn' : ''}${isLocked ? ' is-locked' : ''}`;
    el.style.setProperty('--sc-color', team.color || '#ef4444');
    el.innerHTML = `
      <div class="score-card-top">
        <span class="score-team-name">${team.id === myIdentity.teamId ? '★ ' : ''}${escapeHtml(team.name)}</span>
        <span class="score-pts">${team.score || 0}</span>
      </div>
      <div class="score-bar-track">
        <div class="score-bar-fill" style="width:${pct}%;"></div>
      </div>
    `;
    liveScoreboard.appendChild(el);
  });

  // Pregunta actual y Opciones Disponibles (A, B, C, D)
  const isMyTeamAnswering = qg.enabled && qg.buzzerState === 'answering' && qg.activeTurnTeamId === myIdentity.teamId && !qg.winnerTeamId;
  const wasAnsweringMode = document.body.classList.contains('is-answering-mode');
  document.body.classList.toggle('is-answering-mode', isMyTeamAnswering);
  if (isMyTeamAnswering && !wasAnsweringMode) {
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {}
  }
  const wrongOptionsList = Array.isArray(qg.wrongOptions) ? qg.wrongOptions : [];
  const correctMeta = qg.correctAnswerMeta || null;
  const isBoolean = quiz.type === 'boolean';

  if (quiz.isVisible && quiz.question) {
    mobileQCat.textContent = quiz.category || 'PREGUNTA EN VIVO';
    mobileQText.textContent = quiz.question;
  } else {
    mobileQCat.textContent = qg.enabled ? 'JUEGO ACTIVO LISTO' : 'ESPERANDO INICIO DEL HOST';
    mobileQText.textContent = qg.enabled
      ? 'Prepárate... el botón se encenderá al mostrar la pregunta'
      : 'El Host aún no ha activado el modo de juego en vivo';
  }

  // Renderizar las opciones de respuesta en el teléfono
  if (mobileOptionsGrid) {
    if (quiz.isVisible && quiz.options && !qg.winnerTeamId) {
      const letters = isBoolean ? ['A', 'B'] : ['A', 'B', 'C', 'D'];
      const showCorrect = !!quiz.showCorrect;
      mobileOptionsGrid.innerHTML = '';

      letters.forEach((letter) => {
        const text = (quiz.options && quiz.options[letter]) || (isBoolean ? (letter === 'A' ? 'VERDADERO' : 'FALSO') : `Opción ${letter}`);
        const wrongPick = wrongOptionsList.find(w => w.option === letter);
        const isCorrectOpt = showCorrect && letter === quiz.correctOption;
        const canPick = isMyTeamAnswering && !wrongPick && !showCorrect;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.disabled = !canPick;

        let cls = 'mobile-opt-btn';
        let tagHtml = '';
        if (isCorrectOpt) {
          cls += ' is-correct';
          const who = (correctMeta && correctMeta.option === letter && correctMeta.teamName) ? `✓ ${escapeHtml(correctMeta.teamName)}` : '✓ CORRECTA';
          tagHtml = `<span class="mobile-opt-tag">${who}</span>`;
        } else if (wrongPick) {
          cls += ' is-wrong';
          tagHtml = `<span class="mobile-opt-tag">✕ ${escapeHtml(wrongPick.teamName || 'ERROR')}</span>`;
        } else if (showCorrect) {
          cls += ' is-dimmed';
        } else if (canPick) {
          cls += ' is-pickable';
          tagHtml = `<span class="mobile-opt-tag">TOCAR</span>`;
        }

        btn.className = cls;
        btn.innerHTML = `
          <span class="mobile-opt-letter">${letter}</span>
          <span class="mobile-opt-text">${escapeHtml(text)}</span>
          ${tagHtml}
        `;

        if (canPick) {
          btn.addEventListener('click', () => {
            unlockAudio();
            // Evitar doble clic inmediato
            mobileOptionsGrid.querySelectorAll('button').forEach(b => { b.disabled = true; });
            socket.emit('quiz-player-answer', {
              playerId: myIdentity.playerId,
              teamId: myIdentity.teamId,
              option: letter
            }, (res) => {
              if (res && res.success) {
                if (res.isCorrect) {
                  vibratePhone([60, 40, 120]);
                } else {
                  vibratePhone([180, 60, 180]);
                }
              }
            });
          });
        }

        mobileOptionsGrid.appendChild(btn);
      });

      mobileOptionsGrid.classList.add('visible');
      const useCompactGrid = !isMyTeamAnswering && !showCorrect && qg.buzzerState !== 'transition' && qg.buzzerState !== 'expired';
      mobileOptionsGrid.classList.toggle('is-compact', useCompactGrid);
    } else {
      mobileOptionsGrid.classList.remove('visible', 'is-compact');
      mobileOptionsGrid.innerHTML = '';
    }
  }

  // Estados del Botón de Emergencia
  const isMyTeamLocked = Array.isArray(qg.lockedOutTeamIds) && qg.lockedOutTeamIds.includes(myIdentity.teamId);
  const activeTeam = teams.find(t => t.id === qg.activeTurnTeamId);
  const winnerTeam = teams.find(t => t.id === qg.winnerTeamId);

  buzzerHousing.className = 'buzzer-housing';
  btnEmergencyBuzzer.className = 'buzzer-btn';
  turnBanner.className = 'turn-banner';

  // Ocultar el botón circular durante el turno de respuesta de TU equipo o cuando ya hay respuesta revelada/transición,
  // para que las opciones A/B/C/D queden cómodas al pulgar sin hacer scroll
  if (isMyTeamAnswering || qg.buzzerState === 'transition' || qg.buzzerState === 'resolved' || qg.buzzerState === 'expired') {
    buzzerHousing.classList.add('is-hidden');
  }

  if (winnerTeam) {
    const weWon = winnerTeam.id === myIdentity.teamId;
    turnBanner.classList.add('state-winner');
    turnBanner.textContent = weWon
      ? `🏆 ¡GANARON! ${winnerTeam.name} LLEGÓ A ${winnerTeam.score} PTS`
      : `🏆 GANADOR: ${winnerTeam.name} (${winnerTeam.score} PTS)`;
    btnEmergencyBuzzer.disabled = true;
    btnEmergencyBuzzer.classList.add('is-winner');
    buzzerEmoji.textContent = '🏆';
    buzzerMainText.textContent = weWon ? '¡CAMPEONES!' : 'FINALIZADO';
    buzzerSubText.textContent = `${winnerTeam.name} • ${winnerTeam.score} PTS`;
    liveFooterHint.textContent = 'Esperando que el Host inicie una nueva partida...';
    timerDisplay.classList.remove('visible');
    return;
  }

  if (!qg.enabled) {
    turnBanner.textContent = 'MODO JUEGO EN ESPERA • ESPERANDO AL HOST';
    btnEmergencyBuzzer.disabled = true;
    buzzerEmoji.textContent = '⏳';
    buzzerMainText.textContent = 'EN ESPERA';
    buzzerSubText.textContent = 'El Host activará el juego pronto';
    timerDisplay.classList.remove('visible');
    return;
  }

  if (qg.buzzerState === 'armed') {
    timerDisplay.classList.remove('visible');
    if (isMyTeamLocked) {
      turnBanner.classList.add('state-other-turn');
      turnBanner.textContent = '🚫 TU EQUIPO YA INTENTÓ ESTA PREGUNTA';
      btnEmergencyBuzzer.disabled = true;
      buzzerEmoji.textContent = '🚫';
      buzzerMainText.textContent = 'BLOQUEADO';
      buzzerSubText.textContent = 'Turno de rebote para los demás equipos';
      liveFooterHint.textContent = 'Espera la siguiente pregunta para volver a pulsar';
    } else {
      turnBanner.classList.add('state-armed');
      turnBanner.textContent = qg.isReboundTurn
        ? '🚨 ¡REBOTE! ¡PRESIONA EL BOTÓN AHORA!'
        : '🚨 ¡BOTÓN ACTIVO! ¡PRESIONA PARA RESPONDER!';
      buzzerHousing.classList.add('is-armed');
      btnEmergencyBuzzer.classList.add('is-armed');
      btnEmergencyBuzzer.disabled = false;
      buzzerEmoji.textContent = '🚨';
      buzzerMainText.textContent = '¡PRESIONAR!';
      buzzerSubText.textContent = `10 segundos para ${myTeam ? myTeam.name : 'tu equipo'}`;
      liveFooterHint.textContent = '¡Toca el botón rojo lo más rápido posible!';
    }
    return;
  }

  if ((qg.buzzerState === 'answering' || qg.buzzerState === 'paused') && activeTeam) {
    const isMyTurn = activeTeam.id === myIdentity.teamId;
    timerDisplay.classList.add('visible');
    btnEmergencyBuzzer.disabled = true;

    if (isMyTurn) {
      turnBanner.classList.add('state-my-turn');
      turnBanner.textContent = qg.buzzerState === 'paused'
        ? `⏸️ PAUSADO • TURNO DE ${activeTeam.name}`
        : `🎯 ¡TU EQUIPO RESPONDE! TOCA UNA OPCIÓN (${qg.buzzedByPlayer || ''})`;
      btnEmergencyBuzzer.classList.add('is-my-turn');
      buzzerEmoji.textContent = '🎯';
      buzzerMainText.textContent = '¡ELIGE!';
      buzzerSubText.textContent = qg.isReboundTurn ? 'Turno por rebote • ¡Marca tu respuesta!' : `Presionó: ${qg.buzzedByPlayer || ''}`;
      liveFooterHint.textContent = '¡Toca la respuesta correcta arriba antes de que llegue a 0!';
    } else {
      const queue = Array.isArray(qg.buzzQueue) ? qg.buzzQueue : [];
      const myQueueIdx = queue.findIndex(e => e && e.teamId === myIdentity.teamId);
      const canQueueNow = !isMyTeamLocked && myQueueIdx === -1 && qg.buzzerState === 'answering';

      turnBanner.classList.add('state-other-turn');
      if (myQueueIdx !== -1) {
        const myPos = myQueueIdx + 1;
        turnBanner.textContent = `✋ ¡ESTÁS #${myPos} EN COLA! RESPONDE ${activeTeam.name}`;
        btnEmergencyBuzzer.disabled = true;
        buzzerEmoji.textContent = `#${myPos}`;
        buzzerMainText.textContent = 'EN COLA';
        buzzerSubText.textContent = 'Si fallan, ¡le toca a tu equipo por orden!';
        liveFooterHint.textContent = `Posición #${myPos} registrada — esperando turno`;
      } else if (canQueueNow) {
        turnBanner.textContent = `⏳ RESPONDE ${activeTeam.name} • ¡PRESIONA PARA PEDIR TURNO!`;
        buzzerHousing.classList.add('is-armed');
        btnEmergencyBuzzer.classList.add('is-armed');
        btnEmergencyBuzzer.disabled = false;
        buzzerEmoji.textContent = '✋';
        buzzerMainText.textContent = 'PEDIR TURNO';
        buzzerSubText.textContent = 'Presiona rápido para ser el siguiente si fallan';
        liveFooterHint.textContent = 'El más rápido en presionar se lleva el siguiente turno';
      } else {
        turnBanner.textContent = `⏳ RESPONDE ${activeTeam.name} (${qg.buzzedByPlayer || ''})`;
        btnEmergencyBuzzer.disabled = true;
        buzzerEmoji.textContent = '🔒';
        buzzerMainText.textContent = 'OCUPADO';
        buzzerSubText.textContent = isMyTeamLocked ? 'Tu equipo ya intentó esta pregunta' : 'Esperando resolución de turno';
        liveFooterHint.textContent = `Respondiendo: ${activeTeam.name}`;
      }
    }
    return;
  }

  if (qg.buzzerState === 'transition') {
    timerDisplay.classList.remove('visible');
    turnBanner.classList.add('state-armed');
    turnBanner.textContent = (qg.lastEvent && qg.lastEvent.message) || '❌ INCORRECTA • PASANDO TURNO AL OTRO EQUIPO...';
    btnEmergencyBuzzer.disabled = true;
    liveFooterHint.textContent = 'Prepárate para el turno de rebote...';
    return;
  }

  if (qg.buzzerState === 'resolved') {
    timerDisplay.classList.remove('visible');
    const roundWinTeam = teams.find(t => t.id === qg.roundWinnerTeamId);
    turnBanner.classList.add(roundWinTeam && roundWinTeam.id === myIdentity.teamId ? 'state-my-turn' : 'state-other-turn');
    turnBanner.textContent = roundWinTeam
      ? `✅ ¡CORRECTO! +${qg.pointsPerQuestion || 10} PTS PARA ${roundWinTeam.name}`
      : `✓ RESPUESTA CORRECTA REVELADA: OPCIÓN ${quiz.correctOption || ''}`;
    btnEmergencyBuzzer.disabled = true;
    buzzerEmoji.textContent = '✅';
    buzzerMainText.textContent = 'LISTO';
    buzzerSubText.textContent = 'Esperando la siguiente pregunta...';
    liveFooterHint.textContent = 'Esperando que el Host lance la siguiente pregunta...';
    return;
  }

  if (qg.buzzerState === 'expired') {
    timerDisplay.classList.remove('visible');
    turnBanner.classList.add('state-armed');
    turnBanner.textContent = '❌ NINGÚN EQUIPO ACERTÓ • MOSTRANDO CORRECTA...';
    btnEmergencyBuzzer.disabled = true;
    buzzerEmoji.textContent = '❌';
    buzzerMainText.textContent = 'SIN ACIERTO';
    buzzerSubText.textContent = 'Revelando respuesta correcta...';
    liveFooterHint.textContent = 'En un instante verás la respuesta correcta en verde...';
    return;
  }

  // Idle
  timerDisplay.classList.remove('visible');
  turnBanner.textContent = 'ESPERANDO QUE EL HOST LANCE LA PREGUNTA...';
  btnEmergencyBuzzer.disabled = true;
  buzzerEmoji.textContent = '🔒';
  buzzerMainText.textContent = 'ESPERA';
  buzzerSubText.textContent = 'Se activará automáticamente';
}

// Loop de reloj fluido para la cuenta regresiva de 10 segundos
function updateCountdownTick() {
  if (isJoined && currentState && currentState.quizGame) {
    const qg = currentState.quizGame;
    const totalMs = Math.max(3, qg.turnDurationSec || 10) * 1000;

    if (qg.buzzerState === 'answering' && qg.turnEndsAt) {
      const remMs = Math.max(0, qg.turnEndsAt - Date.now());
      const secText = (remMs / 1000).toFixed(1);
      timerDigits.textContent = secText;
      const pct = Math.max(0, Math.min(100, (remMs / totalMs) * 100));
      timerBarFill.style.width = `${pct}%`;

      if (remMs <= 4200 && remMs > 120) {
        timerDigits.classList.add('urgent');
        if (qg.activeTurnTeamId === myIdentity.teamId) {
          startMobileClockTickTock();
        } else if (isMobileClockTicking) {
          stopMobileClockTickTock();
        }
      } else {
        timerDigits.classList.remove('urgent');
        if (isMobileClockTicking) stopMobileClockTickTock();
      }
    } else if (qg.buzzerState === 'paused' && typeof qg.pausedRemainingMs === 'number') {
      timerDigits.textContent = (qg.pausedRemainingMs / 1000).toFixed(1);
      const pct = Math.max(0, Math.min(100, (qg.pausedRemainingMs / totalMs) * 100));
      timerBarFill.style.width = `${pct}%`;
      timerDigits.classList.remove('urgent');
      if (isMobileClockTicking) stopMobileClockTickTock();
    } else if (isMobileClockTicking) {
      stopMobileClockTickTock();
    }
  } else if (isMobileClockTicking) {
    stopMobileClockTickTock();
  }
  requestAnimationFrame(updateCountdownTick);
}
requestAnimationFrame(updateCountdownTick);

// Unirse al equipo
function handleJoinSubmit() {
  unlockAudio();
  const name = (inputPlayerName.value || '').trim();
  if (name.length < 2) {
    showJoinError('Escribe tu nombre (mínimo 2 letras).');
    inputPlayerName.focus();
    return;
  }
  showJoinError('');
  btnJoinGame.disabled = true;

  socket.emit('quiz-player-join', {
    playerId: myIdentity.playerId,
    name,
    teamId: selectedTeamId
  }, (res) => {
    btnJoinGame.disabled = false;
    if (!res || !res.success) {
      showJoinError((res && res.error) || 'No se pudo unir al equipo.');
      return;
    }
    myIdentity.name = name;
    myIdentity.teamId = selectedTeamId;
    saveIdentity(myIdentity);
    isJoined = true;
    showScreen('buzzer');
    if (currentState) renderLiveScreen(currentState);
    vibratePhone(50);
  });
}

btnJoinGame.addEventListener('click', handleJoinSubmit);
inputPlayerName.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') handleJoinSubmit();
});

btnChangeTeam.addEventListener('click', () => {
  socket.emit('quiz-player-leave', { playerId: myIdentity.playerId }, () => {
    isJoined = false;
    showScreen('join');
    if (currentState && currentState.quizGame) renderJoinTeams(currentState.quizGame);
  });
});

btnToggleSound.addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  if (soundEnabled) {
    unlockAudio();
    playReboundSound();
    btnToggleSound.textContent = '🔊 Audio';
    btnToggleSound.classList.add('active');
  } else {
    stopMobileClockTickTock();
    btnToggleSound.textContent = '🔇 Mudo';
    btnToggleSound.classList.remove('active');
  }
});

// Acción del Botón Gigante de Emergencia (pointerdown para latencia mínima en móvil)
function triggerBuzzerPress(e) {
  if (e) e.preventDefault();
  if (btnEmergencyBuzzer.disabled) return;
  unlockAudio();
  btnEmergencyBuzzer.classList.add('is-pressed');
  setTimeout(() => btnEmergencyBuzzer.classList.remove('is-pressed'), 180);

  vibratePhone([80, 35, 110]);
  socket.emit('quiz-player-buzz', {
    playerId: myIdentity.playerId,
    teamId: myIdentity.teamId
  }, (res) => {
    if (res && res.success) {
      if (res.queued) {
        vibratePhone(50);
      } else {
        playEmergencyAlarmSound();
      }
    }
  });
}

btnEmergencyBuzzer.addEventListener('pointerdown', triggerBuzzerPress);

// Eventos Socket.IO
socket.on('connect', () => {
  connPill.classList.remove('offline');
  connText.textContent = 'EN VIVO';
  if (isJoined && myIdentity.name && myIdentity.teamId) {
    socket.emit('quiz-player-join', {
      playerId: myIdentity.playerId,
      name: myIdentity.name,
      teamId: myIdentity.teamId
    });
  }
});

socket.on('disconnect', () => {
  connPill.classList.add('offline');
  connText.textContent = 'RECONECTANDO';
});

socket.on('state-update', (state) => {
  currentState = state;
  if (!state || !state.quizGame) return;

  // Verificar si ya estamos registrados en un equipo activo tras una reconexión
  const activeTeams = getActiveTeams(state.quizGame);
  const foundTeam = activeTeams.find(t => Array.isArray(t.players) && t.players.some(p => p.id === myIdentity.playerId));
  if (isJoined && !foundTeam) {
    // Si el host cambió el número de equipos o expulsó al jugador, regresar a pantalla de selección
    isJoined = false;
    showScreen('join');
  }

  if (isJoined) {
    renderLiveScreen(state);
  } else {
    renderJoinTeams(state.quizGame);
  }
});

socket.on('quiz-player-kicked', (data) => {
  if (data && data.playerId === myIdentity.playerId) {
    isJoined = false;
    showScreen('join');
    showJoinError('El Host te retiró del equipo. Puedes volver a elegir grupo.');
  }
});

socket.on('quiz-buzzer-event', (evt) => {
  if (!evt || evt.id === lastPlayedEventId) return;
  lastPlayedEventId = evt.id;

  if (evt.type === 'buzz') {
    document.body.classList.remove('flash-emergency');
    void document.body.offsetWidth;
    document.body.classList.add('flash-emergency');
    playEmergencyAlarmSound();
    vibratePhone(evt.teamId === myIdentity.teamId ? [100, 40, 120] : 60);
  } else if (evt.type === 'rebound') {
    document.body.classList.remove('flash-emergency');
    void document.body.offsetWidth;
    document.body.classList.add('flash-emergency');
    playReboundSound();
    vibratePhone(evt.teamId === myIdentity.teamId ? [100, 40, 120] : 60);
  } else if (evt.type === 'armed' || evt.type === 'rebound_armed') {
    playReboundSound();
    vibratePhone(35);
  } else if (evt.type === 'answer_correct' || evt.type === 'correct') {
    playCheckSound();
    vibratePhone([60, 40, 120]);
  } else if (evt.type === 'winner') {
    playWinnerSound();
    vibratePhone([80, 40, 80, 40, 160]);
  } else if (evt.type === 'answer_wrong' || evt.type === 'all_expired') {
    playFailSound();
    vibratePhone([180, 60, 180]);
  } else if (evt.type === 'auto_reveal') {
    playCheckSound();
  }
});
