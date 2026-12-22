const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { DEFAULT_GAMES_QUESTIONS, GAMES_CATALOG } = require('./data/default_games_questions');
let Pool;
try {
  Pool = require('pg').Pool;
} catch (e) {
  Pool = null;
}
let Redis;
try {
  Redis = require('ioredis');
} catch (e) {
  Redis = null;
}
let compression;
try {
  compression = require('compression');
} catch (e) {
  compression = null;
}

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'presenters.json');
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');
const FIGHTS_FILE = path.join(DATA_DIR, 'fights.json');
const MULTICAM_FILE = path.join(DATA_DIR, 'multicam.json');
const BANNED_IPS_FILE = path.join(DATA_DIR, 'banned_ips.json');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const MODS_CHAT_FILE = path.join(DATA_DIR, 'mods_chat.json');
const QUESTIONS_FILE = path.join(DATA_DIR, 'questions.json');
const MUSIC_FILE = path.join(DATA_DIR, 'music.json');
const UPLOADS_DIR = path.join(__dirname, 'public', 'uploads');

// ============================================================
// SISTEMA DE SEGURIDAD, SESIONES Y BASE DE DATOS DE USUARIOS
// Niveles soportados: 'nivel_1' (Usuario Nivel 1 / Admin) y 'mods' (MODS)
// ============================================================
const SESSION_COOKIE_NAME = 'bv_session';
const SESSION_SECRET = process.env.SESSION_SECRET || process.env.DATABASE_URL || 'birraverde-stream-control-secret-2026';
let users = [];

function hashPassword(plainPassword, salt = null) {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(plainPassword), actualSalt, 64).toString('hex');
  return `${actualSalt}:${derived}`;
}

function verifyPassword(plainPassword, storedHash) {
  if (!plainPassword || !storedHash || typeof storedHash !== 'string' || !storedHash.includes(':')) {
    return false;
  }
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  try {
    const derived = crypto.scryptSync(String(plainPassword), salt, 64);
    const keyBuf = Buffer.from(keyHex, 'hex');
    if (derived.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derived, keyBuf);
  } catch (e) {
    return false;
  }
}

function sanitizeUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    username: u.username,
    displayName: u.displayName || u.username,
    level: u.level === 'nivel_1' ? 'nivel_1' : 'mods',
    levelLabel: u.level === 'nivel_1' ? 'Usuario Nivel 1' : 'MODS',
    createdAt: u.createdAt || null,
    updatedAt: u.updatedAt || null
  };
}

function createSessionToken(user) {
  const payload = {
    uid: user.id,
    usr: user.username,
    lvl: user.level,
    exp: Date.now() + 30 * 24 * 60 * 60 * 1000 // 30 días
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payloadB64).digest('base64url');
  return `${payloadB64}.${sig}`;
}

function verifySessionToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [payloadB64, sig] = token.split('.');
  if (!payloadB64 || !sig) return null;
  try {
    const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payloadB64).digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8'));
    if (!payload || !payload.exp || Date.now() > payload.exp) {
      return null;
    }
    // Buscar usuario activo en base de datos en memoria
    const found = users.find(u => u.id === payload.uid || u.username.toLowerCase() === String(payload.usr || '').toLowerCase());
    if (!found) return null;
    return sanitizeUser(found);
  } catch (e) {
    return null;
  }
}

function parseCookies(cookieHeader) {
  const list = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return list;
  cookieHeader.split(';').forEach(cookie => {
    const parts = cookie.split('=');
    const name = parts.shift().trim();
    const val = parts.join('=').trim();
    if (name) {
      try {
        list[name] = decodeURIComponent(val);
      } catch (e) {
        list[name] = val;
      }
    }
  });
  return list;
}

function getAuthenticatedUserFromReq(req) {
  const cookies = parseCookies(req.headers.cookie);
  let token = cookies[SESSION_COOKIE_NAME];
  if (!token && req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    token = req.headers.authorization.slice(7).trim();
  }
  return verifySessionToken(token);
}

function getAuthenticatedUserFromSocket(socket) {
  const cookies = parseCookies(socket.handshake?.headers?.cookie);
  let token = cookies[SESSION_COOKIE_NAME];
  if (!token && socket.handshake?.auth?.token) {
    token = socket.handshake.auth.token;
  }
  return verifySessionToken(token);
}

async function requireAuth(req, res, next) {
  if (dbInitPromise) await dbInitPromise.catch(() => {});
  const user = getAuthenticatedUserFromReq(req);
  if (!user) {
    return res.status(401).json({ error: 'No autorizado. Debes iniciar sesión.' });
  }
  req.user = user;
  next();
}

async function requireNivel1(req, res, next) {
  if (dbInitPromise) await dbInitPromise.catch(() => {});
  const user = getAuthenticatedUserFromReq(req);
  if (!user) {
    return res.status(401).json({ error: 'No autorizado. Debes iniciar sesión.' });
  }
  if (user.level !== 'nivel_1') {
    return res.status(403).json({ error: 'Acceso denegado. Se requiere nivel Usuario Nivel 1 (Admin).' });
  }
  req.user = user;
  next();
}

// ============================================================
// CONEXIÓN SQL (POSTGRESQL) Y CACHÉ REDIS (RAILWAY)
// ============================================================
let dbPool = null;
let isDbReady = false;
let dbInitPromise = null;

let redisClient = null;
let isRedisReady = false;
const REDIS_MAX_UPLOAD_BYTES = 12 * 1024 * 1024; // 12 MB máx por archivo cacheado en Redis

function initRedisClient() {
  const redisUrl = process.env.REDIS_URL || process.env.REDIS_PRIVATE_URL || process.env.REDIS_PUBLIC_URL;
  if (!Redis || !redisUrl) {
    console.log('⚡ Redis no configurado (REDIS_URL ausente); usando caché local en memoria');
    return null;
  }

  try {
    // family: 0 habilita dual-stack IPv6/IPv4 (requerido para red privada *.railway.internal)
    const client = new Redis(redisUrl, {
      family: 0,
      maxRetriesPerRequest: 2,
      enableOfflineQueue: false,
      connectTimeout: 5000,
      lazyConnect: false,
      retryStrategy(times) {
        return Math.min(times * 500, 10000);
      }
    });

    client.on('ready', () => {
      if (!isRedisReady) {
        console.log('⚡ Redis conectado exitosamente y listo para caché acelerado');
      }
      isRedisReady = true;
    });
    client.on('error', (err) => {
      if (isRedisReady) {
        console.warn('⚠️ Redis error temporal (continuando sin bloqueo):', err.message);
      }
      isRedisReady = false;
    });
    client.on('close', () => {
      isRedisReady = false;
    });

    return client;
  } catch (err) {
    console.warn('⚠️ No se pudo inicializar Redis:', err.message);
    return null;
  }
}

redisClient = initRedisClient();

function makeRedisHash(input) {
  return crypto.createHash('sha1').update(String(input || '')).digest('hex');
}

async function redisGetJson(key) {
  if (!redisClient || !isRedisReady) return null;
  try {
    const raw = await redisClient.get(key);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

async function redisSetJson(key, value, ttlSec = 3600) {
  if (!redisClient || !isRedisReady) return false;
  try {
    const payload = JSON.stringify(value);
    if (ttlSec > 0) {
      await redisClient.set(key, payload, 'EX', ttlSec);
    } else {
      await redisClient.set(key, payload);
    }
    return true;
  } catch (e) {
    return false;
  }
}

async function redisGetBuffer(key) {
  if (!redisClient || !isRedisReady) return null;
  try {
    const buf = await redisClient.getBuffer(key);
    return (buf && Buffer.isBuffer(buf) && buf.length > 0) ? buf : null;
  } catch (e) {
    return null;
  }
}

async function redisSetBuffer(key, buffer, ttlSec = 604800) {
  if (!redisClient || !isRedisReady || !Buffer.isBuffer(buffer) || buffer.length === 0) return false;
  if (buffer.length > REDIS_MAX_UPLOAD_BYTES) return false;
  try {
    if (ttlSec > 0) {
      await redisClient.set(key, buffer, 'EX', ttlSec);
    } else {
      await redisClient.set(key, buffer);
    }
    return true;
  } catch (e) {
    return false;
  }
}

// Middleware con límite ampliado para fotos de peleadores y archivos de audio/portadas
app.use(express.json({ limit: '80mb' }));

// Compresión Gzip/Deflate para acelerar carga de JS, CSS, HTML y respuestas JSON grandes
if (compression) {
  app.use(compression({
    threshold: 1024,
    filter: (req, res) => {
      if (req.path.startsWith('/uploads/') && /\.(mp3|m4a|ogg|webm|mp4|mov|m4v|ogv|png|jpg|jpeg|webp|gif)$/i.test(req.path)) {
        return false; // Ya están comprimidos de origen
      }
      return compression.filter(req, res);
    }
  }));
}

// Caché HTTP inteligente: largo para medios/assets inmutables, sin caché para HTML y API en vivo
app.use((req, res, next) => {
  const p = req.path || '';
  if (p.startsWith('/uploads/')) {
    res.setHeader('Cache-Control', 'public, max-age=2592000, immutable');
  } else if (p.startsWith('/assets/')) {
    res.setHeader('Cache-Control', 'public, max-age=86400');
  } else if ((p.startsWith('/js/') || p.startsWith('/css/')) && req.query && req.query.v) {
    res.setHeader('Cache-Control', 'public, max-age=604800');
  } else {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
  }
  next();
});

// Endpoint ligero de salud para verificar conexión a PostgreSQL y Redis en Railway
app.get('/api/health', async (req, res) => {
  let redisPingMs = null;
  if (redisClient && isRedisReady) {
    const t0 = Date.now();
    try {
      await redisClient.ping();
      redisPingMs = Date.now() - t0;
    } catch (e) {
      redisPingMs = null;
    }
  }
  res.json({
    ok: true,
    postgres: isDbReady,
    redis: isRedisReady,
    redisPingMs,
    uptimeSec: Math.round(process.uptime())
  });
});

// Ruta explícita para asegurar la carga del logo oficial transparente
app.get(['/assets/logo-velada-del-caos.png', '/assets/la%20velada%20del%20caos%20logo.png'], (req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.sendFile(path.join(__dirname, 'public', 'assets', 'la velada del caos logo.png'));
});

// Favicon oficial BirraVerde
app.get('/favicon.ico', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'favicon.ico'));
});

// Ruta de Login Pública
app.get('/login', async (req, res) => {
  if (dbInitPromise) await dbInitPromise.catch(() => {});
  const user = getAuthenticatedUserFromReq(req);
  if (user) {
    return res.redirect('/');
  }
  res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

// Protección estricta del Dominio Principal (/, /admin, /host, /index.html) ANTES de express.static
app.get(['/', '/admin', '/host', '/index.html'], async (req, res) => {
  if (dbInitPromise) await dbInitPromise.catch(() => {});
  const user = getAuthenticatedUserFromReq(req);
  if (!user) {
    return res.redirect('/login');
  }
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.use(express.static(path.join(__dirname, 'public'), { index: false, etag: true }));

// Respaldo dinámico multinivel (Disco Local -> Redis -> PostgreSQL) para /uploads/:filename
app.get('/uploads/:filename', async (req, res) => {
  const safeName = path.basename(req.params.filename || '');
  if (!safeName) return res.status(404).end();
  res.setHeader('Cache-Control', 'public, max-age=2592000, immutable');

  const localPath = path.join(UPLOADS_DIR, safeName);
  if (fs.existsSync(localPath)) {
    return res.sendFile(localPath);
  }

  // Nivel 2: Caché ultrarrápido en Redis (evita descargar Base64 desde PostgreSQL tras cada redeploy)
  if (redisClient && isRedisReady) {
    try {
      const [cachedBuf, cachedMime] = await Promise.all([
        redisGetBuffer(`bv:upload:bin:${safeName}`),
        redisClient.get(`bv:upload:mime:${safeName}`).catch(() => null)
      ]);
      if (cachedBuf) {
        try {
          fs.mkdirSync(UPLOADS_DIR, { recursive: true });
          fs.writeFileSync(localPath, cachedBuf);
          return res.sendFile(localPath);
        } catch (e) {}
        res.setHeader('Content-Type', cachedMime || 'application/octet-stream');
        return res.send(cachedBuf);
      }
    } catch (e) {}
  }

  // Nivel 3: Respaldo definitivo en PostgreSQL (y calienta Redis + disco local)
  if (dbInitPromise) await dbInitPromise.catch(() => {});
  if (dbPool && isDbReady) {
    try {
      const result = await dbPool.query(
        'SELECT mime_type, data_base64 FROM uploaded_files WHERE filename = $1',
        [safeName]
      );
      if (result.rows.length > 0) {
        const { mime_type, data_base64 } = result.rows[0];
        const buffer = Buffer.from(data_base64, 'base64');
        // Guardar en Redis en segundo plano para próximas peticiones
        redisSetBuffer(`bv:upload:bin:${safeName}`, buffer, 604800).catch(() => {});
        if (redisClient && isRedisReady && mime_type) {
          redisClient.set(`bv:upload:mime:${safeName}`, mime_type, 'EX', 604800).catch(() => {});
        }
        try {
          fs.mkdirSync(UPLOADS_DIR, { recursive: true });
          fs.writeFileSync(localPath, buffer);
          return res.sendFile(localPath);
        } catch (e) {}
        res.setHeader('Content-Type', mime_type || 'application/octet-stream');
        return res.send(buffer);
      }
    } catch (err) {
      console.error('Error recuperando archivo desde PostgreSQL:', err.message);
    }
  }
  return res.status(404).send('Archivo no encontrado');
});

// Estado actual del overlay en vivo, cola, escenas y banco de VS Boxeo
let liveState = {
  left: {
    isVisible: false,
    presenter: null,
    autoHideSeconds: 5,
    shownAt: null
  },
  right: {
    isVisible: false,
    presenter: null,
    autoHideSeconds: 5,
    shownAt: null
  },
  queue: {
    left: null,
    right: null
  },
  scale: 65,
  defaultAutoHide: 5,
  masterMuted: false,
  scene: {
    isActive: false,
    type: null, // 'starting' | 'brb' | 'ended' | 'custom'
    title: '',
    subtitle: '',
    startedAt: null
  },
  vs: {
    isActive: false,
    fight: null,
    shownAt: null
  },
  multicam: {
    isActive: false,
    shownAt: null
  },
  topHud: {
    isVisible: true,
    customText: '',
    spectrumEnabled: true
  },
  chatOverlay: {
    isVisible: false,
    ttsEnabled: true,
    commandPrefix: '!anuncio',
    ttsStyle: 'equipo', // 'equipo' ("Equipo,...") | 'equipo_breve' | 'classic'
    ttsRate: 0.93,
    ttsPitch: 0.82,
    ttsVoiceName: '',
    youtubeUrl: 'https://studio.youtube.com/live_chat?is_popout=1&v=V1DwAjQteUM',
    youtubeVideoId: 'V1DwAjQteUM',
    lastMessage: null
  },
  eventCountdown: {
    enabled: false,
    title: 'LA VELADA DEL CAOS',
    description: 'Transmisión especial en vivo • Prepárate para el gran evento',
    image: '',
    targetDate: '',
    targetTime: '22:00',
    targetTimestamp: null,
    events: [],
    updatedAt: null
  },
  modAlert: {
    isActive: false,
    triggeredBy: '',
    triggeredAt: null
  },
  adminPresence: {
    status: 'offline', // 'online_mods' | 'online_panel' | 'away' | 'offline'
    activeTab: 'main',
    username: 'Admin',
    updatedAt: null
  },
  quiz: {
    isVisible: false,
    questionId: 'etapa1-q1',
    section: 'anime', // 'anime' | 'juegos'
    stage: 'etapa1',
    game: '',
    type: 'multiple', // 'multiple' (4 opciones A,B,C,D) | 'boolean' (Verdadero o Falso)
    category: 'ETAPA 1 • SELECCIÓN MÚLTIPLE (PREGUNTA 1 DE 10)',
    question: '¿Cuántas puertas abre Rock Lee en su enfrentamiento contra Gaara en Naruto clásico?',
    options: {
      A: 'Tres puertas',
      B: 'Cuatro puertas',
      C: 'Cinco puertas',
      D: 'Seis puertas'
    },
    correctOption: 'C', // 'A' | 'B' | 'C' | 'D'
    selectedOption: null, // 'A' | 'B' | 'C' | 'D' | null
    explanation: 'Rock Lee llega hasta la quinta de las ocho puertas internas para ejecutar el Loto Inverso. Esto ocurre durante el episodio 50 de Naruto clásico.',
    showCorrect: false,
    shownAt: null,
    updatedAt: null
  },
  quizGame: {
    enabled: false,
    showScoreboardOnObs: true,
    teamCount: 2, // 2 a 4 equipos
    maxPlayersPerTeam: 4,
    pointsPerQuestion: 10,
    targetScore: 100,
    turnDurationSec: 10,
    reboundMode: 'auto_next', // 'auto_next' | 'open_buzzer'
    buzzerState: 'idle', // 'idle' | 'armed' | 'answering' | 'paused' | 'resolved' | 'expired'
    activeTurnTeamId: null,
    buzzedByPlayer: null,
    buzzedAt: null,
    turnEndsAt: null,
    pausedRemainingMs: null,
    isReboundTurn: false,
    lockedOutTeamIds: [],
    buzzQueue: [], // [{ teamId, teamName, teamColor, playerName, buzzedAt }] orden exacto de presión
    wrongOptions: [], // [{ option, teamId, teamName, teamColor, playerName }]
    correctAnswerMeta: null, // { option, teamId, teamName, teamColor, playerName }
    roundWinnerTeamId: null,
    winnerTeamId: null,
    playedQuestionIds: [],
    lastEvent: null,
    teams: [
      { id: 'team-1', name: 'EQUIPO ROJO', color: '#ef4444', score: 0, players: [] },
      { id: 'team-2', name: 'EQUIPO AZUL', color: '#38bdf8', score: 0, players: [] },
      { id: 'team-3', name: 'EQUIPO AMARILLO', color: '#fbbf24', score: 0, players: [] },
      { id: 'team-4', name: 'EQUIPO VERDE', color: '#00ff66', score: 0, players: [] }
    ],
    updatedAt: null
  },
  music: {
    isPlaying: false,
    activePlaylistId: 'playlist-default',
    currentTrackId: null,
    currentTrack: null,
    volume: 75,
    isMuted: false,
    autoplay: true,
    shuffle: false,
    loopMode: 'playlist', // 'playlist' | 'one' | 'off'
    showNotificationOnChange: true,
    notificationVisible: false,
    notificationDurationSec: 8,
    loadingSceneMiniHud: true,
    startedAt: null,
    pausedAtOffset: 0,
    lastAutoAdvanceAt: 0,
    updatedAt: null
  }
};

function computeEventTimestampServer(dateStr, timeStr, fallbackTs = null) {
  if (typeof fallbackTs === 'number' && !isNaN(fallbackTs)) {
    return fallbackTs;
  }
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
  return target.getTime();
}

function normalizeAndSortEventsList(rawEvents, fallbackRoot = null) {
  let list = Array.isArray(rawEvents) ? rawEvents.filter(e => e && typeof e === 'object') : [];

  if (list.length === 0 && fallbackRoot && typeof fallbackRoot === 'object' && fallbackRoot.title) {
    const today = new Date();
    const defaultDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const tDate = fallbackRoot.targetDate || defaultDate;
    const tTime = fallbackRoot.targetTime || '22:00';
    list = [{
      id: 'event-initial-1',
      title: String(fallbackRoot.title || 'LA VELADA DEL CAOS').trim(),
      description: String(fallbackRoot.description || 'Transmisión especial en vivo • Prepárate para el gran evento').trim(),
      image: String(fallbackRoot.image || '').trim(),
      targetDate: tDate,
      targetTime: tTime,
      targetTimestamp: computeEventTimestampServer(tDate, tTime, fallbackRoot.targetTimestamp),
      published: true,
      createdAt: Date.now(),
      updatedAt: Date.now()
    }];
  }

  const normalized = list.map((ev, idx) => {
    const tDate = typeof ev.targetDate === 'string' ? ev.targetDate.trim() : '';
    const tTime = typeof ev.targetTime === 'string' ? ev.targetTime.trim() : '22:00';
    const ts = computeEventTimestampServer(tDate, tTime, ev.targetTimestamp);
    return {
      id: (typeof ev.id === 'string' && ev.id.trim()) ? ev.id.trim() : `event-${Date.now()}-${idx}`,
      title: (typeof ev.title === 'string' && ev.title.trim()) ? ev.title.trim() : 'EVENTO ESPECIAL',
      description: typeof ev.description === 'string' ? ev.description.trim() : '',
      image: typeof ev.image === 'string' ? ev.image.trim() : '',
      targetDate: tDate,
      targetTime: tTime,
      targetTimestamp: ts,
      published: ev.published !== false,
      createdAt: typeof ev.createdAt === 'number' ? ev.createdAt : Date.now(),
      updatedAt: typeof ev.updatedAt === 'number' ? ev.updatedAt : Date.now()
    };
  });

  // Ordenar por orden cronológico del cronograma (fecha + hora ascendente)
  normalized.sort((a, b) => {
    const tsA = typeof a.targetTimestamp === 'number' ? a.targetTimestamp : Number.MAX_SAFE_INTEGER;
    const tsB = typeof b.targetTimestamp === 'number' ? b.targetTimestamp : Number.MAX_SAFE_INTEGER;
    if (tsA !== tsB) return tsA - tsB;
    return (a.createdAt || 0) - (b.createdAt || 0);
  });

  return normalized;
}

function syncEventCountdownRootFromEvents() {
  liveState.eventCountdown.events = normalizeAndSortEventsList(
    liveState.eventCountdown.events,
    liveState.eventCountdown
  );
  const publishedList = liveState.eventCountdown.events.filter(e => e.published !== false);
  const primary = publishedList[0] || liveState.eventCountdown.events[0] || null;
  if (primary) {
    liveState.eventCountdown.title = primary.title || '';
    liveState.eventCountdown.description = primary.description || '';
    liveState.eventCountdown.image = primary.image || '';
    liveState.eventCountdown.targetDate = primary.targetDate || '';
    liveState.eventCountdown.targetTime = primary.targetTime || '22:00';
    liveState.eventCountdown.targetTimestamp = primary.targetTimestamp || null;
  }
}

syncEventCountdownRootFromEvents();
const adminSocketsPresence = new Map();

function recomputeAdminPresence() {
  if (adminSocketsPresence.size === 0) {
    liveState.adminPresence = {
      status: 'offline',
      activeTab: 'main',
      username: 'Admin',
      updatedAt: Date.now()
    };
    io.emit('admin-presence-updated', liveState.adminPresence);
    return;
  }

  const priority = { online_mods: 4, online_panel: 3, away: 2, offline: 1 };
  let best = null;
  for (const entry of adminSocketsPresence.values()) {
    if (!best || (priority[entry.status] || 0) > (priority[best.status] || 0)) {
      best = entry;
    }
  }

  liveState.adminPresence = {
    status: best ? best.status : 'away',
    activeTab: best ? best.activeTab : 'main',
    username: best ? best.username : 'Admin',
    updatedAt: Date.now()
  };
  io.emit('admin-presence-updated', liveState.adminPresence);
}

// Cargar presentadores del archivo
function loadPresenters() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const data = fs.readFileSync(DATA_FILE, 'utf-8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.error('Error al cargar presentadores:', err);
  }
  return [];
}

function savePresenters(presentersList, persistDb = true) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DATA_FILE, JSON.stringify(presentersList, null, 2), 'utf-8');
    if (persistDb) {
      saveToDb('presenters', presentersList);
    }
    return true;
  } catch (err) {
    console.error('Error al guardar presentadores:', err);
    return false;
  }
}

function loadSettings() {
  try {
    if (fs.existsSync(SETTINGS_FILE)) {
      const data = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf-8'));
      if (typeof data.scale === 'number') {
        liveState.scale = data.scale;
      }
      if (typeof data.defaultAutoHide === 'number') {
        liveState.defaultAutoHide = data.defaultAutoHide;
      }
      if (typeof data.masterMuted === 'boolean') {
        liveState.masterMuted = data.masterMuted;
      }
      if (data.topHud && typeof data.topHud.isVisible === 'boolean') {
        liveState.topHud.isVisible = data.topHud.isVisible;
      }
      if (data.topHud && typeof data.topHud.customText === 'string') {
        liveState.topHud.customText = data.topHud.customText;
      }
      if (data.topHud && typeof data.topHud.spectrumEnabled === 'boolean') {
        liveState.topHud.spectrumEnabled = data.topHud.spectrumEnabled;
      }
      if (data.chatOverlay) {
        if (typeof data.chatOverlay.ttsEnabled === 'boolean') {
          liveState.chatOverlay.ttsEnabled = data.chatOverlay.ttsEnabled;
        }
        if (typeof data.chatOverlay.commandPrefix === 'string' && data.chatOverlay.commandPrefix.trim()) {
          liveState.chatOverlay.commandPrefix = data.chatOverlay.commandPrefix.trim();
        }
        if (typeof data.chatOverlay.ttsStyle === 'string') {
          liveState.chatOverlay.ttsStyle = data.chatOverlay.ttsStyle;
        }
        if (typeof data.chatOverlay.ttsRate === 'number') {
          liveState.chatOverlay.ttsRate = data.chatOverlay.ttsRate;
        }
        if (typeof data.chatOverlay.ttsPitch === 'number') {
          liveState.chatOverlay.ttsPitch = data.chatOverlay.ttsPitch;
        }
        if (typeof data.chatOverlay.ttsVoiceName === 'string') {
          liveState.chatOverlay.ttsVoiceName = data.chatOverlay.ttsVoiceName;
        }
        if (typeof data.chatOverlay.youtubeUrl === 'string' && data.chatOverlay.youtubeUrl.trim()) {
          liveState.chatOverlay.youtubeUrl = data.chatOverlay.youtubeUrl.trim();
        }
        if (typeof data.chatOverlay.youtubeVideoId === 'string' && data.chatOverlay.youtubeVideoId.trim()) {
          liveState.chatOverlay.youtubeVideoId = data.chatOverlay.youtubeVideoId.trim();
        }
      }
      if (data.eventCountdown && typeof data.eventCountdown === 'object') {
        if (typeof data.eventCountdown.enabled === 'boolean') {
          liveState.eventCountdown.enabled = data.eventCountdown.enabled;
        }
        if (typeof data.eventCountdown.title === 'string') {
          liveState.eventCountdown.title = data.eventCountdown.title;
        }
        if (typeof data.eventCountdown.description === 'string') {
          liveState.eventCountdown.description = data.eventCountdown.description;
        }
        if (typeof data.eventCountdown.image === 'string') {
          liveState.eventCountdown.image = data.eventCountdown.image;
        }
        if (typeof data.eventCountdown.targetDate === 'string') {
          liveState.eventCountdown.targetDate = data.eventCountdown.targetDate;
        }
        if (typeof data.eventCountdown.targetTime === 'string') {
          liveState.eventCountdown.targetTime = data.eventCountdown.targetTime;
        }
        if (typeof data.eventCountdown.targetTimestamp === 'number' || data.eventCountdown.targetTimestamp === null) {
          liveState.eventCountdown.targetTimestamp = data.eventCountdown.targetTimestamp;
        }
        if (Array.isArray(data.eventCountdown.events)) {
          liveState.eventCountdown.events = data.eventCountdown.events;
        }
        if (typeof data.eventCountdown.updatedAt === 'number' || data.eventCountdown.updatedAt === null) {
          liveState.eventCountdown.updatedAt = data.eventCountdown.updatedAt;
        }
        syncEventCountdownRootFromEvents();
      }
      if (data.quiz && typeof data.quiz === 'object') {
        if (typeof data.quiz.isVisible === 'boolean') liveState.quiz.isVisible = data.quiz.isVisible;
        if (typeof data.quiz.questionId === 'string') liveState.quiz.questionId = data.quiz.questionId;
        if (data.quiz.section === 'anime' || data.quiz.section === 'juegos') liveState.quiz.section = data.quiz.section;
        if (typeof data.quiz.stage === 'string') liveState.quiz.stage = data.quiz.stage;
        if (typeof data.quiz.game === 'string') liveState.quiz.game = data.quiz.game;
        if (data.quiz.type === 'boolean' || data.quiz.type === 'multiple') liveState.quiz.type = data.quiz.type;
        if (typeof data.quiz.category === 'string') liveState.quiz.category = data.quiz.category;
        if (typeof data.quiz.question === 'string') liveState.quiz.question = data.quiz.question;
        if (typeof data.quiz.explanation === 'string') liveState.quiz.explanation = data.quiz.explanation;
        if (data.quiz.options && typeof data.quiz.options === 'object') {
          liveState.quiz.options = {
            A: typeof data.quiz.options.A === 'string' ? data.quiz.options.A : liveState.quiz.options.A,
            B: typeof data.quiz.options.B === 'string' ? data.quiz.options.B : liveState.quiz.options.B,
            C: typeof data.quiz.options.C === 'string' ? data.quiz.options.C : liveState.quiz.options.C,
            D: typeof data.quiz.options.D === 'string' ? data.quiz.options.D : liveState.quiz.options.D
          };
        }
        if (['A', 'B', 'C', 'D'].includes(data.quiz.correctOption)) {
          liveState.quiz.correctOption = data.quiz.correctOption;
        }
        if (['A', 'B', 'C', 'D'].includes(data.quiz.selectedOption) || data.quiz.selectedOption === null) {
          liveState.quiz.selectedOption = data.quiz.selectedOption;
        }
        if (typeof data.quiz.showCorrect === 'boolean') {
          liveState.quiz.showCorrect = data.quiz.showCorrect;
        }
      }
      if (data.quizGame && typeof data.quizGame === 'object') {
        if (typeof data.quizGame.enabled === 'boolean') liveState.quizGame.enabled = data.quizGame.enabled;
        if (typeof data.quizGame.showScoreboardOnObs === 'boolean') liveState.quizGame.showScoreboardOnObs = data.quizGame.showScoreboardOnObs;
        if (typeof data.quizGame.teamCount === 'number') {
          liveState.quizGame.teamCount = Math.max(2, Math.min(4, Math.round(data.quizGame.teamCount)));
        }
        if (typeof data.quizGame.maxPlayersPerTeam === 'number') {
          liveState.quizGame.maxPlayersPerTeam = Math.max(1, Math.min(8, Math.round(data.quizGame.maxPlayersPerTeam)));
        }
        if (typeof data.quizGame.pointsPerQuestion === 'number') {
          liveState.quizGame.pointsPerQuestion = Math.max(1, Math.min(100, Math.round(data.quizGame.pointsPerQuestion)));
        }
        if (typeof data.quizGame.targetScore === 'number') {
          liveState.quizGame.targetScore = Math.max(10, Math.min(1000, Math.round(data.quizGame.targetScore)));
        }
        if (typeof data.quizGame.turnDurationSec === 'number') {
          liveState.quizGame.turnDurationSec = Math.max(3, Math.min(60, Math.round(data.quizGame.turnDurationSec)));
        }
        if (data.quizGame.reboundMode === 'auto_next' || data.quizGame.reboundMode === 'open_buzzer') {
          liveState.quizGame.reboundMode = data.quizGame.reboundMode;
        }
        if (Array.isArray(data.quizGame.teams)) {
          liveState.quizGame.teams.forEach((defTeam, idx) => {
            const saved = data.quizGame.teams.find(t => t && t.id === defTeam.id) || data.quizGame.teams[idx];
            if (saved) {
              if (typeof saved.name === 'string' && saved.name.trim()) defTeam.name = saved.name.trim().slice(0, 32);
              if (typeof saved.color === 'string' && saved.color.trim()) defTeam.color = saved.color.trim();
              if (typeof saved.score === 'number' && !isNaN(saved.score)) defTeam.score = Math.max(0, Math.round(saved.score));
            }
          });
        }
        if (typeof data.quizGame.winnerTeamId === 'string' || data.quizGame.winnerTeamId === null) {
          liveState.quizGame.winnerTeamId = data.quizGame.winnerTeamId;
        }
        if (Array.isArray(data.quizGame.playedQuestionIds)) {
          liveState.quizGame.playedQuestionIds = data.quizGame.playedQuestionIds.filter(id => typeof id === 'string').slice(-300);
        }
      }
      if (data.music && typeof data.music === 'object') {
        if (typeof data.music.activePlaylistId === 'string' && data.music.activePlaylistId) {
          liveState.music.activePlaylistId = data.music.activePlaylistId;
        }
        if (typeof data.music.currentTrackId === 'string' || data.music.currentTrackId === null) {
          liveState.music.currentTrackId = data.music.currentTrackId;
        }
        if (data.music.currentTrack && typeof data.music.currentTrack === 'object') {
          liveState.music.currentTrack = data.music.currentTrack;
        }
        if (typeof data.music.volume === 'number') {
          liveState.music.volume = Math.max(0, Math.min(100, data.music.volume));
        }
        if (typeof data.music.isMuted === 'boolean') {
          liveState.music.isMuted = data.music.isMuted;
        }
        if (typeof data.music.autoplay === 'boolean') {
          liveState.music.autoplay = data.music.autoplay;
        }
        if (typeof data.music.shuffle === 'boolean') {
          liveState.music.shuffle = data.music.shuffle;
        }
        if (['playlist', 'one', 'off'].includes(data.music.loopMode)) {
          liveState.music.loopMode = data.music.loopMode;
        }
        if (typeof data.music.showNotificationOnChange === 'boolean') {
          liveState.music.showNotificationOnChange = data.music.showNotificationOnChange;
        }
        if (typeof data.music.notificationDurationSec === 'number') {
          liveState.music.notificationDurationSec = data.music.notificationDurationSec;
        }
        if (typeof data.music.loadingSceneMiniHud === 'boolean') {
          liveState.music.loadingSceneMiniHud = data.music.loadingSceneMiniHud;
        }
      }
      return data;
    }
  } catch (err) {
    console.error('Error al cargar settings:', err);
  }
  return {};
}

function getSettingsPayload() {
  return {
    scale: liveState.scale,
    defaultAutoHide: liveState.defaultAutoHide,
    masterMuted: !!liveState.masterMuted,
    queue: {
      leftId: liveState.queue.left ? liveState.queue.left.id : null,
      rightId: liveState.queue.right ? liveState.queue.right.id : null
    },
    topHud: {
      isVisible: liveState.topHud.isVisible,
      customText: liveState.topHud.customText,
      spectrumEnabled: liveState.topHud.spectrumEnabled !== false
    },
    chatOverlay: {
      ttsEnabled: liveState.chatOverlay.ttsEnabled,
      commandPrefix: liveState.chatOverlay.commandPrefix,
      ttsStyle: liveState.chatOverlay.ttsStyle || 'equipo',
      ttsRate: liveState.chatOverlay.ttsRate || 0.93,
      ttsPitch: liveState.chatOverlay.ttsPitch || 0.82,
      ttsVoiceName: liveState.chatOverlay.ttsVoiceName || '',
      youtubeUrl: liveState.chatOverlay.youtubeUrl || 'https://studio.youtube.com/live_chat?is_popout=1&v=V1DwAjQteUM',
      youtubeVideoId: liveState.chatOverlay.youtubeVideoId || 'V1DwAjQteUM'
    },
    eventCountdown: {
      enabled: !!liveState.eventCountdown.enabled,
      title: liveState.eventCountdown.title || '',
      description: liveState.eventCountdown.description || '',
      image: liveState.eventCountdown.image || '',
      targetDate: liveState.eventCountdown.targetDate || '',
      targetTime: liveState.eventCountdown.targetTime || '',
      targetTimestamp: liveState.eventCountdown.targetTimestamp || null,
      events: Array.isArray(liveState.eventCountdown.events) ? liveState.eventCountdown.events : [],
      updatedAt: liveState.eventCountdown.updatedAt || null
    },
    quiz: {
      isVisible: !!liveState.quiz.isVisible,
      questionId: liveState.quiz.questionId || null,
      section: liveState.quiz.section === 'juegos' ? 'juegos' : 'anime',
      stage: liveState.quiz.stage || 'etapa1',
      game: liveState.quiz.game || '',
      type: liveState.quiz.type === 'boolean' ? 'boolean' : 'multiple',
      category: liveState.quiz.category || '¿QUIÉN QUIERE SER MILLONARIO? • BIRRAVERDE',
      question: liveState.quiz.question || '',
      options: {
        A: (liveState.quiz.options && liveState.quiz.options.A) || '',
        B: (liveState.quiz.options && liveState.quiz.options.B) || '',
        C: (liveState.quiz.options && liveState.quiz.options.C) || '',
        D: (liveState.quiz.options && liveState.quiz.options.D) || ''
      },
      correctOption: ['A', 'B', 'C', 'D'].includes(liveState.quiz.correctOption) ? liveState.quiz.correctOption : 'A',
      selectedOption: ['A', 'B', 'C', 'D'].includes(liveState.quiz.selectedOption) ? liveState.quiz.selectedOption : null,
      explanation: liveState.quiz.explanation || '',
      showCorrect: !!liveState.quiz.showCorrect,
      shownAt: liveState.quiz.shownAt || null,
      updatedAt: liveState.quiz.updatedAt || null
    },
    quizGame: {
      enabled: !!liveState.quizGame.enabled,
      showScoreboardOnObs: liveState.quizGame.showScoreboardOnObs !== false,
      teamCount: Math.max(2, Math.min(4, liveState.quizGame.teamCount || 2)),
      maxPlayersPerTeam: Math.max(1, Math.min(8, liveState.quizGame.maxPlayersPerTeam || 4)),
      pointsPerQuestion: Math.max(1, liveState.quizGame.pointsPerQuestion || 10),
      targetScore: Math.max(10, liveState.quizGame.targetScore || 100),
      turnDurationSec: Math.max(3, liveState.quizGame.turnDurationSec || 10),
      reboundMode: liveState.quizGame.reboundMode === 'open_buzzer' ? 'open_buzzer' : 'auto_next',
      winnerTeamId: liveState.quizGame.winnerTeamId || null,
      playedQuestionIds: Array.isArray(liveState.quizGame.playedQuestionIds) ? liveState.quizGame.playedQuestionIds : [],
      teams: liveState.quizGame.teams.map(t => ({
        id: t.id,
        name: t.name,
        color: t.color,
        score: t.score || 0
      }))
    },
    music: {
      activePlaylistId: liveState.music.activePlaylistId || 'playlist-default',
      currentTrackId: liveState.music.currentTrackId || null,
      currentTrack: liveState.music.currentTrack || null,
      volume: typeof liveState.music.volume === 'number' ? liveState.music.volume : 75,
      isMuted: !!liveState.music.isMuted,
      autoplay: liveState.music.autoplay !== false,
      shuffle: !!liveState.music.shuffle,
      loopMode: ['playlist', 'one', 'off'].includes(liveState.music.loopMode) ? liveState.music.loopMode : 'playlist',
      showNotificationOnChange: liveState.music.showNotificationOnChange !== false,
      notificationDurationSec: typeof liveState.music.notificationDurationSec === 'number' ? liveState.music.notificationDurationSec : 8,
      loadingSceneMiniHud: liveState.music.loadingSceneMiniHud !== false,
      updatedAt: liveState.music.updatedAt || null
    }
  };
}

function saveSettings(persistDb = true) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const payload = getSettingsPayload();
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(payload, null, 2), 'utf-8');
    if (persistDb) {
      saveToDb('settings', payload);
    }
    return true;
  } catch (err) {
    console.error('Error al guardar settings:', err);
    return false;
  }
}

// Cargar y guardar combates (La Velada del Caos)
function loadFights() {
  try {
    if (fs.existsSync(FIGHTS_FILE)) {
      const data = fs.readFileSync(FIGHTS_FILE, 'utf-8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.error('Error al cargar combates:', err);
  }
  return [];
}

function saveFights(fightsList, persistDb = true) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(FIGHTS_FILE, JSON.stringify(fightsList, null, 2), 'utf-8');
    if (persistDb) {
      saveToDb('fights', fightsList);
    }
    return true;
  } catch (err) {
    console.error('Error al guardar combates:', err);
    return false;
  }
}

// Configuración y gestión de Multicam / Videollamadas
let multicamSettings = {
  activeScene: 'pip-corner-tr', // 'grid' | 'pip-corner-tr' | 'pip-corner-br' | 'pip-corner-tl' | 'pip-corner-bl' | 'pip-bottom-bar'
  showLabels: true,
  audioMutedOverall: false,
  aspectRatio: '16/9', // '16/9' | '4/3' | '1/1'
  borderGlow: true,
  streamBackgroundMode: true,
  camScale: 1.0, // Escala de cámaras (0.5 a 1.5)
  scale: 100, // porcentaje de escala visual
  maxVisibleCams: 6
};

function loadMulticamSettings() {
  try {
    if (fs.existsSync(MULTICAM_FILE)) {
      const data = JSON.parse(fs.readFileSync(MULTICAM_FILE, 'utf-8'));
      multicamSettings = { ...multicamSettings, ...data };
      return multicamSettings;
    }
  } catch (err) {
    console.error('Error al cargar multicam settings:', err);
  }
  return multicamSettings;
}

function saveMulticamSettings(persistDb = true) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(MULTICAM_FILE, JSON.stringify(multicamSettings, null, 2), 'utf-8');
    if (persistDb) {
      saveToDb('multicam', multicamSettings);
    }
    return true;
  } catch (err) {
    console.error('Error al guardar multicam settings:', err);
    return false;
  }
}

// Memoria volátil de participantes y sala de espera por sala de videollamada
let multicamRooms = {
  main: {
    peers: {},
    waiting: {}
  }
};

// Conjunto de peerIds ya aprobados por el Host en la sesión actual (para reconexiones transparentes)
const approvedPeerIds = new Set();

function getRoomPeers(roomId) {
  if (!multicamRooms[roomId]) {
    multicamRooms[roomId] = { peers: {}, waiting: {} };
  }
  return Object.values(multicamRooms[roomId].peers).map(peer => ({
    ...peer,
    isStreamMuted: !!(peer.isStreamMuted || liveState.masterMuted)
  }));
}

// Timers de anuncio TTS para solicitudes de ingreso (evita objetos Timeout dentro de waitingPeer)
const waitingTtsTimers = new Map();

function getWaitingPeers(roomId) {
  if (!multicamRooms[roomId]) {
    multicamRooms[roomId] = { peers: {}, waiting: {} };
  }
  if (!multicamRooms[roomId].waiting) {
    multicamRooms[roomId].waiting = {};
  }
  // Solo enviar a las notificaciones de Escenas los usuarios cuyo anuncio TTS ya terminó de hablar
  return Object.values(multicamRooms[roomId].waiting).filter(p => p.ttsAnnounced !== false);
}

function completeJoinRequestTts(roomId = 'main', peerId) {
  if (!peerId || !multicamRooms[roomId] || !multicamRooms[roomId].waiting) return;
  const timerKey = `${roomId}:${peerId}`;
  if (waitingTtsTimers.has(timerKey)) {
    clearTimeout(waitingTtsTimers.get(timerKey));
    waitingTtsTimers.delete(timerKey);
  }
  const waitingPeer = multicamRooms[roomId].waiting[peerId];
  if (!waitingPeer || waitingPeer.ttsAnnounced) return;

  waitingPeer.ttsAnnounced = true;
  io.emit('multicam-join-request-tts-ended', { roomId, peerId });
  io.emit('multicam-waiting-updated', { roomId, waiting: getWaitingPeers(roomId) });
  io.emit('multicam-join-request-alert', waitingPeer);
}

// Búsqueda de IP real del cliente (con soporte para proxies de Railway/Cloudflare)
function getClientIp(socket) {
  const forwarded = socket.handshake.headers['x-forwarded-for'];
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  return socket.handshake.address || (socket.conn && socket.conn.remoteAddress) || '127.0.0.1';
}

let bannedIps = new Set();

function loadBannedIps() {
  try {
    if (fs.existsSync(BANNED_IPS_FILE)) {
      const list = JSON.parse(fs.readFileSync(BANNED_IPS_FILE, 'utf-8'));
      if (Array.isArray(list)) bannedIps = new Set(list);
    }
  } catch (err) {
    console.error('Error al cargar banned_ips:', err);
  }
  return bannedIps;
}

function saveBannedIps(persistDb = true) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const list = Array.from(bannedIps);
    fs.writeFileSync(BANNED_IPS_FILE, JSON.stringify(list, null, 2), 'utf-8');
    if (persistDb) {
      saveToDb('banned_ips', list);
    }
    return true;
  } catch (err) {
    console.error('Error al guardar banned_ips:', err);
    return false;
  }
}

// Gestión y persistencia de Usuarios (Base de datos SQL + JSON local)
function loadUsers() {
  try {
    if (fs.existsSync(USERS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(USERS_FILE, 'utf-8'));
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.error('Error al cargar usuarios:', err);
  }
  return [];
}

async function syncUsersTableInDb(usersList) {
  if (!dbPool || !isDbReady || !Array.isArray(usersList)) return;
  try {
    for (const u of usersList) {
      await dbPool.query(
        `INSERT INTO app_users (id, username, display_name, level, password_hash, updated_at)
         VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
         ON CONFLICT (id) DO UPDATE
         SET username = EXCLUDED.username,
             display_name = EXCLUDED.display_name,
             level = EXCLUDED.level,
             password_hash = EXCLUDED.password_hash,
             updated_at = CURRENT_TIMESTAMP`,
        [u.id, u.username, u.displayName || u.username, u.level || 'mods', u.passwordHash]
      );
    }
  } catch (err) {
    console.error('Error sincronizando tabla app_users en PostgreSQL:', err.message);
  }
}

function saveUsers(usersList, persistDb = true) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(USERS_FILE, JSON.stringify(usersList, null, 2), 'utf-8');
    if (persistDb) {
      saveToDb('users', usersList);
      syncUsersTableInDb(usersList);
    }
    return true;
  } catch (err) {
    console.error('Error al guardar usuarios:', err);
    return false;
  }
}

// Gestión y persistencia del Chat Interno entre Admin (Nivel 1) y MODS
let modsChatHistory = [];

function loadModsChat() {
  try {
    if (fs.existsSync(MODS_CHAT_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(MODS_CHAT_FILE, 'utf-8'));
      if (Array.isArray(parsed)) {
        return parsed.slice(-200);
      }
    }
  } catch (err) {
    console.error('Error al cargar mods_chat:', err);
  }
  return [];
}

function saveModsChat(chatList, persistDb = true) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const trimmed = Array.isArray(chatList) ? chatList.slice(-200) : [];
    fs.writeFileSync(MODS_CHAT_FILE, JSON.stringify(trimmed, null, 2), 'utf-8');
    if (persistDb) {
      saveToDb('mods_chat', trimmed);
    }
    return true;
  } catch (err) {
    console.error('Error al guardar mods_chat:', err);
    return false;
  }
}

// Gestión y persistencia del Banco de Preguntas (Estilo ¿Quién Quiere Ser Millonario?)
const DEFAULT_OFFICIAL_QUESTIONS = [
  {
    id: 'etapa1-q1',
    stage: 'etapa1',
    type: 'multiple',
    category: 'ETAPA 1 • SELECCIÓN MÚLTIPLE (PREGUNTA 1 DE 10)',
    question: '¿Cuántas puertas abre Rock Lee en su enfrentamiento contra Gaara en Naruto clásico?',
    options: { A: 'Tres puertas', B: 'Cuatro puertas', C: 'Cinco puertas', D: 'Seis puertas' },
    correctOption: 'C',
    explanation: 'Rock Lee llega hasta la quinta de las ocho puertas internas para ejecutar el Loto Inverso. Esto ocurre durante el episodio 50 de Naruto clásico.'
  },
  {
    id: 'etapa1-q2',
    stage: 'etapa1',
    type: 'multiple',
    category: 'ETAPA 1 • SELECCIÓN MÚLTIPLE (PREGUNTA 2 DE 10)',
    question: '¿Cómo se llama el plato de ramen favorito de Naruto en Ichiraku?',
    options: { A: 'Shoyu Ramen', B: 'Miso Chashu Ramen', C: 'Tonkotsu Ramen', D: 'Shio Ramen' },
    correctOption: 'B',
    explanation: 'Su pedido favorito es un ramen de miso con abundante cerdo asado (chashu). En el episodio 497 de Shippuden se menciona como su plato favorito del menú de Ichiraku.'
  },
  {
    id: 'etapa1-q3',
    stage: 'etapa1',
    type: 'multiple',
    category: 'ETAPA 1 • SELECCIÓN MÚLTIPLE (PREGUNTA 3 DE 10)',
    question: '¿Cómo se llama la persona que intenta matar a Gaara cuando era niño por última vez, antes de que Gaara cambie radicalmente su mentalidad?',
    options: { A: 'Rasa', B: 'Yashamaru', C: 'Karura', D: 'Temari' },
    correctOption: 'B',
    explanation: 'Yashamaru era el tío materno de Gaara. Por órdenes del Cuarto Kazekage, intentó asesinarlo y le reveló que su madre supuestamente lo había odiado. Este acontecimiento marcó profundamente la infancia de Gaara.'
  },
  {
    id: 'etapa1-q4',
    stage: 'etapa1',
    type: 'multiple',
    category: 'ETAPA 1 • SELECCIÓN MÚLTIPLE (PREGUNTA 4 DE 10)',
    question: '¿Quién es el contrincante de Sasuke Uchiha durante los preliminares del Examen Chūnin?',
    options: { A: 'Dosu Kinuta', B: 'Zaku Abumi', C: 'Yoroi Akadō', D: 'Kankurō' },
    correctOption: 'C',
    explanation: 'Sasuke se enfrenta a Yoroi Akadō, un ninja infiltrado de la Aldea del Sonido que utiliza una habilidad para absorber el chakra de sus adversarios. Dosu y Zaku también pertenecen al grupo del Sonido, pero no son sus contrincantes en ese combate.'
  },
  {
    id: 'etapa1-q5',
    stage: 'etapa1',
    type: 'multiple',
    category: 'ETAPA 1 • SELECCIÓN MÚLTIPLE (PREGUNTA 5 DE 10)',
    question: '¿Cuántas veces se enfrentan Naruto y Sasuke directamente en combate a lo largo de Naruto clásico y Naruto Shippuden?',
    options: { A: 'Tres veces', B: 'Cuatro veces', C: 'Cinco veces', D: 'Siete veces' },
    correctOption: 'C',
    explanation: 'Contando sus cinco principales enfrentamientos directos: 1) Azotea del hospital (Naruto clásico), 2) Valle del Fin (Naruto clásico), 3) Reencuentro en el escondite de Orochimaru (Shippuden), 4) Enfrentamiento posterior a la Cumbre de los Cinco Kage (Shippuden), 5) Batalla final en el Valle del Fin (Shippuden).'
  },
  {
    id: 'etapa1-q6',
    stage: 'etapa1',
    type: 'multiple',
    category: 'ETAPA 1 • SELECCIÓN MÚLTIPLE (PREGUNTA 6 DE 10)',
    question: '¿Cómo se llama el Cuarto Raikage, hermano no consanguíneo de Killer B?',
    options: { A: 'Darui', B: 'A', C: 'C', D: 'Yugito Nii' },
    correctOption: 'B',
    explanation: 'Su nombre es A. Es el Cuarto Raikage de Kumogakure y hermano adoptivo de Killer B; ambos fueron elegidos para formar el dúo conocido como los hermanos A y B.'
  },
  {
    id: 'etapa1-q7',
    stage: 'etapa1',
    type: 'multiple',
    category: 'ETAPA 1 • SELECCIÓN MÚLTIPLE (PREGUNTA 7 DE 10)',
    question: '¿Cuál de las cinco grandes aldeas ninja es considerada la más pequeña y aislada?',
    options: {
      A: 'Aldea Oculta de la Arena (Sunagakure)',
      B: 'Aldea Oculta de la Niebla (Kirigakure)',
      C: 'Aldea Oculta de la Roca (Iwagakure)',
      D: 'Aldea Oculta de las Nubes (Kumogakure)'
    },
    correctOption: 'B',
    explanation: 'Kirigakure (Aldea Oculta de la Niebla) está ubicada en el País del Agua, un territorio insular caracterizado por su aislamiento geográfico.'
  },
  {
    id: 'etapa1-q8',
    stage: 'etapa1',
    type: 'multiple',
    category: 'ETAPA 1 • SELECCIÓN MÚLTIPLE (PREGUNTA 8 DE 10)',
    question: '¿Cuántas transformaciones diferentes presenta Naruto a lo largo de Naruto clásico y Naruto Shippuden?',
    options: { A: '8', B: '10', C: '13', D: '15' },
    correctOption: 'C',
    explanation: 'Para llegar a 13 contamos las principales etapas de transformación: las manifestaciones del chakra del Nueve Colas, sus diferentes niveles de liberación, el Modo Sabio, el Modo Chakra del Nueve Colas, el Modo Kurama y el Modo Sabio de los Seis Caminos, entre otras variantes.'
  },
  {
    id: 'etapa1-q9',
    stage: 'etapa1',
    type: 'multiple',
    category: 'ETAPA 1 • SELECCIÓN MÚLTIPLE (PREGUNTA 9 DE 10)',
    question: 'En el mensaje cifrado que Jiraiya dejó escrito en la espalda de Fukasaku, Naruto reconoce que uno de los números es en realidad una letra por la forma de escribir de su maestro. ¿Cuál es ese número?',
    options: { A: '9', B: '7', C: '6', D: '4' },
    correctOption: 'A',
    explanation: 'Naruto reconoce que el símbolo que todos interpretaban como el número 9 era en realidad el carácter japonés katakana タ (Ta), escrito con la particular caligrafía de Jiraiya. Esa pista permite descifrar el mensaje utilizando sus novelas Icha Icha.'
  },
  {
    id: 'etapa1-q10',
    stage: 'etapa1',
    type: 'multiple',
    category: 'ETAPA 1 • SELECCIÓN MÚLTIPLE (PREGUNTA 10 DE 10)',
    question: '¿Cuál fue la primera vez que Jiraiya estuvo cerca de morir, antes de enfrentarse a Naruto en su transformación de cuatro colas?',
    options: {
      A: 'Durante su enfrentamiento contra Orochimaru.',
      B: 'Cuando Tsunade lo descubrió espiando en los baños termales.',
      C: 'Durante una misión contra la Aldea de la Lluvia.',
      D: 'Durante su enfrentamiento contra Hanzo.'
    },
    correctOption: 'B',
    explanation: 'Tsunade lo sorprendió espiando a unas mujeres mientras se bañaban y lo golpeó brutalmente, rompiéndole seis costillas, ambos brazos y provocándole daños en varios órganos internos (Episodio 53 de Naruto Shippuden).'
  },
  {
    id: 'etapa2-q1',
    stage: 'etapa2',
    type: 'boolean',
    category: 'ETAPA 2 • VERDADERO O FALSO (PREGUNTA 1 DE 10)',
    question: 'El Primer Hokage era soltero.',
    options: { A: 'VERDADERO', B: 'FALSO', C: '', D: '' },
    correctOption: 'B',
    explanation: 'FALSO: Hashirama Senju estaba casado con Mito Uzumaki, perteneciente al clan Uzumaki. Juntos establecieron un vínculo importante entre ambos clanes.'
  },
  {
    id: 'etapa2-q2',
    stage: 'etapa2',
    type: 'boolean',
    category: 'ETAPA 2 • VERDADERO O FALSO (PREGUNTA 2 DE 10)',
    question: 'A lo largo de la historia de Naruto y Naruto Shippuden existieron en total siete Hokages.',
    options: { A: 'VERDADERO', B: 'FALSO', C: '', D: '' },
    correctOption: 'A',
    explanation: 'VERDADERO: Los siete Hokages de Konoha, en orden, son: 1. Hashirama Senju, 2. Tobirama Senju, 3. Hiruzen Sarutobi, 4. Minato Namikaze, 5. Tsunade, 6. Kakashi Hatake y 7. Naruto Uzumaki. Danzō fue candidato al puesto de Sexto Hokage, pero no llegó a ser reconocido como Hokage oficial.'
  },
  {
    id: 'etapa2-q3',
    stage: 'etapa2',
    type: 'boolean',
    category: 'ETAPA 2 • VERDADERO O FALSO (PREGUNTA 3 DE 10)',
    question: 'El Segundo Hokage fue quien creó el Examen Chūnin como una forma de fortalecer las relaciones entre las aldeas ninja.',
    options: { A: 'VERDADERO', B: 'FALSO', C: '', D: '' },
    correctOption: 'A',
    explanation: 'VERDADERO: Tobirama Senju impulsó el sistema de exámenes conjuntos entre aldeas, que también funcionaba como una demostración de poder militar y político.'
  },
  {
    id: 'etapa2-q4',
    stage: 'etapa2',
    type: 'boolean',
    category: 'ETAPA 2 • VERDADERO O FALSO (PREGUNTA 4 DE 10)',
    question: 'Durante la Cuarta Gran Guerra Ninja, Kabuto no consiguió revivir a Jiraiya mediante el Edo Tensei porque su cuerpo se encontraba en las profundidades del océano, fuera de su alcance.',
    options: { A: 'VERDADERO', B: 'FALSO', C: '', D: '' },
    correctOption: 'A',
    explanation: 'VERDADERO: Kabuto no pudo recuperar el cuerpo de Jiraiya porque se encontraba en las profundidades del océano, fuera de su alcance.'
  },
  {
    id: 'etapa2-q5',
    stage: 'etapa2',
    type: 'boolean',
    category: 'ETAPA 2 • VERDADERO O FALSO (PREGUNTA 5 DE 10)',
    question: 'Durante la batalla contra Hidan y Kakuzu, Kakashi consigue destruir uno de los corazones de Kakuzu utilizando el Raikiri.',
    options: { A: 'VERDADERO', B: 'FALSO', C: '', D: '' },
    correctOption: 'A',
    explanation: 'VERDADERO: Kakashi destruye uno de los corazones de Kakuzu durante el enfrentamiento, aunque no consigue eliminarlo definitivamente.'
  },
  {
    id: 'etapa2-q6',
    stage: 'etapa2',
    type: 'boolean',
    category: 'ETAPA 2 • VERDADERO O FALSO (PREGUNTA 6 DE 10)',
    question: 'El Tercer Kazekage fue asesinado por Orochimaru y posteriormente convertido en una marioneta por Sasori.',
    options: { A: 'VERDADERO', B: 'FALSO', C: '', D: '' },
    correctOption: 'B',
    explanation: 'FALSO: Fue Sasori quien asesinó al Tercer Kazekage y convirtió su cuerpo en una marioneta humana. Orochimaru no fue responsable de su desaparición.'
  },
  {
    id: 'etapa2-q7',
    stage: 'etapa2',
    type: 'boolean',
    category: 'ETAPA 2 • VERDADERO O FALSO (PREGUNTA 7 DE 10)',
    question: 'Yahiko fue el fundador original de Akatsuki, antes de que Nagato asumiera el liderazgo de la organización.',
    options: { A: 'VERDADERO', B: 'FALSO', C: '', D: '' },
    correctOption: 'A',
    explanation: 'VERDADERO: Yahiko reunió a los primeros integrantes de Akatsuki con la intención de conseguir la paz en el País de la Lluvia. Después de su muerte, Nagato tomó otro rumbo y transformó la organización.'
  },
  {
    id: 'etapa2-q8',
    stage: 'etapa2',
    type: 'boolean',
    category: 'ETAPA 2 • VERDADERO O FALSO (PREGUNTA 8 DE 10)',
    question: 'Neji murió durante la Cuarta Gran Guerra Ninja intentando proteger únicamente a Naruto de los ataques del Diez Colas.',
    options: { A: 'VERDADERO', B: 'FALSO', C: '', D: '' },
    correctOption: 'B',
    explanation: 'FALSO: Neji intervino para proteger tanto a Naruto como a Hinata. Recibió los ataques destinados a ambos y murió por las heridas.'
  },
  {
    id: 'etapa2-q9',
    stage: 'etapa2',
    type: 'boolean',
    category: 'ETAPA 2 • VERDADERO O FALSO (PREGUNTA 9 DE 10)',
    question: 'Danzo tenía diez Sharingan implantados en su brazo derecho, además de modificaciones realizadas con células del Primer Hokage.',
    options: { A: 'VERDADERO', B: 'FALSO', C: '', D: '' },
    correctOption: 'A',
    explanation: 'VERDADERO: Su brazo fue modificado con diez ojos Sharingan y células de Hashirama Senju. Estas modificaciones le permitían utilizar habilidades extraordinarias, aunque consumían una enorme cantidad de chakra.'
  },
  {
    id: 'etapa2-q10',
    stage: 'etapa2',
    type: 'boolean',
    category: 'ETAPA 2 • VERDADERO O FALSO (PREGUNTA 10 DE 10)',
    question: 'Durante la Cuarta Gran Guerra Ninja, cuando Kabuto reencarnó a los antiguos miembros de Akatsuki, Nagato conservó el control de sus movimientos y pudo decidir por voluntad propia a quién atacar.',
    options: { A: 'VERDADERO', B: 'FALSO', C: '', D: '' },
    correctOption: 'B',
    explanation: 'FALSO: Nagato estaba bajo el control de la técnica de reencarnación impura de Kabuto. Aunque conservaba su conciencia y podía hablar, no controlaba libremente sus acciones.'
  },
  {
    id: 'etapa3-q1',
    stage: 'etapa3',
    type: 'boolean',
    category: 'ETAPA 3 • ¿NARUTO O FILÓSOFO? (FRASE 1 DE 10)',
    question: '¿Quién dijo la frase: «Es mejor cambiar de opinión que persistir en una equivocada»?',
    options: { A: 'NARUTO', B: 'FILÓSOFO', C: '', D: '' },
    correctOption: 'B',
    explanation: 'FILÓSOFO — Autor: Sócrates (en el diálogo Teeteto, de Platón).'
  },
  {
    id: 'etapa3-q2',
    stage: 'etapa3',
    type: 'boolean',
    category: 'ETAPA 3 • ¿NARUTO O FILÓSOFO? (FRASE 2 DE 10)',
    question: '¿Quién dijo la frase: «Quienes no conocen el verdadero dolor nunca podrán comprender la verdadera paz»?',
    options: { A: 'NARUTO', B: 'FILÓSOFO', C: '', D: '' },
    correctOption: 'A',
    explanation: 'NARUTO — Autor: Nagato (Pain), en Naruto Shippuden.'
  },
  {
    id: 'etapa3-q3',
    stage: 'etapa3',
    type: 'boolean',
    category: 'ETAPA 3 • ¿NARUTO O FILÓSOFO? (FRASE 3 DE 10)',
    question: '¿Quién dijo la frase: «Todos los hombres desean por naturaleza saber»?',
    options: { A: 'NARUTO', B: 'FILÓSOFO', C: '', D: '' },
    correctOption: 'B',
    explanation: 'FILÓSOFO — Autor: Aristóteles, en el inicio de su obra Metafísica.'
  },
  {
    id: 'etapa3-q4',
    stage: 'etapa3',
    type: 'boolean',
    category: 'ETAPA 3 • ¿NARUTO O FILÓSOFO? (FRASE 4 DE 10)',
    question: '¿Quién dijo la frase: «Cuando alguien protege algo verdaderamente importante, puede volverse tan fuerte como necesita ser»?',
    options: { A: 'NARUTO', B: 'FILÓSOFO', C: '', D: '' },
    correctOption: 'A',
    explanation: 'NARUTO — Autor: Haku, en Naruto clásico.'
  },
  {
    id: 'etapa3-q5',
    stage: 'etapa3',
    type: 'boolean',
    category: 'ETAPA 3 • ¿NARUTO O FILÓSOFO? (FRASE 5 DE 10)',
    question: '¿Quién dijo la frase: «Despierta a la realidad: nada ocurre jamás como uno lo planea en este mundo»?',
    options: { A: 'NARUTO', B: 'FILÓSOFO', C: '', D: '' },
    correctOption: 'A',
    explanation: 'NARUTO — Autor: Madara Uchiha, en Naruto Shippuden.'
  },
  {
    id: 'etapa3-q6',
    stage: 'etapa3',
    type: 'boolean',
    category: 'ETAPA 3 • ¿NARUTO O FILÓSOFO? (FRASE 6 DE 10)',
    question: '¿Quién dijo la frase: «Sufrimos más a menudo en la imaginación que en la realidad»?',
    options: { A: 'NARUTO', B: 'FILÓSOFO', C: '', D: '' },
    correctOption: 'B',
    explanation: 'FILÓSOFO — Autor: Séneca, en Cartas a Lucilio.'
  },
  {
    id: 'etapa3-q7',
    stage: 'etapa3',
    type: 'boolean',
    category: 'ETAPA 3 • ¿NARUTO O FILÓSOFO? (FRASE 7 DE 10)',
    question: '¿Quién dijo la frase: «La gente se vuelve más fuerte porque tiene recuerdos que no puede olvidar»?',
    options: { A: 'NARUTO', B: 'FILÓSOFO', C: '', D: '' },
    correctOption: 'A',
    explanation: 'NARUTO — Autor: Tsunade, en Naruto Shippuden.'
  },
  {
    id: 'etapa3-q8',
    stage: 'etapa3',
    type: 'boolean',
    category: 'ETAPA 3 • ¿NARUTO O FILÓSOFO? (FRASE 8 DE 10)',
    question: '¿Quién dijo la frase: «Una vida sin examen no merece ser vivida»?',
    options: { A: 'NARUTO', B: 'FILÓSOFO', C: '', D: '' },
    correctOption: 'B',
    explanation: 'FILÓSOFO — Autor: Sócrates, según Platón en la Apología de Sócrates.'
  },
  {
    id: 'etapa3-q9',
    stage: 'etapa3',
    type: 'boolean',
    category: 'ETAPA 3 • ¿NARUTO O FILÓSOFO? (FRASE 9 DE 10)',
    question: '¿Quién dijo la frase: «Algunas cosas dependen de nosotros y otras no»?',
    options: { A: 'NARUTO', B: 'FILÓSOFO', C: '', D: '' },
    correctOption: 'B',
    explanation: 'FILÓSOFO — Autor: Epicteto, en el inicio de su obra Manual (Enquiridión).'
  },
  {
    id: 'etapa3-q10',
    stage: 'etapa3',
    type: 'boolean',
    category: 'ETAPA 3 • ¿NARUTO O FILÓSOFO? (FRASE 10 DE 10)',
    question: '¿Quién dijo la frase: «La vida de las personas no termina cuando mueren; termina cuando pierden la fe»?',
    options: { A: 'NARUTO', B: 'FILÓSOFO', C: '', D: '' },
    correctOption: 'A',
    explanation: 'NARUTO — Autor: Itachi Uchiha, en Naruto Shippuden.'
  }
];

function ensureOfficialQuestionsInList(list) {
  const cleanList = Array.isArray(list)
    ? list.filter(q => q && q.id !== 'quiz-default-1' && q.id !== 'quiz-default-2')
    : [];
  const existingMap = new Map();
  let addedOrUpdated = false;

  if (Array.isArray(list) && list.some(q => q && (q.id === 'quiz-default-1' || q.id === 'quiz-default-2'))) {
    addedOrUpdated = true;
  }

  // Asegurar que todas las preguntas existentes tengan su propiedad `section` ('anime' | 'juegos')
  const gameStagesSet = new Set(GAMES_CATALOG.map(g => g.id));
  cleanList.forEach(q => {
    if (!q.section) {
      q.section = (gameStagesSet.has(q.stage) || String(q.id || '').startsWith('juegos-')) ? 'juegos' : 'anime';
      addedOrUpdated = true;
    }
    existingMap.set(q.id, q);
  });

  // 1. Asegurar las 30 preguntas oficiales de ANIME (Etapas 1, 2 y 3)
  DEFAULT_OFFICIAL_QUESTIONS.forEach(defQ => {
    const withSection = { ...defQ, section: 'anime' };
    const existing = existingMap.get(defQ.id);
    if (!existing) {
      cleanList.push(withSection);
      existingMap.set(defQ.id, withSection);
      addedOrUpdated = true;
    } else if (defQ.stage === 'etapa3' && (existing.type !== 'boolean' || existing.options?.A !== 'NARUTO' || existing.options?.B !== 'FILÓSOFO' || existing.question !== defQ.question)) {
      const idx = cleanList.findIndex(item => item.id === defQ.id);
      if (idx !== -1) {
        cleanList[idx] = withSection;
        existingMap.set(defQ.id, withSection);
        addedOrUpdated = true;
      }
    } else if (existing.section !== 'anime') {
      existing.section = 'anime';
      addedOrUpdated = true;
    }
  });

  // 2. Asegurar las 150 preguntas oficiales de JUEGOS (Trivia Geek - 15 juegos x 10 preguntas)
  DEFAULT_GAMES_QUESTIONS.forEach(defG => {
    const existing = existingMap.get(defG.id);
    if (!existing) {
      const copy = { ...defG, options: { ...defG.options } };
      cleanList.push(copy);
      existingMap.set(defG.id, copy);
      addedOrUpdated = true;
    } else if (existing.section !== 'juegos' || !existing.game) {
      existing.section = 'juegos';
      existing.game = defG.game;
      addedOrUpdated = true;
    }
  });

  return { list: cleanList, changed: addedOrUpdated };
}

let questions = [];

function loadQuestions() {
  try {
    if (fs.existsSync(QUESTIONS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(QUESTIONS_FILE, 'utf-8'));
      if (Array.isArray(parsed) && parsed.length > 0) {
        const merged = ensureOfficialQuestionsInList(parsed);
        return merged.list;
      }
    }
  } catch (err) {
    console.error('Error al cargar questions:', err);
  }
  return ensureOfficialQuestionsInList([]).list;
}

// ============================================================
// MOTOR DE JUEGO ACTIVO POR EQUIPOS Y BOTÓN DE EMERGENCIA (BUZZER)
// Soporta 2 a 4 equipos de hasta 4 jugadores cada uno, 10s por turno,
// rebote al otro equipo si expira o falla, +10 pts por acierto, gana el primero en llegar a 100.
// ============================================================
let quizTurnTimeoutHandle = null;
let quizPendingActionTimer = null;

function clearQuizTurnTimer() {
  if (quizTurnTimeoutHandle) {
    clearTimeout(quizTurnTimeoutHandle);
    quizTurnTimeoutHandle = null;
  }
}

function clearQuizPendingActionTimer() {
  if (quizPendingActionTimer) {
    clearTimeout(quizPendingActionTimer);
    quizPendingActionTimer = null;
  }
}

function getActiveQuizTeams() {
  const count = Math.max(2, Math.min(4, liveState.quizGame.teamCount || 2));
  return liveState.quizGame.teams.slice(0, count);
}

function getQuizTeamById(teamId) {
  return getActiveQuizTeams().find(t => t.id === teamId) || null;
}

function emitQuizBuzzerEvent(evtPayload) {
  const eventObj = {
    id: `qe-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    ts: Date.now(),
    ...evtPayload
  };
  liveState.quizGame.lastEvent = eventObj;
  liveState.quizGame.updatedAt = Date.now();
  io.emit('quiz-buzzer-event', eventObj);
  io.emit('state-update', liveState);
}

function armQuizBuzzerForCurrentQuestion(options = {}) {
  clearQuizTurnTimer();
  clearQuizPendingActionTimer();
  const qg = liveState.quizGame;
  if (!qg.enabled || qg.winnerTeamId) return;
  qg.buzzerState = 'armed';
  qg.activeTurnTeamId = null;
  qg.buzzedByPlayer = null;
  qg.buzzedAt = null;
  qg.turnEndsAt = null;
  qg.pausedRemainingMs = null;
  qg.isReboundTurn = !!options.isRebound;
  if (!options.keepLockouts) {
    qg.lockedOutTeamIds = [];
    qg.buzzQueue = [];
    qg.wrongOptions = [];
    qg.correctAnswerMeta = null;
  }
  qg.roundWinnerTeamId = null;
  qg.updatedAt = Date.now();
  emitQuizBuzzerEvent({
    type: options.isRebound ? 'rebound_armed' : 'armed',
    message: options.isRebound
      ? '¡REBOTE ABIERTO! LOS DEMÁS EQUIPOS PUEDEN PRESIONAR EL BOTÓN'
      : '¡BOTÓN DE EMERGENCIA ACTIVO! ¡PRESIONEN PARA RESPONDER!'
  });
}

function startQuizTeamTurn(teamId, playerName, isRebound = false, customDurationMs = null) {
  clearQuizTurnTimer();
  clearQuizPendingActionTimer();
  const team = getQuizTeamById(teamId);
  if (!team) return false;

  const qg = liveState.quizGame;
  const durationMs = typeof customDurationMs === 'number' && customDurationMs > 200
    ? customDurationMs
    : (Math.max(3, qg.turnDurationSec || 10) * 1000);

  qg.buzzerState = 'answering';
  qg.activeTurnTeamId = team.id;
  qg.buzzedByPlayer = playerName || (isRebound ? 'Turno de Rebote' : team.name);
  qg.buzzedAt = Date.now();
  qg.turnEndsAt = Date.now() + durationMs;
  qg.pausedRemainingMs = null;
  qg.isReboundTurn = !!isRebound;
  qg.updatedAt = Date.now();

  emitQuizBuzzerEvent({
    type: isRebound ? 'rebound' : 'buzz',
    teamId: team.id,
    teamName: team.name,
    teamColor: team.color,
    playerName: qg.buzzedByPlayer,
    durationSec: Math.ceil(durationMs / 1000),
    message: isRebound
      ? `⚡ ¡TURNO DE REBOTE (${Math.ceil(durationMs / 1000)}s) PARA ${team.name}!`
      : `🚨 ¡${team.name} PRESIONÓ EL BOTÓN! (${qg.buzzedByPlayer})`
  });

  quizTurnTimeoutHandle = setTimeout(() => {
    quizTurnTimeoutHandle = null;
    if (liveState.quizGame.buzzerState === 'answering' && liveState.quizGame.activeTurnTeamId === team.id) {
      handleQuizTurnFailed(team.id, 'timeout');
    }
  }, durationMs);

  return true;
}

function handleQuizTurnFailed(teamId, reason = 'wrong', chosenOption = null, playerName = null) {
  clearQuizTurnTimer();
  clearQuizPendingActionTimer();
  const qg = liveState.quizGame;
  const failedTeam = getQuizTeamById(teamId);
  if (teamId && !qg.lockedOutTeamIds.includes(teamId)) {
    qg.lockedOutTeamIds.push(teamId);
  }

  if (chosenOption && ['A', 'B', 'C', 'D'].includes(chosenOption)) {
    if (!Array.isArray(qg.wrongOptions)) qg.wrongOptions = [];
    if (!qg.wrongOptions.some(w => w.option === chosenOption)) {
      qg.wrongOptions.push({
        option: chosenOption,
        teamId: failedTeam ? failedTeam.id : teamId,
        teamName: failedTeam ? failedTeam.name : 'EQUIPO',
        teamColor: failedTeam ? failedTeam.color : '#ef4444',
        playerName: playerName || qg.buzzedByPlayer || ''
      });
    }
  }

  const activeTeams = getActiveQuizTeams();
  const remainingTeams = activeTeams.filter(t => !qg.lockedOutTeamIds.includes(t.id));
  const currentQuestionId = liveState.quiz.questionId;

  // Caso 1: Ningún equipo acertó (todos fallaron o se les acabó el tiempo)
  // Mostrar las respuestas erróneas en ROJO y luego revelar automáticamente la correcta en VERDE
  if (remainingTeams.length === 0) {
    qg.buzzerState = 'expired';
    qg.activeTurnTeamId = null;
    qg.buzzedByPlayer = null;
    qg.turnEndsAt = null;
    qg.pausedRemainingMs = null;
    qg.updatedAt = Date.now();
    emitQuizBuzzerEvent({
      type: chosenOption ? 'answer_wrong' : 'all_expired',
      allFailed: true,
      option: chosenOption,
      teamId: failedTeam ? failedTeam.id : null,
      teamName: failedTeam ? failedTeam.name : '',
      teamColor: failedTeam ? failedTeam.color : '#ef4444',
      playerName: playerName || '',
      reason,
      message: chosenOption
        ? `❌ ${failedTeam ? failedTeam.name : 'EQUIPO'} FALLÓ (${chosenOption}) • REVELANDO RESPUESTA CORRECTA...`
        : '⏱️ ¡TIEMPO AGOTADO! NINGÚN EQUIPO ACERTÓ • REVELANDO RESPUESTA...'
    });

    // Luego de 1.8s mostrar automáticamente la respuesta correcta en verde manteniendo las erróneas en rojo
    quizPendingActionTimer = setTimeout(() => {
      quizPendingActionTimer = null;
      if (liveState.quiz.questionId === currentQuestionId && liveState.quiz.isVisible && !liveState.quiz.showCorrect) {
        liveState.quiz.showCorrect = true;
        liveState.quiz.updatedAt = Date.now();
        liveState.quizGame.buzzerState = 'resolved';
        liveState.quizGame.updatedAt = Date.now();
        saveSettings();
        emitQuizBuzzerEvent({
          type: 'auto_reveal',
          correctOption: liveState.quiz.correctOption,
          message: `✓ RESPUESTA CORRECTA: OPCIÓN ${liveState.quiz.correctOption}`
        });
        io.emit('quiz-correct-revealed', {
          correctOption: liveState.quiz.correctOption,
          selectedOption: liveState.quiz.selectedOption
        });
      }
    }, 1800);
    return;
  }

  // Caso 2: Aún quedan equipos disponibles ->
  // Prioridad 1: Siguiente equipo que presionó el botón más rápido (orden exacto de buzzQueue)
  // Prioridad 2: Si los demás equipos NO presionaron el botón, elegir ALEATORIAMENTE entre los restantes
  const proceedToNextTeam = () => {
    if (liveState.quiz.questionId !== currentQuestionId || !liveState.quiz.isVisible) return;
    const queue = Array.isArray(qg.buzzQueue) ? qg.buzzQueue : [];
    const nextQueuedIdx = queue.findIndex(entry =>
      entry && remainingTeams.some(rt => rt.id === entry.teamId)
    );

    if (nextQueuedIdx !== -1) {
      const nextEntry = queue[nextQueuedIdx];
      const rankNum = nextQueuedIdx + 1;
      const label = nextEntry.playerName
        ? `${rankNum}° en botón • ${nextEntry.playerName}`
        : `${rankNum}° en presionar`;
      startQuizTeamTurn(nextEntry.teamId, label, true);
      return;
    }

    if (remainingTeams.length === 1 || qg.reboundMode === 'auto_next') {
      const nextTeam = remainingTeams.length === 1
        ? remainingTeams[0]
        : remainingTeams[Math.floor(Math.random() * remainingTeams.length)];
      const label = remainingTeams.length === 1
        ? (reason === 'timeout' ? 'Tiempo agotado • Rebote' : 'Rebote (10s)')
        : 'Turno aleatorio (10s)';
      startQuizTeamTurn(nextTeam.id, label, true);
      return;
    }

    armQuizBuzzerForCurrentQuestion({ isRebound: true, keepLockouts: true });
  };

  if (chosenOption) {
    qg.buzzerState = 'transition';
    qg.activeTurnTeamId = null;
    qg.turnEndsAt = null;
    qg.pausedRemainingMs = null;
    qg.updatedAt = Date.now();
    emitQuizBuzzerEvent({
      type: 'answer_wrong',
      allFailed: false,
      option: chosenOption,
      teamId: failedTeam ? failedTeam.id : null,
      teamName: failedTeam ? failedTeam.name : '',
      teamColor: failedTeam ? failedTeam.color : '#ef4444',
      playerName: playerName || '',
      reason: 'wrong',
      message: `❌ ¡INCORRECTA! ${failedTeam ? failedTeam.name : ''} MARCÓ ${chosenOption} • TURNO AL OTRO EQUIPO`
    });
    quizPendingActionTimer = setTimeout(() => {
      quizPendingActionTimer = null;
      proceedToNextTeam();
    }, 1150);
  } else {
    proceedToNextTeam();
  }
}

function awardQuizPointsToTeam(teamId, chosenOption = null, playerName = null) {
  clearQuizTurnTimer();
  clearQuizPendingActionTimer();
  const qg = liveState.quizGame;
  const team = getQuizTeamById(teamId);
  if (!team) return null;

  const pts = Math.max(1, qg.pointsPerQuestion || 10);
  const opt = chosenOption || liveState.quiz.correctOption;
  team.score = (team.score || 0) + pts;
  qg.buzzerState = 'resolved';
  qg.roundWinnerTeamId = team.id;
  qg.activeTurnTeamId = team.id;
  qg.turnEndsAt = null;
  qg.pausedRemainingMs = null;
  qg.correctAnswerMeta = {
    option: opt,
    teamId: team.id,
    teamName: team.name,
    teamColor: team.color,
    playerName: playerName || qg.buzzedByPlayer || ''
  };

  // Revelar también la respuesta correcta en verde en el HUD de OBS
  liveState.quiz.selectedOption = opt;
  liveState.quiz.showCorrect = true;
  liveState.quiz.updatedAt = Date.now();

  const isChampion = team.score >= (qg.targetScore || 100);
  if (isChampion) {
    qg.winnerTeamId = team.id;
  }

  saveSettings();
  emitQuizBuzzerEvent({
    type: isChampion ? 'winner' : 'answer_correct',
    option: opt,
    teamId: team.id,
    teamName: team.name,
    teamColor: team.color,
    playerName: playerName || qg.buzzedByPlayer || '',
    pointsAwarded: pts,
    newScore: team.score,
    message: isChampion
      ? `🏆 ¡${team.name} ACERTÓ Y GANA EL JUEGO CON ${team.score} PTS!`
      : `✅ ¡CORRECTA (${opt})! +${pts} PTS PARA ${team.name} (${team.score}/${qg.targetScore})`
  });
  io.emit('quiz-correct-revealed', {
    correctOption: liveState.quiz.correctOption,
    selectedOption: liveState.quiz.selectedOption
  });
  return { team, isChampion };
}

function removePlayerFromAllQuizTeams(playerId) {
  let removed = false;
  liveState.quizGame.teams.forEach(t => {
    const before = t.players.length;
    t.players = t.players.filter(p => p.id !== playerId);
    if (t.players.length !== before) removed = true;
  });
  return removed;
}

function saveQuestions(questionsList, persistDb = true) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(QUESTIONS_FILE, JSON.stringify(questionsList, null, 2), 'utf-8');
    if (persistDb) {
      saveToDb('questions', questionsList);
    }
    return true;
  } catch (err) {
    console.error('Error al guardar questions:', err);
    return false;
  }
}

// Gestión y persistencia del Sistema de Música y Playlists para el Stream
let musicData = {
  tracks: [],
  playlists: [
    {
      id: 'playlist-default',
      name: 'Playlist General Stream',
      description: 'Lista principal de reproducción en vivo para el stream',
      trackIds: [],
      createdAt: Date.now(),
      updatedAt: Date.now()
    }
  ]
};
let musicPlayHistory = [];
let musicNotificationAutoHideTimer = null;

function setMusicHudVisibilityOnServer(visible, durationSec) {
  if (musicNotificationAutoHideTimer) {
    clearTimeout(musicNotificationAutoHideTimer);
    musicNotificationAutoHideTimer = null;
  }
  liveState.music.notificationVisible = !!visible;
  if (visible) {
    const dur = typeof durationSec === 'number' ? durationSec : liveState.music.notificationDurationSec;
    liveState.music.notificationShownAt = Date.now();
    liveState.music.notificationExpiresAt = (typeof dur === 'number' && dur > 0) ? (Date.now() + dur * 1000) : null;
    if (typeof dur === 'number' && dur > 0) {
      musicNotificationAutoHideTimer = setTimeout(() => {
        musicNotificationAutoHideTimer = null;
        if (liveState.music.notificationVisible) {
          liveState.music.notificationVisible = false;
          liveState.music.notificationExpiresAt = null;
          io.emit('state-update', liveState);
        }
      }, dur * 1000);
    }
  } else {
    liveState.music.notificationExpiresAt = null;
  }
}

function ensureMusicStructure(raw) {
  const safe = raw && typeof raw === 'object' ? raw : {};
  const tracks = Array.isArray(safe.tracks)
    ? safe.tracks.filter(t => t && t.id && t.url)
    : [];
  let playlists = Array.isArray(safe.playlists)
    ? safe.playlists.filter(p => p && p.id && p.name).map(p => ({
        ...p,
        trackIds: Array.isArray(p.trackIds) ? p.trackIds.filter(id => tracks.some(t => t.id === id)) : []
      }))
    : [];

  if (!playlists.some(p => p.id === 'playlist-default')) {
    playlists.unshift({
      id: 'playlist-default',
      name: 'Playlist General Stream',
      description: 'Lista principal de reproducción en vivo para el stream',
      trackIds: tracks.map(t => t.id),
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
  }

  return { tracks, playlists };
}

function loadMusicData() {
  try {
    if (fs.existsSync(MUSIC_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(MUSIC_FILE, 'utf-8'));
      return ensureMusicStructure(parsed);
    }
  } catch (err) {
    console.error('Error al cargar music.json:', err);
  }
  return ensureMusicStructure(musicData);
}

function saveMusicData(dataObj, persistDb = true) {
  try {
    musicData = ensureMusicStructure(dataObj);
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(MUSIC_FILE, JSON.stringify(musicData, null, 2), 'utf-8');
    if (persistDb) {
      saveToDb('music', musicData);
    }
    return true;
  } catch (err) {
    console.error('Error al guardar music.json:', err);
    return false;
  }
}

function getOrderedTracksForActivePlaylist(playlistId = null) {
  const targetId = playlistId || liveState.music.activePlaylistId || 'playlist-default';
  if (targetId === '__all__') {
    return musicData.tracks;
  }
  const pl = musicData.playlists.find(p => p.id === targetId);
  if (!pl) {
    return musicData.tracks;
  }
  const map = new Map();
  musicData.tracks.forEach(t => map.set(t.id, t));
  return (pl.trackIds || []).map(id => map.get(id)).filter(Boolean);
}

// ============================================================
// EXTRACTOR SERVIDOR DE PORTADA (APIC / PIC) Y METADATOS ID3v2 DE ARCHIVOS MP3
// ============================================================
function removeId3Unsynchronisation(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 2) return buf;
  const out = [];
  for (let i = 0; i < buf.length; i++) {
    out.push(buf[i]);
    if (buf[i] === 0xff && i + 1 < buf.length && buf[i + 1] === 0x00) {
      i++; // Saltar byte 0x00 insertado por unsynchronisation
    }
  }
  return Buffer.from(out);
}

function locateImageSliceInBuffer(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 16) return null;
  // Buscar inicio de JPEG (FF D8 FF), PNG (89 50 4E 47 0D 0A 1A 0A) o WebP (RIFF....WEBP)
  const maxScan = Math.min(buf.length - 8, 512);
  for (let i = 0; i < maxScan; i++) {
    // JPEG
    if (buf[i] === 0xff && buf[i + 1] === 0xd8 && buf[i + 2] === 0xff) {
      return {
        buffer: buf.subarray(i),
        mime: 'image/jpeg',
        ext: '.jpg'
      };
    }
    // PNG
    if (
      buf[i] === 0x89 &&
      buf[i + 1] === 0x50 &&
      buf[i + 2] === 0x4e &&
      buf[i + 3] === 0x47
    ) {
      return {
        buffer: buf.subarray(i),
        mime: 'image/png',
        ext: '.png'
      };
    }
    // WebP ("RIFF" .... "WEBP")
    if (
      buf[i] === 0x52 &&
      buf[i + 1] === 0x49 &&
      buf[i + 2] === 0x46 &&
      buf[i + 3] === 0x46 &&
      i + 12 <= buf.length &&
      buf[i + 8] === 0x57 &&
      buf[i + 9] === 0x45 &&
      buf[i + 10] === 0x42 &&
      buf[i + 11] === 0x50
    ) {
      return {
        buffer: buf.subarray(i),
        mime: 'image/webp',
        ext: '.webp'
      };
    }
  }
  return null;
}

function extractEmbeddedCoverFromAudioBuffer(buffer) {
  try {
    if (!Buffer.isBuffer(buffer) || buffer.length < 32) return null;

    // Verificar cabecera ID3v2 ("ID3")
    if (buffer[0] === 0x49 && buffer[1] === 0x44 && buffer[2] === 0x33) {
      const version = buffer[3]; // 2, 3 o 4
      const tagFlags = buffer[5];
      const globalUnsync = !!(tagFlags & 0x80);
      const tagSize =
        ((buffer[6] & 0x7f) << 21) |
        ((buffer[7] & 0x7f) << 14) |
        ((buffer[8] & 0x7f) << 7) |
        (buffer[9] & 0x7f);
      const tagEnd = Math.min(buffer.length, 10 + tagSize);
      const tagRegion = buffer.subarray(0, tagEnd);

      // 1. Escaneo directo de firma "APIC" (ID3v2.3 y ID3v2.4) dentro del bloque ID3
      let searchPos = 10;
      while (searchPos < tagRegion.length - 20) {
        const apicIdx = tagRegion.indexOf('APIC', searchPos, 'ascii');
        if (apicIdx === -1 || apicIdx + 14 >= tagRegion.length) break;

        // Calcular ambos tamaños posibles (Big-Endian 32-bit estándar y Synchsafe 28-bit de ID3v2.4)
        const sizeStd =
          ((tagRegion[apicIdx + 4] << 24) >>> 0) +
          (tagRegion[apicIdx + 5] << 16) +
          (tagRegion[apicIdx + 6] << 8) +
          tagRegion[apicIdx + 7];
        const sizeSync =
          ((tagRegion[apicIdx + 4] & 0x7f) << 21) |
          ((tagRegion[apicIdx + 5] & 0x7f) << 14) |
          ((tagRegion[apicIdx + 6] & 0x7f) << 7) |
          (tagRegion[apicIdx + 7] & 0x7f);

        const frameFlags2 = tagRegion[apicIdx + 9] || 0;
        const frameUnsync = globalUnsync || !!(frameFlags2 & 0x02);

        const candidateSizes = version === 4 ? [sizeSync, sizeStd] : [sizeStd, sizeSync];
        for (const fSize of candidateSizes) {
          if (fSize > 32 && apicIdx + 10 + fSize <= tagRegion.length) {
            let rawFrame = tagRegion.subarray(apicIdx + 10, apicIdx + 10 + fSize);
            if (frameUnsync) {
              rawFrame = removeId3Unsynchronisation(rawFrame);
            }
            const img = locateImageSliceInBuffer(rawFrame);
            if (img && img.buffer.length > 64) {
              return img;
            }
            // Si tenía unsynchronisation sin flag explícito
            const deunsynced = removeId3Unsynchronisation(rawFrame);
            const img2 = locateImageSliceInBuffer(deunsynced);
            if (img2 && img2.buffer.length > 64) {
              return img2;
            }
          }
        }

        // Si el tamaño del frame excedía el límite pero el encabezado imagen está justo después de APIC
        let fallbackSlice = tagRegion.subarray(apicIdx + 10, tagRegion.length);
        if (frameUnsync) fallbackSlice = removeId3Unsynchronisation(fallbackSlice);
        const fallbackImg = locateImageSliceInBuffer(fallbackSlice);
        if (fallbackImg && fallbackImg.buffer.length > 64) {
          return fallbackImg;
        }

        searchPos = apicIdx + 4;
      }

      // 2. Escaneo de firma "PIC" para archivos ID3v2.2
      if (version === 2) {
        let picPos = 10;
        while (picPos < tagRegion.length - 16) {
          const picIdx = tagRegion.indexOf('PIC', picPos, 'ascii');
          if (picIdx === -1 || picIdx + 10 >= tagRegion.length) break;
          const fSize = (tagRegion[picIdx + 3] << 16) | (tagRegion[picIdx + 4] << 8) | tagRegion[picIdx + 5];
          if (fSize > 32 && picIdx + 6 + fSize <= tagRegion.length) {
            let rawFrame = tagRegion.subarray(picIdx + 6, picIdx + 6 + fSize);
            if (globalUnsync) rawFrame = removeId3Unsynchronisation(rawFrame);
            const img = locateImageSliceInBuffer(rawFrame);
            if (img && img.buffer.length > 64) {
              return img;
            }
          }
          picPos = picIdx + 3;
        }
      }
    }

    // 3. Soporte para archivos M4A / MP4 (átomo "covr" -> "data")
    const covrIdx = buffer.indexOf('covr', 0, 'ascii');
    if (covrIdx !== -1 && covrIdx + 24 < buffer.length) {
      const sliceAfterCovr = buffer.subarray(covrIdx, Math.min(buffer.length, covrIdx + 4 * 1024 * 1024));
      const img = locateImageSliceInBuffer(sliceAfterCovr);
      if (img && img.buffer.length > 64) {
        return img;
      }
    }
  } catch (err) {
    console.warn('Error extrayendo portada embebida del audio:', err.message);
  }
  return null;
}

async function saveExtractedCoverToUploads(imgObj) {
  if (!imgObj || !Buffer.isBuffer(imgObj.buffer) || imgObj.buffer.length < 64) return '';
  try {
    const ext = imgObj.ext || '.jpg';
    const mime = imgObj.mime || 'image/jpeg';
    const cleanName = `cover-${Date.now()}-${Math.random().toString(36).substring(2, 7)}${ext}`;
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    const filePath = path.join(UPLOADS_DIR, cleanName);
    fs.writeFileSync(filePath, imgObj.buffer);
    await saveUploadedFileToDb(cleanName, mime, imgObj.buffer.toString('base64'));
    return `/uploads/${cleanName}`;
  } catch (err) {
    console.warn('No se pudo guardar portada extraída:', err.message);
    return '';
  }
}

async function backfillMissingTrackCovers() {
  if (!musicData || !Array.isArray(musicData.tracks)) return false;
  let updatedAny = false;
  for (const track of musicData.tracks) {
    if (!track || (track.coverUrl && String(track.coverUrl).trim() !== '')) continue;
    if (!track.url || !track.url.startsWith('/uploads/')) continue;
    const filename = path.basename(track.url);
    const localAudioPath = path.join(UPLOADS_DIR, filename);
    if (!fs.existsSync(localAudioPath)) continue;
    try {
      const audioBuf = fs.readFileSync(localAudioPath);
      const extracted = extractEmbeddedCoverFromAudioBuffer(audioBuf);
      if (extracted) {
        const savedCoverUrl = await saveExtractedCoverToUploads(extracted);
        if (savedCoverUrl) {
          track.coverUrl = savedCoverUrl;
          updatedAny = true;
          if (liveState.music && liveState.music.currentTrackId === track.id && liveState.music.currentTrack) {
            liveState.music.currentTrack.coverUrl = savedCoverUrl;
          }
          console.log(`🎨 Portada extraída automáticamente del MP3 para: "${track.title}" -> ${savedCoverUrl}`);
        }
      }
    } catch (e) {}
  }

  if (updatedAny) {
    saveMusicData(musicData);
    saveSettings();
    io.emit('music-data-updated', musicData);
    io.emit('state-update', liveState);
  }
  return updatedAny;
}

// Inicialización de datos
let savedSettings = loadSettings();
let presenters = loadPresenters();
let fights = loadFights();
questions = loadQuestions();
saveQuestions(questions, false);
musicData = loadMusicData();
saveMusicData(musicData, false);
setTimeout(() => {
  backfillMissingTrackCovers().catch(() => {});
}, 250);
users = loadUsers();
modsChatHistory = loadModsChat();
loadMulticamSettings();
loadBannedIps();

// Si no hay usuarios por primera vez, creamos los dos niveles base: Usuario Nivel 1 (admin) y MODS (mods)
if (users.length === 0) {
  users = [
    {
      id: 'user-nivel-1',
      username: 'admin',
      displayName: 'Admin Principal (Nivel 1)',
      level: 'nivel_1',
      passwordHash: hashPassword('birraverde2026'),
      createdAt: Date.now(),
      updatedAt: Date.now()
    },
    {
      id: 'user-mods',
      username: 'mods',
      displayName: 'Equipo Moderadores (MODS)',
      level: 'mods',
      passwordHash: hashPassword('mods2026'),
      createdAt: Date.now(),
      updatedAt: Date.now()
    }
  ];
  saveUsers(users, false);
}

// Si no hay combates por primera vez, creamos los por defecto para La Velada del Caos
if (fights.length === 0) {
  fights = [
    {
      id: "fight-velada-1",
      title: "PELEA ESTELAR",
      subtitle: "CAMPEONATO LA VELADA DEL CAOS",
      rounds: "3 ROUNDS x 3 MIN",
      category: "PESO MEDIO",
      fighter1: {
        name: "LIONEL ARRIETA",
        nickname: "EL TORO",
        weight: "74.5 KG",
        height: "1.78 M",
        record: {
          wins: 5,
          draws: 0,
          losses: 1
        },
        corner: "red",
        photo: "/assets/boxer-placeholder.svg"
      },
      fighter2: {
        name: "CARLOS MENDOZA",
        nickname: "LA ROCA",
        weight: "73.8 KG",
        height: "1.82 M",
        record: {
          wins: 4,
          draws: 1,
          losses: 0
        },
        corner: "blue",
        photo: "/assets/boxer-placeholder.svg"
      }
    },
    {
      id: "fight-velada-2",
      title: "CO-ESTELAR",
      subtitle: "DUELO DE PESOS PESADOS",
      rounds: "3 ROUNDS x 3 MIN",
      category: "PESO PESADO",
      fighter1: {
        name: "FRANCO DEMOLEDOR",
        nickname: "TITAN",
        weight: "88.2 KG",
        height: "1.86 M",
        record: {
          wins: 7,
          draws: 0,
          losses: 0
        },
        corner: "red",
        photo: "/assets/boxer-placeholder.svg"
      },
      fighter2: {
        name: "JAVIER GOMEZ",
        nickname: "EL CAOS",
        weight: "89.0 KG",
        height: "1.88 M",
        record: {
          wins: 6,
          draws: 1,
          losses: 1
        },
        corner: "blue",
        photo: "/assets/boxer-placeholder.svg"
      }
    }
  ];
  saveFights(fights, false);
}

// Si no hay presentadores por primera vez, creamos los por defecto
if (presenters.length === 0) {
  presenters = [
    {
      id: "pres-1",
      name: "LUIS MIGUEL ARRIETA",
      nickname: "“LUISMI”",
      platform: "kick",
      platformName: "KICK",
      handle: "@LUISMISHIT",
      role: "DESIG",
      accentColor: "#00ff66",
      defaultSide: "left"
    },
    {
      id: "pres-2",
      name: "CARLOS MENDOZA",
      nickname: "“CHARLIE”",
      platform: "kick",
      platformName: "KICK",
      handle: "@CHARLIE_STREAM",
      role: "CASTER",
      accentColor: "#00ff66",
      defaultSide: "right"
    }
  ];
  savePresenters(presenters, false);
}

// Rehidratar Cola (Queue) desde settings guardados o defaults
if (savedSettings && savedSettings.queue) {
  if (savedSettings.queue.leftId) {
    liveState.queue.left = presenters.find(p => p.id === savedSettings.queue.leftId) || presenters[0] || null;
  }
  if (savedSettings.queue.rightId) {
    liveState.queue.right = presenters.find(p => p.id === savedSettings.queue.rightId) || presenters[1] || presenters[0] || null;
  }
}

if (!liveState.queue.left && presenters.length > 0) {
  liveState.queue.left = presenters[0];
}
if (!liveState.queue.right && presenters.length > 0) {
  liveState.queue.right = presenters[1] || presenters[0];
}

saveSettings(false);

// ============================================================
// CONEXIÓN Y SINCRONIZACIÓN SQL (POSTGRESQL) - PERSISTENCIA DEFINITIVA
// ============================================================
async function saveToDb(key, data) {
  // Escribir en caché Redis de inmediato (no bloqueante)
  redisSetJson(`bv:state:${key}`, data, 604800).catch(() => {});

  if (dbPool && isDbReady) {
    try {
      await dbPool.query(
        `INSERT INTO app_storage (key, data, updated_at)
         VALUES ($1, $2::jsonb, CURRENT_TIMESTAMP)
         ON CONFLICT (key) DO UPDATE
         SET data = EXCLUDED.data, updated_at = CURRENT_TIMESTAMP`,
        [key, JSON.stringify(data)]
      );
    } catch (err) {
      console.error(`Error guardando ${key} en PostgreSQL:`, err.message);
    }
  }
}

async function saveUploadedFileToDb(filename, mimeType, base64Data) {
  const safeName = filename ? path.basename(filename) : '';
  if (safeName && base64Data) {
    // Guardar copia binaria en Redis para cargas ultrarrápidas tras reinicios/deploys
    try {
      const binBuf = Buffer.from(base64Data, 'base64');
      redisSetBuffer(`bv:upload:bin:${safeName}`, binBuf, 604800).catch(() => {});
      if (redisClient && isRedisReady) {
        redisClient.set(`bv:upload:mime:${safeName}`, mimeType || 'image/png', 'EX', 604800).catch(() => {});
      }
    } catch (e) {}
  }

  if (dbPool && isDbReady && safeName && base64Data) {
    try {
      await dbPool.query(
        `INSERT INTO uploaded_files (filename, mime_type, data_base64, created_at)
         VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
         ON CONFLICT (filename) DO UPDATE
         SET mime_type = EXCLUDED.mime_type,
             data_base64 = EXCLUDED.data_base64,
             created_at = CURRENT_TIMESTAMP`,
        [safeName, mimeType || 'image/png', base64Data]
      );
    } catch (err) {
      console.error(`Error guardando archivo ${safeName} en PostgreSQL:`, err.message);
    }
  }
}

async function syncUploadedFilesWithDatabase() {
  if (!dbPool || !isDbReady) return;
  try {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });

    // 1. Listar solo nombres de archivos (sin cargar todos los Base64 de golpe en RAM)
    const res = await dbPool.query('SELECT filename, mime_type FROM uploaded_files');
    const dbFiles = new Set();
    let restoredFromRedis = 0;
    let restoredFromPg = 0;

    for (const row of res.rows) {
      if (!row.filename) continue;
      const safeName = path.basename(row.filename);
      dbFiles.add(safeName);
      const localPath = path.join(UPLOADS_DIR, safeName);
      if (fs.existsSync(localPath)) continue;

      try {
        // Intentar primero desde Redis (mucho más rápido y liviano para PostgreSQL)
        const cachedBuf = await redisGetBuffer(`bv:upload:bin:${safeName}`);
        if (cachedBuf) {
          fs.writeFileSync(localPath, cachedBuf);
          restoredFromRedis++;
          continue;
        }

        const fileRes = await dbPool.query(
          'SELECT data_base64 FROM uploaded_files WHERE filename = $1',
          [safeName]
        );
        if (fileRes.rows.length > 0 && fileRes.rows[0].data_base64) {
          const buf = Buffer.from(fileRes.rows[0].data_base64, 'base64');
          fs.writeFileSync(localPath, buf);
          redisSetBuffer(`bv:upload:bin:${safeName}`, buf, 604800).catch(() => {});
          if (redisClient && isRedisReady && row.mime_type) {
            redisClient.set(`bv:upload:mime:${safeName}`, row.mime_type, 'EX', 604800).catch(() => {});
          }
          restoredFromPg++;
        }
      } catch (e) {
        console.error(`No se pudo restaurar ${safeName} en disco:`, e.message);
      }
    }

    // 2. Respaldar hacia PostgreSQL + Redis cualquier archivo que exista en disco y aún no esté en la BD
    const diskFiles = fs.readdirSync(UPLOADS_DIR);
    for (const file of diskFiles) {
      if (file.startsWith('.') || dbFiles.has(file)) continue;
      const fullPath = path.join(UPLOADS_DIR, file);
      try {
        const stat = fs.statSync(fullPath);
        if (stat.isFile()) {
          const ext = path.extname(file).toLowerCase().replace('.', '');
          const mimeMap = {
            jpg: 'image/jpeg',
            jpeg: 'image/jpeg',
            svg: 'image/svg+xml',
            webp: 'image/webp',
            gif: 'image/gif',
            png: 'image/png',
            mp3: 'audio/mpeg',
            wav: 'audio/wav',
            ogg: 'audio/ogg',
            m4a: 'audio/mp4',
            aac: 'audio/aac',
            flac: 'audio/flac',
            webm: 'audio/webm'
          };
          const mime = mimeMap[ext] || 'application/octet-stream';
          const b64 = fs.readFileSync(fullPath).toString('base64');
          await saveUploadedFileToDb(file, mime, b64);
        }
      } catch (e) {}
    }

    const totalRestored = restoredFromRedis + restoredFromPg;
    if (totalRestored > 0) {
      console.log(`🖼️ ${totalRestored} archivos restaurados a /uploads (${restoredFromRedis} desde Redis, ${restoredFromPg} desde PostgreSQL)`);
    }
  } catch (err) {
    console.error('Error sincronizando imágenes con PostgreSQL:', err.message);
  }
}

async function syncDataFromDatabase() {
  if (!dbPool || !isDbReady) return;
  try {
    const res = await dbPool.query('SELECT key, data FROM app_storage');
    const dbData = {};
    res.rows.forEach(r => {
      let val = r.data;
      while (typeof val === 'string') {
        try {
          val = JSON.parse(val);
        } catch (e) {
          break;
        }
      }
      dbData[r.key] = val;
    });

    let changed = false;

    // 1. Sincronizar Presentadores
    if (dbData.presenters && Array.isArray(dbData.presenters) && dbData.presenters.length > 0) {
      presenters = dbData.presenters;
      savePresenters(presenters, false);
      io.emit('presenters-updated', presenters);
      changed = true;
    } else if (presenters.length > 0) {
      await saveToDb('presenters', presenters);
    }

    // 2. Sincronizar Combates (La Velada del Caos)
    if (dbData.fights && Array.isArray(dbData.fights) && dbData.fights.length > 0) {
      fights = dbData.fights;
      saveFights(fights, false);
      io.emit('fights-updated', fights);
      changed = true;
    } else if (fights.length > 0) {
      await saveToDb('fights', fights);
    }

    // 3. Sincronizar Settings (Escala, auto-hide, HUD superior, chat TTS, cola)
    if (dbData.settings && typeof dbData.settings === 'object') {
      const s = dbData.settings;
      if (typeof s.scale === 'number') liveState.scale = s.scale;
      if (typeof s.defaultAutoHide === 'number') liveState.defaultAutoHide = s.defaultAutoHide;
      // Garantizar que /overlay siempre inicie con audio activo al sincronizar
      liveState.masterMuted = false;
      multicamSettings.audioMutedOverall = false;
      if (s.topHud) liveState.topHud = { ...liveState.topHud, ...s.topHud };
      if (s.chatOverlay) liveState.chatOverlay = { ...liveState.chatOverlay, ...s.chatOverlay };
      if (s.eventCountdown) {
        liveState.eventCountdown = { ...liveState.eventCountdown, ...s.eventCountdown };
        syncEventCountdownRootFromEvents();
      }
      if (s.quiz && typeof s.quiz === 'object') {
        liveState.quiz = {
          ...liveState.quiz,
          ...s.quiz,
          options: {
            ...liveState.quiz.options,
            ...(s.quiz.options || {})
          }
        };
      }
      if (s.music && typeof s.music === 'object') {
        liveState.music = {
          ...liveState.music,
          ...s.music,
          isPlaying: false // Al arrancar el servidor inicia en pausa para evitar desincronización
        };
      }
      if (s.queue) {
        if (s.queue.leftId) {
          liveState.queue.left = presenters.find(p => p.id === s.queue.leftId) || presenters[0] || null;
        }
        if (s.queue.rightId) {
          liveState.queue.right = presenters.find(p => p.id === s.queue.rightId) || presenters[1] || presenters[0] || null;
        }
      }
      saveSettings(false);
      io.emit('state-update', liveState);
      changed = true;
    } else {
      await saveToDb('settings', getSettingsPayload());
    }

    // 4. Sincronizar Multicam
    if (dbData.multicam && typeof dbData.multicam === 'object') {
      multicamSettings = { ...multicamSettings, ...dbData.multicam, audioMutedOverall: false };
      saveMulticamSettings(false);
      io.emit('multicam-settings-updated', multicamSettings);
      changed = true;
    } else {
      await saveToDb('multicam', multicamSettings);
    }

    // 5. Sincronizar IPs Baneadas
    if (dbData.banned_ips && Array.isArray(dbData.banned_ips)) {
      bannedIps = new Set(dbData.banned_ips);
      saveBannedIps(false);
      changed = true;
    } else {
      await saveToDb('banned_ips', Array.from(bannedIps));
    }

    // 6. Sincronizar Usuarios y Niveles (Usuario Nivel 1 y MODS)
    const usersTableRes = await dbPool.query('SELECT id, username, display_name, level, password_hash, EXTRACT(EPOCH FROM updated_at) * 1000 AS updated_ms FROM app_users ORDER BY id ASC').catch(() => null);
    if (usersTableRes && usersTableRes.rows && usersTableRes.rows.length > 0) {
      users = usersTableRes.rows.map(r => ({
        id: r.id,
        username: r.username,
        displayName: r.display_name,
        level: r.level === 'nivel_1' ? 'nivel_1' : 'mods',
        passwordHash: r.password_hash,
        updatedAt: Math.round(Number(r.updated_ms) || Date.now())
      }));
      saveUsers(users, false);
      await saveToDb('users', users);
      changed = true;
    } else if (dbData.users && Array.isArray(dbData.users) && dbData.users.length > 0) {
      users = dbData.users;
      saveUsers(users, false);
      await syncUsersTableInDb(users);
      changed = true;
    } else if (users.length > 0) {
      await saveToDb('users', users);
      await syncUsersTableInDb(users);
    }

    // 7. Sincronizar Historial de Chat Interno (Admin <-> MODS)
    if (dbData.mods_chat && Array.isArray(dbData.mods_chat)) {
      modsChatHistory = dbData.mods_chat.slice(-200);
      saveModsChat(modsChatHistory, false);
      io.emit('mods-chat-history', modsChatHistory);
      changed = true;
    } else if (modsChatHistory.length > 0) {
      await saveToDb('mods_chat', modsChatHistory);
    }

    // 8. Sincronizar Banco de Preguntas (Estilo ¿Quién Quiere Ser Millonario?)
    if (dbData.questions && Array.isArray(dbData.questions) && dbData.questions.length > 0) {
      const merged = ensureOfficialQuestionsInList(dbData.questions);
      questions = merged.list;
      saveQuestions(questions, false);
      if (merged.changed) {
        await saveToDb('questions', questions);
      }
      io.emit('questions-updated', questions);
      changed = true;
    } else if (questions.length > 0) {
      await saveToDb('questions', questions);
    }

    // 9. Sincronizar Biblioteca de Música y Playlists
    if (dbData.music && typeof dbData.music === 'object') {
      musicData = ensureMusicStructure(dbData.music);
      saveMusicData(musicData, false);
      io.emit('music-data-updated', musicData);
      changed = true;
    } else {
      await saveToDb('music', musicData);
    }

    // Extraer automáticamente portadas embebidas de cualquier MP3 que aún no tenga coverUrl asignada
    setTimeout(() => {
      backfillMissingTrackCovers().catch(() => {});
    }, 300);

    if (changed) {
      console.log('🔄 Estado sincronizado con éxito desde PostgreSQL');
    }
  } catch (err) {
    console.error('Error sincronizando datos con PostgreSQL:', err.message);
  }
}

async function initDatabase() {
  const connectionString = process.env.DATABASE_URL || 
                           process.env.POSTGRES_URL || 
                           process.env.DATABASE_PUBLIC_URL || 
                           process.env.DATABASE_PRIVATE_URL || 
                           process.env.PGURL;
  const hasPgEnv = !!connectionString || !!process.env.PGHOST;

  if (Pool && hasPgEnv) {
    try {
      const isLocal = connectionString && (connectionString.includes('localhost') || connectionString.includes('127.0.0.1'));
      if (connectionString) {
        dbPool = new Pool({
          connectionString,
          ssl: isLocal ? false : { rejectUnauthorized: false }
        });
      } else {
        dbPool = new Pool({
          host: process.env.PGHOST,
          user: process.env.PGUSER,
          password: process.env.PGPASSWORD,
          database: process.env.PGDATABASE,
          port: process.env.PGPORT ? parseInt(process.env.PGPORT) : 5432,
          ssl: { rejectUnauthorized: false }
        });
      }

      await dbPool.query('SELECT 1');

      await dbPool.query(`
        CREATE TABLE IF NOT EXISTS app_storage (
          key VARCHAR(100) PRIMARY KEY,
          data JSONB NOT NULL,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
      `);

      await dbPool.query(`
        CREATE TABLE IF NOT EXISTS uploaded_files (
          filename VARCHAR(255) PRIMARY KEY,
          mime_type VARCHAR(100) NOT NULL,
          data_base64 TEXT NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
      `);

      await dbPool.query(`
        CREATE TABLE IF NOT EXISTS app_users (
          id VARCHAR(100) PRIMARY KEY,
          username VARCHAR(100) UNIQUE NOT NULL,
          display_name VARCHAR(150) NOT NULL,
          level VARCHAR(50) NOT NULL,
          password_hash TEXT NOT NULL,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
      `);

      console.log('🐘 PostgreSQL conectado exitosamente y tablas app_storage / uploaded_files / app_users listas');
      isDbReady = true;
      // Sincronizar primero los datos JSON (rápido) para desbloquear /, /login y /overlay en milisegundos
      await syncDataFromDatabase();
      // Restaurar archivos pesados (/uploads) en segundo plano sin frenar el arranque de la app
      syncUploadedFilesWithDatabase().catch((err) => {
        console.warn('⚠️ Error en restauración de archivos en segundo plano:', err.message);
      });
    } catch (err) {
      console.warn('⚠️ No se pudo inicializar tabla en PostgreSQL, usando almacenamiento local:', err.message);
    }
  } else {
    console.log('💾 Usando almacenamiento persistente en archivos JSON (data/)');
  }
}

dbInitPromise = initDatabase();

// Timers independientes para auto-ocultar
let timerLeft = null;
let timerRight = null;

function triggerShowSlot(slot, presenter, autoHideSeconds = null) {
  const targetSlot = (slot === 'right') ? 'right' : 'left';

  if (targetSlot === 'left' && timerLeft) {
    clearTimeout(timerLeft);
    timerLeft = null;
  }
  if (targetSlot === 'right' && timerRight) {
    clearTimeout(timerRight);
    timerRight = null;
  }

  const duration = (autoHideSeconds !== null && autoHideSeconds !== undefined) 
    ? Number(autoHideSeconds) 
    : liveState.defaultAutoHide;

  liveState[targetSlot] = {
    isVisible: true,
    presenter: presenter,
    autoHideSeconds: duration,
    shownAt: Date.now()
  };

  io.emit('state-update', liveState);

  if (duration > 0) {
    const t = setTimeout(() => {
      triggerHideSlot(targetSlot);
    }, duration * 1000);

    if (targetSlot === 'left') timerLeft = t;
    if (targetSlot === 'right') timerRight = t;
  }
}

function triggerHideSlot(slot) {
  if (slot === 'all' || slot === 'both') {
    triggerHideSlot('left');
    triggerHideSlot('right');
    return;
  }

  const targetSlot = (slot === 'right') ? 'right' : 'left';

  if (targetSlot === 'left' && timerLeft) {
    clearTimeout(timerLeft);
    timerLeft = null;
  }
  if (targetSlot === 'right' && timerRight) {
    clearTimeout(timerRight);
    timerRight = null;
  }

  if (liveState[targetSlot]) {
    liveState[targetSlot].isVisible = false;
  }

  io.emit('state-update', liveState);
}

// ============================================================
// RUTAS API DE AUTENTICACIÓN Y GESTIÓN DE USUARIOS (NIVEL 1 Y MODS)
// ============================================================
app.post('/api/auth/login', async (req, res) => {
  if (dbInitPromise) await dbInitPromise.catch(() => {});
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ success: false, error: 'Ingresa tu usuario y contraseña.' });
  }

  const cleanUser = String(username).trim().toLowerCase();
  const found = users.find(u => String(u.username || '').toLowerCase() === cleanUser);
  if (!found || !verifyPassword(password, found.passwordHash)) {
    return res.status(401).json({ success: false, error: 'Usuario o contraseña incorrectos.' });
  }

  const token = createSessionToken(found);
  const maxAgeSec = 30 * 24 * 60 * 60;
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}`
  );

  res.json({
    success: true,
    user: sanitizeUser(found)
  });
});

app.post('/api/auth/logout', (req, res) => {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
  );
  res.json({ success: true });
});

app.get('/api/auth/me', async (req, res) => {
  if (dbInitPromise) await dbInitPromise.catch(() => {});
  const user = getAuthenticatedUserFromReq(req);
  if (!user) {
    return res.status(401).json({ authenticated: false });
  }
  res.json({ authenticated: true, user });
});

// CRUD de Usuarios en Base de Datos (Solo Usuario Nivel 1 puede crear/editar/borrar usuarios)
app.get('/api/users', requireAuth, (req, res) => {
  res.json(users.map(sanitizeUser));
});

app.post('/api/users', requireNivel1, async (req, res) => {
  const { username, displayName, level, password } = req.body || {};
  const cleanUsername = String(username || '').trim();
  if (!cleanUsername || !password) {
    return res.status(400).json({ error: 'El nombre de usuario y la contraseña están requeridos.' });
  }

  if (users.some(u => u.username.toLowerCase() === cleanUsername.toLowerCase())) {
    return res.status(400).json({ error: 'Ya existe un usuario con ese nombre.' });
  }

  const validLevel = level === 'nivel_1' ? 'nivel_1' : 'mods';
  const newUser = {
    id: `user-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    username: cleanUsername,
    displayName: String(displayName || cleanUsername).trim(),
    level: validLevel,
    passwordHash: hashPassword(password),
    createdAt: Date.now(),
    updatedAt: Date.now()
  };

  users.push(newUser);
  saveUsers(users);
  io.emit('users-updated', users.map(sanitizeUser));
  res.status(201).json({ success: true, user: sanitizeUser(newUser) });
});

app.put('/api/users/:id', requireNivel1, async (req, res) => {
  const { id } = req.params;
  const idx = users.findIndex(u => u.id === id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Usuario no encontrado.' });
  }

  const { username, displayName, level, password } = req.body || {};
  const current = users[idx];

  if (username && String(username).trim()) {
    const cleanUsername = String(username).trim();
    const duplicate = users.find(u => u.id !== id && u.username.toLowerCase() === cleanUsername.toLowerCase());
    if (duplicate) {
      return res.status(400).json({ error: 'Ese nombre de usuario ya está en uso.' });
    }
    current.username = cleanUsername;
  }

  if (typeof displayName === 'string' && displayName.trim()) {
    current.displayName = displayName.trim();
  }

  if (level === 'nivel_1' || level === 'mods') {
    // Evitar dejar el sistema sin ningún Usuario Nivel 1
    if (current.level === 'nivel_1' && level !== 'nivel_1') {
      const nivel1Count = users.filter(u => u.level === 'nivel_1').length;
      if (nivel1Count <= 1) {
        return res.status(400).json({ error: 'Debe existir al menos un Usuario Nivel 1 (Admin).' });
      }
    }
    current.level = level;
  }

  if (password && String(password).trim().length > 0) {
    current.passwordHash = hashPassword(String(password).trim());
  }

  current.updatedAt = Date.now();
  saveUsers(users);
  io.emit('users-updated', users.map(sanitizeUser));
  res.json({ success: true, user: sanitizeUser(current) });
});

app.delete('/api/users/:id', requireNivel1, async (req, res) => {
  const { id } = req.params;
  const target = users.find(u => u.id === id);
  if (!target) {
    return res.status(404).json({ error: 'Usuario no encontrado.' });
  }

  if (target.level === 'nivel_1') {
    const nivel1Count = users.filter(u => u.level === 'nivel_1').length;
    if (nivel1Count <= 1) {
      return res.status(400).json({ error: 'No puedes eliminar al único Usuario Nivel 1 (Admin).' });
    }
  }

  users = users.filter(u => u.id !== id);
  saveUsers(users);
  if (dbPool && isDbReady) {
    dbPool.query('DELETE FROM app_users WHERE id = $1', [id]).catch(() => {});
  }
  io.emit('users-updated', users.map(sanitizeUser));
  res.json({ success: true });
});

// Rutas API REST
app.get('/api/state', async (req, res) => {
  if (dbInitPromise) await dbInitPromise.catch(() => {});
  res.json(liveState);
});
app.get('/api/presenters', async (req, res) => {
  if (dbInitPromise) await dbInitPromise.catch(() => {});
  res.json(presenters);
});
app.get('/api/settings', async (req, res) => {
  if (dbInitPromise) await dbInitPromise.catch(() => {});
  res.json({
    scale: liveState.scale,
    defaultAutoHide: liveState.defaultAutoHide,
    queue: liveState.queue
  });
});

app.post('/api/settings', requireAuth, (req, res) => {
  const { scale, defaultAutoHide } = req.body;
  if (typeof scale === 'number') liveState.scale = scale;
  if (typeof defaultAutoHide === 'number') liveState.defaultAutoHide = defaultAutoHide;
  saveSettings();
  io.emit('state-update', liveState);
  res.json({ success: true, settings: { scale: liveState.scale, defaultAutoHide: liveState.defaultAutoHide } });
});

function applyEventCountdownUpdateData(data) {
  if (!data || typeof data !== 'object') return;
  if (typeof data.enabled === 'boolean') {
    liveState.eventCountdown.enabled = data.enabled;
  }

  // 1. Si viene la lista completa de eventos
  if (Array.isArray(data.events)) {
    liveState.eventCountdown.events = data.events;
  }

  // 2. Si se guarda/crea/edita un evento individual (data.event o campos directos con data.eventId)
  const incomingEvent = (data.event && typeof data.event === 'object') ? data.event : (data.title ? data : null);
  if (incomingEvent && !Array.isArray(data.events)) {
    const list = Array.isArray(liveState.eventCountdown.events) ? [...liveState.eventCountdown.events] : [];
    const evId = (typeof incomingEvent.id === 'string' && incomingEvent.id.trim())
      ? incomingEvent.id.trim()
      : (typeof data.eventId === 'string' && data.eventId.trim() ? data.eventId.trim() : '');
    const tDate = typeof incomingEvent.targetDate === 'string' ? incomingEvent.targetDate.trim() : liveState.eventCountdown.targetDate;
    const tTime = typeof incomingEvent.targetTime === 'string' ? incomingEvent.targetTime.trim() : liveState.eventCountdown.targetTime;
    const tTs = computeEventTimestampServer(tDate, tTime, incomingEvent.targetTimestamp);

    const existingIdx = evId ? list.findIndex(e => e.id === evId) : -1;
    if (existingIdx !== -1) {
      list[existingIdx] = {
        ...list[existingIdx],
        title: typeof incomingEvent.title === 'string' ? incomingEvent.title.trim() : list[existingIdx].title,
        description: typeof incomingEvent.description === 'string' ? incomingEvent.description.trim() : list[existingIdx].description,
        image: typeof incomingEvent.image === 'string' ? incomingEvent.image.trim() : list[existingIdx].image,
        targetDate: tDate,
        targetTime: tTime,
        targetTimestamp: tTs,
        published: typeof incomingEvent.published === 'boolean' ? incomingEvent.published : list[existingIdx].published,
        updatedAt: Date.now()
      };
    } else {
      list.push({
        id: evId || `event-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        title: typeof incomingEvent.title === 'string' ? incomingEvent.title.trim() : 'NUEVO EVENTO',
        description: typeof incomingEvent.description === 'string' ? incomingEvent.description.trim() : '',
        image: typeof incomingEvent.image === 'string' ? incomingEvent.image.trim() : '',
        targetDate: tDate,
        targetTime: tTime,
        targetTimestamp: tTs,
        published: typeof incomingEvent.published === 'boolean' ? incomingEvent.published : true,
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
    }
    liveState.eventCountdown.events = list;
  }

  // 3. Acción de eliminar un evento por ID
  if (typeof data.deleteEventId === 'string' && data.deleteEventId.trim()) {
    const delId = data.deleteEventId.trim();
    liveState.eventCountdown.events = (liveState.eventCountdown.events || []).filter(e => e.id !== delId);
  }

  // 4. Acción de publicar / despublicar un evento por ID
  if (typeof data.togglePublishEventId === 'string' && data.togglePublishEventId.trim()) {
    const pubId = data.togglePublishEventId.trim();
    liveState.eventCountdown.events = (liveState.eventCountdown.events || []).map(e => {
      if (e.id !== pubId) return e;
      const nextPub = typeof data.published === 'boolean' ? data.published : !e.published;
      return { ...e, published: nextPub, updatedAt: Date.now() };
    });
  }

  syncEventCountdownRootFromEvents();
  liveState.eventCountdown.updatedAt = Date.now();
}

app.post('/api/event-countdown', requireAuth, (req, res) => {
  applyEventCountdownUpdateData(req.body || {});
  saveSettings();
  io.emit('state-update', liveState);
  res.json({ success: true, eventCountdown: liveState.eventCountdown });
});

app.post('/api/presenters', requireAuth, (req, res) => {
  const newPres = { ...req.body, id: req.body.id || `pres-${Date.now()}` };
  presenters.push(newPres);
  savePresenters(presenters);
  io.emit('presenters-updated', presenters);
  res.status(201).json(newPres);
});

app.put('/api/presenters/:id', requireAuth, (req, res) => {
  const { id } = req.params;
  const index = presenters.findIndex(p => p.id === id);
  if (index === -1) {
    const newPres = { ...req.body, id };
    presenters.push(newPres);
    savePresenters(presenters);
    io.emit('presenters-updated', presenters);
    return res.status(201).json(newPres);
  }

  presenters[index] = { ...presenters[index], ...req.body, id };
  savePresenters(presenters);

  if (liveState.left.presenter && liveState.left.presenter.id === id) {
    liveState.left.presenter = presenters[index];
  }
  if (liveState.right.presenter && liveState.right.presenter.id === id) {
    liveState.right.presenter = presenters[index];
  }
  if (liveState.queue.left && liveState.queue.left.id === id) {
    liveState.queue.left = presenters[index];
  }
  if (liveState.queue.right && liveState.queue.right.id === id) {
    liveState.queue.right = presenters[index];
  }

  saveSettings();
  io.emit('state-update', liveState);
  io.emit('presenters-updated', presenters);
  res.json(presenters[index]);
});

app.delete('/api/presenters/:id', requireAuth, (req, res) => {
  const { id } = req.params;
  presenters = presenters.filter(p => p.id !== id);
  savePresenters(presenters);

  if (liveState.left.presenter && liveState.left.presenter.id === id) {
    liveState.left.isVisible = false;
    liveState.left.presenter = null;
  }
  if (liveState.right.presenter && liveState.right.presenter.id === id) {
    liveState.right.isVisible = false;
    liveState.right.presenter = null;
  }
  if (liveState.queue.left && liveState.queue.left.id === id) {
    liveState.queue.left = presenters[0] || null;
  }
  if (liveState.queue.right && liveState.queue.right.id === id) {
    liveState.queue.right = presenters[1] || presenters[0] || null;
  }

  saveSettings();
  io.emit('state-update', liveState);
  io.emit('presenters-updated', presenters);
  res.json({ success: true });
});

// Rutas API REST para Combates de Boxeo (La Velada del Caos)
app.get('/api/fights', async (req, res) => {
  if (dbInitPromise) await dbInitPromise.catch(() => {});
  res.json(fights);
});

app.post('/api/fights', requireAuth, (req, res) => {
  const newFight = { ...req.body, id: req.body.id || `fight-${Date.now()}` };
  fights.push(newFight);
  saveFights(fights);
  io.emit('fights-updated', fights);
  res.status(201).json(newFight);
});

app.put('/api/fights/:id', requireAuth, (req, res) => {
  const { id } = req.params;
  const index = fights.findIndex(f => f.id === id);
  if (index === -1) {
    const newFight = { ...req.body, id };
    fights.push(newFight);
    saveFights(fights);
    io.emit('fights-updated', fights);
    return res.status(201).json(newFight);
  }

  fights[index] = { ...fights[index], ...req.body, id };
  saveFights(fights);

  // Si el combate actualizado está en pantalla, sincronizarlo en tiempo real
  if (liveState.vs.isActive && liveState.vs.fight && liveState.vs.fight.id === id) {
    liveState.vs.fight = fights[index];
    io.emit('state-update', liveState);
  }

  io.emit('fights-updated', fights);
  res.json(fights[index]);
});

app.delete('/api/fights/:id', requireAuth, (req, res) => {
  const { id } = req.params;
  fights = fights.filter(f => f.id !== id);
  saveFights(fights);

  if (liveState.vs.isActive && liveState.vs.fight && liveState.vs.fight.id === id) {
    liveState.vs.isActive = false;
    liveState.vs.fight = null;
    io.emit('state-update', liveState);
  }

  io.emit('fights-updated', fights);
  res.json({ success: true });
});

// Rutas API REST para Banco de Preguntas (Estilo ¿Quién Quiere Ser Millonario?)
app.get('/api/questions', async (req, res) => {
  if (dbInitPromise) await dbInitPromise.catch(() => {});
  res.json(questions);
});

app.get('/api/quiz/games-catalog', (req, res) => {
  res.json(GAMES_CATALOG);
});

app.post('/api/questions', requireAuth, (req, res) => {
  const body = req.body || {};
  const qType = body.type === 'boolean' ? 'boolean' : 'multiple';
  const qSection = body.section === 'juegos' ? 'juegos' : 'anime';
  const newQ = {
    id: body.id || `quiz-${Date.now()}`,
    section: qSection,
    stage: String(body.stage || (qSection === 'juegos' ? 'minecraft' : (qType === 'boolean' ? 'etapa2' : 'etapa1'))).trim(),
    game: String(body.game || '').trim(),
    type: qType,
    category: String(body.category || '¿QUIÉN QUIERE SER MILLONARIO? • BIRRAVERDE').trim(),
    question: String(body.question || '').trim(),
    options: {
      A: qType === 'boolean' ? (String(body.options?.A || 'VERDADERO').trim() || 'VERDADERO') : String(body.options?.A || '').trim(),
      B: qType === 'boolean' ? (String(body.options?.B || 'FALSO').trim() || 'FALSO') : String(body.options?.B || '').trim(),
      C: qType === 'boolean' ? '' : String(body.options?.C || '').trim(),
      D: qType === 'boolean' ? '' : String(body.options?.D || '').trim()
    },
    correctOption: ['A', 'B', 'C', 'D'].includes(body.correctOption) ? body.correctOption : 'A',
    explanation: String(body.explanation || '').trim(),
    createdAt: Date.now()
  };
  questions.push(newQ);
  saveQuestions(questions);
  io.emit('questions-updated', questions);
  res.status(201).json(newQ);
});

app.put('/api/questions/:id', requireAuth, (req, res) => {
  const { id } = req.params;
  const body = req.body || {};
  const idx = questions.findIndex(q => q.id === id);
  const qType = body.type === 'boolean' ? 'boolean' : 'multiple';
  const qSection = body.section === 'juegos' ? 'juegos' : 'anime';
  const updatedQ = {
    id,
    section: qSection,
    stage: String(body.stage || (qSection === 'juegos' ? 'minecraft' : (qType === 'boolean' ? 'etapa2' : 'etapa1'))).trim(),
    game: String(body.game || '').trim(),
    type: qType,
    category: String(body.category || '¿QUIÉN QUIERE SER MILLONARIO? • BIRRAVERDE').trim(),
    question: String(body.question || '').trim(),
    options: {
      A: qType === 'boolean' ? (String(body.options?.A || 'VERDADERO').trim() || 'VERDADERO') : String(body.options?.A || '').trim(),
      B: qType === 'boolean' ? (String(body.options?.B || 'FALSO').trim() || 'FALSO') : String(body.options?.B || '').trim(),
      C: qType === 'boolean' ? '' : String(body.options?.C || '').trim(),
      D: qType === 'boolean' ? '' : String(body.options?.D || '').trim()
    },
    correctOption: ['A', 'B', 'C', 'D'].includes(body.correctOption) ? body.correctOption : 'A',
    explanation: String(body.explanation || '').trim(),
    updatedAt: Date.now()
  };

  if (idx === -1) {
    questions.push(updatedQ);
  } else {
    questions[idx] = { ...questions[idx], ...updatedQ };
  }
  saveQuestions(questions);
  io.emit('questions-updated', questions);
  res.json(updatedQ);
});

app.delete('/api/questions/:id', requireAuth, (req, res) => {
  const { id } = req.params;
  questions = questions.filter(q => q.id !== id);
  saveQuestions(questions);
  io.emit('questions-updated', questions);
  res.json({ success: true });
});

// Endpoint de subida de imágenes (Eventos, Boxeadores, etc.) con persistencia en PostgreSQL
app.post('/api/upload', requireAuth, async (req, res) => {
  try {
    const { dataUrl, filename } = req.body;
    if (!dataUrl) {
      return res.status(400).json({ error: 'No se envió imagen en base64' });
    }

    const matches = dataUrl.match(/^data:([A-Za-z0-9.+\-\/]+);base64,(.+)$/);
    if (!matches || matches.length !== 3) {
      return res.status(400).json({ error: 'Formato base64 no válido' });
    }

    const mimeType = matches[1] || 'image/png';
    const base64Data = matches[2];
    const ext = filename ? path.extname(filename) || '.png' : '.png';
    const cleanName = `boxer-${Date.now()}-${Math.random().toString(36).substring(2, 7)}${ext}`;
    
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    const filePath = path.join(UPLOADS_DIR, cleanName);
    fs.writeFileSync(filePath, Buffer.from(base64Data, 'base64'));

    await saveUploadedFileToDb(cleanName, mimeType, base64Data);

    res.json({ success: true, url: `/uploads/${cleanName}` });
  } catch (err) {
    console.error('Error al subir imagen:', err);
    res.status(500).json({ error: 'No se pudo guardar la imagen' });
  }
});

// Endpoint de subida binaria rápida para fotos PNG/imágenes y videos de peleadores (.mp4, .webm, .mov, .ogv)
app.post('/api/upload-media', requireAuth, express.raw({ type: '*/*', limit: '150mb' }), async (req, res) => {
  try {
    const rawBuffer = req.body;
    if (!Buffer.isBuffer(rawBuffer) || rawBuffer.length === 0) {
      return res.status(400).json({ error: 'Archivo vacío o formato no válido' });
    }

    const rawFilename = req.headers['x-filename'] ? decodeURIComponent(String(req.headers['x-filename'])) : 'media.png';
    const mimeType = String(req.headers['x-mime-type'] || req.headers['content-type'] || 'application/octet-stream').split(';')[0].trim().toLowerCase();

    const allowedExtByMime = {
      'video/mp4': '.mp4',
      'video/webm': '.webm',
      'video/quicktime': '.mov',
      'video/ogg': '.ogv',
      'video/x-m4v': '.m4v',
      'image/png': '.png',
      'image/jpeg': '.jpg',
      'image/jpg': '.jpg',
      'image/webp': '.webp',
      'image/gif': '.gif',
      'image/svg+xml': '.svg'
    };

    let ext = path.extname(rawFilename).toLowerCase();
    if (!ext || ext.length > 7 || !/^\.[a-z0-9]+$/.test(ext)) {
      ext = allowedExtByMime[mimeType] || (mimeType.startsWith('video/') ? '.mp4' : '.png');
    }

    const isVideo = mimeType.startsWith('video/') || /\.(mp4|webm|mov|m4v|ogv)$/i.test(ext);
    const prefix = isVideo ? 'boxer-vid' : 'boxer';
    const cleanName = `${prefix}-${Date.now()}-${Math.random().toString(36).substring(2, 7)}${ext}`;

    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    const filePath = path.join(UPLOADS_DIR, cleanName);
    fs.writeFileSync(filePath, rawBuffer);

    // Responder de inmediato (el archivo ya está disponible en disco) y respaldar en Redis/PostgreSQL en segundo plano
    res.json({
      success: true,
      url: `/uploads/${cleanName}`,
      mimeType,
      isVideo
    });

    setImmediate(() => {
      saveUploadedFileToDb(cleanName, mimeType, rawBuffer.toString('base64')).catch((dbErr) => {
        console.error('Error respaldando archivo multimedia en BD:', dbErr.message);
      });
    });
  } catch (err) {
    console.error('Error al subir archivo multimedia:', err);
    res.status(500).json({ error: 'No se pudo guardar el archivo multimedia' });
  }
});

// ============================================================
// RUTAS API REST PARA SISTEMA DE MÚSICA Y PLAYLISTS EN STREAM
// ============================================================
app.get('/api/music', async (req, res) => {
  if (dbInitPromise) await dbInitPromise.catch(() => {});
  res.json({
    tracks: musicData.tracks,
    playlists: musicData.playlists,
    state: liveState.music
  });
});

// Subida rápida binaria de archivos de audio (.mp3, .wav, .ogg, .m4a, .flac) o portadas
app.post('/api/music/upload-file', requireAuth, express.raw({ type: '*/*', limit: '100mb' }), async (req, res) => {
  try {
    const rawBuffer = req.body;
    if (!Buffer.isBuffer(rawBuffer) || rawBuffer.length === 0) {
      return res.status(400).json({ error: 'Archivo vacío o formato no válido' });
    }
    const rawFilename = req.headers['x-filename'] ? decodeURIComponent(String(req.headers['x-filename'])) : 'track.mp3';
    const mimeType = String(req.headers['x-mime-type'] || req.headers['content-type'] || 'audio/mpeg');
    const prefix = req.headers['x-upload-kind'] === 'cover' ? 'cover' : 'music';
    let ext = path.extname(rawFilename).toLowerCase();
    if (!ext || ext.length > 7) {
      ext = prefix === 'cover' ? '.jpg' : '.mp3';
    }
    const cleanName = `${prefix}-${Date.now()}-${Math.random().toString(36).substring(2, 7)}${ext}`;

    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    const filePath = path.join(UPLOADS_DIR, cleanName);
    fs.writeFileSync(filePath, rawBuffer);

    await saveUploadedFileToDb(cleanName, mimeType, rawBuffer.toString('base64'));

    // Si es un archivo de audio, intentar extraer automáticamente la portada embebida del MP3/M4A en el servidor
    let extractedCoverUrl = '';
    if (prefix === 'music') {
      const extractedImg = extractEmbeddedCoverFromAudioBuffer(rawBuffer);
      if (extractedImg) {
        extractedCoverUrl = await saveExtractedCoverToUploads(extractedImg);
      }
    }

    res.json({
      success: true,
      url: `/uploads/${cleanName}`,
      extractedCoverUrl,
      filename: rawFilename,
      size: rawBuffer.length
    });
  } catch (err) {
    console.error('Error al subir archivo de música:', err);
    res.status(500).json({ error: 'No se pudo guardar el archivo de audio' });
  }
});

// Subida de portada o audio en Base64 JSON (respaldo y portadas extraídas de ID3)
app.post('/api/music/upload', requireAuth, async (req, res) => {
  try {
    const { dataUrl, filename, kind } = req.body || {};
    if (!dataUrl || typeof dataUrl !== 'string') {
      return res.status(400).json({ error: 'No se envió archivo en base64' });
    }
    const matches = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (!matches || matches.length !== 3) {
      return res.status(400).json({ error: 'Formato base64 no válido' });
    }
    const mimeType = matches[1] || 'audio/mpeg';
    const base64Data = matches[2];
    const prefix = kind === 'cover' || mimeType.startsWith('image/') ? 'cover' : 'music';
    let ext = filename ? path.extname(filename).toLowerCase() : '';
    if (!ext) {
      ext = prefix === 'cover' ? '.jpg' : '.mp3';
    }
    const cleanName = `${prefix}-${Date.now()}-${Math.random().toString(36).substring(2, 7)}${ext}`;

    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    const filePath = path.join(UPLOADS_DIR, cleanName);
    fs.writeFileSync(filePath, Buffer.from(base64Data, 'base64'));

    await saveUploadedFileToDb(cleanName, mimeType, base64Data);

    res.json({
      success: true,
      url: `/uploads/${cleanName}`,
      filename: filename || cleanName
    });
  } catch (err) {
    console.error('Error en /api/music/upload:', err);
    res.status(500).json({ error: 'No se pudo guardar el archivo' });
  }
});

// ============================================================
// CONVERTIDOR Y DESCARGADOR DE YOUTUBE A MP3 / AUDIO PARA STREAM
// ============================================================
function extractYouTubeVideoId(rawUrl) {
  const str = String(rawUrl || '').trim();
  if (!str) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(str)) return str;

  try {
    const parsed = new URL(str.startsWith('http') ? str : `https://${str}`);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = parsed.pathname.split('/').filter(Boolean)[0];
      if (id && /^[a-zA-Z0-9_-]{11}$/.test(id)) return id;
    }
    if (host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) {
      const vParam = parsed.searchParams.get('v');
      if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) return vParam;
      const parts = parsed.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live' || parts[0] === 'v') && parts[1]) {
        if (/^[a-zA-Z0-9_-]{11}$/.test(parts[1])) return parts[1];
      }
    }
  } catch (e) {}

  const match = str.match(/(?:v=|youtu\.be\/|\/embed\/|\/shorts\/|\/v\/)([a-zA-Z0-9_-]{11})/);
  return match ? match[1] : null;
}

function extractYouTubePlaylistId(rawUrl) {
  const str = String(rawUrl || '').trim();
  if (!str) return null;

  if (/^(?:PL|UU|FL|LP|OLAK5uy_|RD)[a-zA-Z0-9_-]{4,}$/.test(str)) {
    return str;
  }

  try {
    const parsed = new URL(str.startsWith('http') ? str : `https://${str}`);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com') || host === 'youtu.be') {
      const listParam = parsed.searchParams.get('list');
      if (listParam && /^[a-zA-Z0-9_-]{2,}$/.test(listParam)) {
        return listParam;
      }
    }
  } catch (e) {}

  const match = str.match(/[?&]list=([a-zA-Z0-9_-]{2,})/);
  return match ? match[1] : null;
}

function parseYouTubeDurationText(rawDur) {
  if (typeof rawDur === 'number' && Number.isFinite(rawDur)) return Math.max(0, Math.round(rawDur));
  const str = String(rawDur || '').trim();
  if (!str) return 0;
  if (/^\d+$/.test(str)) return Number(str);
  const parts = str.split(':').map(n => Number(n));
  if (parts.some(n => !Number.isFinite(n))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 0;
}

function extractTextFromYtNode(node) {
  if (!node) return '';
  if (typeof node === 'string') return node.trim();
  if (typeof node.simpleText === 'string') return node.simpleText.trim();
  if (Array.isArray(node.runs)) {
    return node.runs.map(r => (r && typeof r.text === 'string' ? r.text : '')).join('').trim();
  }
  if (typeof node.content === 'string') return node.content.trim();
  return '';
}

function extractLockupDurationText(lockup) {
  const overlays = lockup?.contentImage?.thumbnailViewModel?.overlays;
  if (!Array.isArray(overlays)) return '';
  for (const ov of overlays) {
    const badges = ov?.thumbnailBottomOverlayViewModel?.badges;
    if (!Array.isArray(badges)) continue;
    for (const b of badges) {
      const txt = String(b?.thumbnailBadgeViewModel?.text || '').trim();
      if (/^\d{1,2}:\d{2}(?::\d{2})?$/.test(txt)) return txt;
    }
  }
  return '';
}

function extractLockupThumbnailUrl(lockup, videoId) {
  const sources = lockup?.contentImage?.thumbnailViewModel?.image?.sources;
  if (Array.isArray(sources) && sources.length > 0) {
    const last = sources[sources.length - 1];
    if (last && typeof last.url === 'string' && last.url.trim()) return last.url.trim();
  }
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

function extractLockupArtistText(lockup) {
  const rows = lockup?.metadata?.lockupMetadataViewModel?.metadata?.contentMetadataViewModel?.metadataRows;
  if (!Array.isArray(rows) || rows.length === 0) return '';
  for (const row of rows) {
    const parts = row?.metadataParts;
    if (!Array.isArray(parts)) continue;
    for (const part of parts) {
      const txt = extractTextFromYtNode(part?.text);
      if (txt && !/visualizaciones|views|hace\s+\d+|ago|reproducciones/i.test(txt)) {
        return txt;
      }
    }
  }
  return '';
}

function isUnavailableYouTubeTitle(rawTitle) {
  const lower = String(rawTitle || '').trim().toLowerCase();
  return !lower
    || lower === '[deleted video]'
    || lower === '[private video]'
    || lower === '[video eliminado]'
    || lower === '[video privado]'
    || lower === 'deleted video'
    || lower === 'private video';
}

function pushYouTubePlaylistItem(resultState, { videoId, rawTitle, rawAuthor, duration, thumbnailUrl }) {
  if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) return;
  if (resultState.seenIds.has(videoId)) return;
  const cleanRawTitle = String(rawTitle || '').trim();
  if (isUnavailableYouTubeTitle(cleanRawTitle)) return;

  resultState.seenIds.add(videoId);
  const authorFallback = String(rawAuthor || resultState.channelTitle || 'YouTube Music').trim();
  const parsed = parseCleanYouTubeTitleAndArtist(cleanRawTitle, authorFallback);
  resultState.items.push({
    videoId,
    title: parsed.title,
    artist: parsed.artist,
    rawTitle: cleanRawTitle,
    rawAuthor: authorFallback,
    duration: parseYouTubeDurationText(duration),
    thumbnailUrl: thumbnailUrl || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
  });
}

const YT_SKIP_WALK_KEYS = new Set([
  'menu',
  'menuButton',
  'loggingContext',
  'loggingDirectives',
  'trackingParams',
  'serviceTrackingParams',
  'topbar',
  'footer',
  'responseContext',
  'frameworkUpdates',
  'actionButtons',
  'thumbnailHoverOverlayToggleActionsViewModel',
  'accessibilityContext',
  'lightColorPalette',
  'darkColorPalette'
]);

function collectYouTubePlaylistDataFromTree(rootObj, resultState) {
  if (!rootObj || typeof rootObj !== 'object') return;
  const stack = [rootObj];
  let visited = 0;

  while (stack.length > 0 && visited < 300000) {
    const node = stack.pop();
    visited++;
    if (!node || typeof node !== 'object') continue;

    if (Array.isArray(node)) {
      for (let i = node.length - 1; i >= 0; i--) {
        if (node[i] && typeof node[i] === 'object') stack.push(node[i]);
      }
      continue;
    }

    // Título / Autor de la playlist (formatos clásico y ViewModel moderno 2025/2026)
    if (!resultState.playlistTitle) {
      if (node.playlistMetadataRenderer && node.playlistMetadataRenderer.title) {
        resultState.playlistTitle = String(node.playlistMetadataRenderer.title).trim();
      } else if (node.playlistHeaderRenderer && node.playlistHeaderRenderer.title) {
        resultState.playlistTitle = extractTextFromYtNode(node.playlistHeaderRenderer.title);
      } else if (node.pageHeaderViewModel?.title?.dynamicTextViewModel?.text) {
        resultState.playlistTitle = extractTextFromYtNode(node.pageHeaderViewModel.title.dynamicTextViewModel.text);
      } else if (node.pageHeaderRenderer && node.pageHeaderRenderer.pageTitle) {
        resultState.playlistTitle = String(node.pageHeaderRenderer.pageTitle).trim();
      } else if (typeof node.title === 'string' && Array.isArray(node.contents) && node.playlistId) {
        resultState.playlistTitle = node.title.trim();
      }
    }
    if (!resultState.channelTitle) {
      if (node.playlistHeaderRenderer && node.playlistHeaderRenderer.ownerText) {
        resultState.channelTitle = extractTextFromYtNode(node.playlistHeaderRenderer.ownerText);
      } else if (node.ownerName && Array.isArray(node.contents) && node.playlistId) {
        resultState.channelTitle = extractTextFromYtNode(node.ownerName);
      } else if (node.pageHeaderViewModel?.metadata?.contentMetadataViewModel?.metadataRows) {
        const rows = node.pageHeaderViewModel.metadata.contentMetadataViewModel.metadataRows;
        for (const row of rows) {
          const parts = row?.metadataParts || [];
          for (const part of parts) {
            const avText = extractTextFromYtNode(part?.avatarStack?.avatarStackViewModel?.text);
            if (avText) {
              resultState.channelTitle = avText.replace(/^(?:de|by)\s+/i, '').trim();
              break;
            }
          }
          if (resultState.channelTitle) break;
        }
      }
    }

    // 1. Video de playlist clásico (playlistVideoRenderer o playlistPanelVideoRenderer)
    const renderer = node.playlistVideoRenderer || node.playlistPanelVideoRenderer;
    if (renderer && renderer.videoId && /^[a-zA-Z0-9_-]{11}$/.test(renderer.videoId)) {
      const thumbs = renderer.thumbnail && Array.isArray(renderer.thumbnail.thumbnails) ? renderer.thumbnail.thumbnails : [];
      const bestThumb = thumbs.length > 0 ? thumbs[thumbs.length - 1].url : '';
      pushYouTubePlaylistItem(resultState, {
        videoId: renderer.videoId,
        rawTitle: extractTextFromYtNode(renderer.title),
        rawAuthor: extractTextFromYtNode(renderer.shortBylineText) || extractTextFromYtNode(renderer.longBylineText),
        duration: renderer.lengthSeconds || extractTextFromYtNode(renderer.lengthText),
        thumbnailUrl: bestThumb
      });
    }

    // 2. Video de playlist moderno (lockupViewModel usado por YouTube desde 2025/2026)
    const lockup = node.lockupViewModel;
    if (lockup && typeof lockup === 'object') {
      const contentType = String(lockup.contentType || '');
      const vid = String(lockup.contentId || '').trim();
      const isVideoLockup = contentType === 'LOCKUP_CONTENT_TYPE_VIDEO'
        || (!contentType && /^[a-zA-Z0-9_-]{11}$/.test(vid));
      if (isVideoLockup && /^[a-zA-Z0-9_-]{11}$/.test(vid)) {
        const rawTitle = extractTextFromYtNode(lockup.metadata?.lockupMetadataViewModel?.title);
        const rawAuthor = extractLockupArtistText(lockup);
        const durText = extractLockupDurationText(lockup);
        const bestThumb = extractLockupThumbnailUrl(lockup, vid);
        pushYouTubePlaylistItem(resultState, {
          videoId: vid,
          rawTitle,
          rawAuthor,
          duration: durText,
          thumbnailUrl: bestThumb
        });
      }
    }

    // 3. Video de YouTube Music (musicResponsiveListItemRenderer)
    const musicItem = node.musicResponsiveListItemRenderer;
    if (musicItem && typeof musicItem === 'object') {
      const vid = musicItem.playlistItemData?.videoId
        || musicItem.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer?.playNavigationEndpoint?.watchEndpoint?.videoId
        || '';
      if (vid && /^[a-zA-Z0-9_-]{11}$/.test(vid)) {
        const flexCols = Array.isArray(musicItem.flexColumns) ? musicItem.flexColumns : [];
        const rawTitle = extractTextFromYtNode(flexCols[0]?.musicResponsiveListItemFlexColumnRenderer?.text);
        const rawAuthor = extractTextFromYtNode(flexCols[1]?.musicResponsiveListItemFlexColumnRenderer?.text);
        const fixedCols = Array.isArray(musicItem.fixedColumns) ? musicItem.fixedColumns : [];
        const durText = extractTextFromYtNode(fixedCols[0]?.musicResponsiveListItemFixedColumnRenderer?.text);
        const thumbs = musicItem.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];
        const bestThumb = thumbs.length > 0 ? thumbs[thumbs.length - 1].url : '';
        pushYouTubePlaylistItem(resultState, {
          videoId: vid,
          rawTitle,
          rawAuthor,
          duration: durText,
          thumbnailUrl: bestThumb
        });
      }
    }

    // Tokens de continuación (clásicos y ViewModel modernos) para playlists grandes (+100 temas)
    if (node.continuationItemRenderer && node.continuationItemRenderer.continuationEndpoint) {
      const token = node.continuationItemRenderer.continuationEndpoint?.continuationCommand?.token;
      if (token && !resultState.seenTokens.has(token)) {
        resultState.seenTokens.add(token);
        resultState.nextTokens.push(token);
      }
    } else if (node.continuationCommand && typeof node.continuationCommand.token === 'string') {
      const reqType = String(node.continuationCommand.request || '');
      if (!reqType || reqType === 'CONTINUATION_REQUEST_TYPE_BROWSE' || reqType === 'CONTINUATION_REQUEST_TYPE_WATCH_NEXT') {
        const token = node.continuationCommand.token;
        if (token && !resultState.seenTokens.has(token)) {
          resultState.seenTokens.add(token);
          resultState.nextTokens.push(token);
        }
      }
    }

    const keys = Object.keys(node);
    for (let i = keys.length - 1; i >= 0; i--) {
      const key = keys[i];
      if (YT_SKIP_WALK_KEYS.has(key)) continue;
      const val = node[key];
      if (val && typeof val === 'object') {
        stack.push(val);
      }
    }
  }
}

async function fetchYouTubePlaylistViaInnertube(playlistId, maxItems = 250) {
  const browseId = playlistId.startsWith('VL') ? playlistId : `VL${playlistId}`;
  const state = {
    playlistTitle: '',
    channelTitle: '',
    items: [],
    seenIds: new Set(),
    seenTokens: new Set(),
    nextTokens: []
  };

  const clientContext = {
    client: {
      clientName: 'WEB',
      clientVersion: '2.20250201.00.00',
      hl: 'es',
      gl: 'AR'
    }
  };

  const postBrowse = async (bodyObj) => {
    const res = await fetch('https://www.youtube.com/youtubei/v1/browse?prettyPrint=false', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Origin': 'https://www.youtube.com',
        'Referer': `https://www.youtube.com/playlist?list=${playlistId}`
      },
      body: JSON.stringify({ context: clientContext, ...bodyObj }),
      signal: AbortSignal.timeout(12000)
    });
    if (!res.ok) throw new Error(`Innertube browse HTTP ${res.status}`);
    return res.json();
  };

  const initialData = await postBrowse({ browseId });
  collectYouTubePlaylistDataFromTree(initialData, state);

  // Seguir hasta 5 páginas de continuación si la playlist tiene más de 100 temas
  let pageCount = 0;
  while (state.nextTokens.length > 0 && state.items.length < maxItems && pageCount < 5) {
    const token = state.nextTokens.shift();
    pageCount++;
    try {
      const nextData = await postBrowse({ continuation: token });
      const prevCount = state.items.length;
      collectYouTubePlaylistDataFromTree(nextData, state);
      if (state.items.length === prevCount && state.nextTokens.length === 0) break;
    } catch (e) {
      break;
    }
  }

  if (state.items.length === 0) return null;
  return {
    playlistId,
    playlistTitle: state.playlistTitle || 'Playlist de YouTube',
    channelTitle: state.channelTitle || 'YouTube',
    thumbnailUrl: state.items[0]?.thumbnailUrl || '',
    items: state.items.slice(0, maxItems)
  };
}

// Extractor vía /youtubei/v1/next (ideal para enlaces watch?v=...&list=... y Mix / Radio RD...)
async function fetchYouTubePlaylistViaInnertubeNext(videoId, playlistId, maxItems = 250) {
  if (!playlistId) return null;

  const clientContext = {
    client: {
      clientName: 'WEB',
      clientVersion: '2.20250201.00.00',
      hl: 'es',
      gl: 'AR'
    }
  };

  const payload = { context: clientContext, playlistId };
  if (videoId) payload.videoId = videoId;

  const res = await fetch('https://www.youtube.com/youtubei/v1/next?prettyPrint=false', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      'Origin': 'https://www.youtube.com',
      'Referer': videoId
        ? `https://www.youtube.com/watch?v=${videoId}&list=${playlistId}`
        : `https://www.youtube.com/playlist?list=${playlistId}`
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(12000)
  });
  if (!res.ok) throw new Error(`Innertube next HTTP ${res.status}`);
  const data = await res.json();

  // Extraer EXCLUSIVAMENTE del panel de la playlist para no mezclar recomendaciones laterales
  const playlistPanel = data?.contents?.twoColumnWatchNextResults?.playlist?.playlist
    || data?.contents?.singleColumnWatchNextResults?.playlist?.playlist
    || null;
  if (!playlistPanel) return null;

  const state = {
    playlistTitle: String(playlistPanel.title || '').trim(),
    channelTitle: extractTextFromYtNode(playlistPanel.ownerName),
    items: [],
    seenIds: new Set(),
    seenTokens: new Set(),
    nextTokens: []
  };

  collectYouTubePlaylistDataFromTree(playlistPanel, state);
  if (state.items.length === 0) return null;

  return {
    playlistId,
    playlistTitle: state.playlistTitle || 'Playlist de YouTube',
    channelTitle: state.channelTitle || 'YouTube',
    thumbnailUrl: state.items[0]?.thumbnailUrl || '',
    items: state.items.slice(0, maxItems)
  };
}

async function fetchYouTubePlaylistViaHtml(playlistId, maxItems = 250, videoId = null) {
  const urlsToTry = [];
  if (!/^RD/i.test(playlistId)) {
    urlsToTry.push({ url: `https://www.youtube.com/playlist?list=${encodeURIComponent(playlistId)}&hl=es`, scopeToPanel: false });
  }
  if (videoId) {
    urlsToTry.push({ url: `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}&list=${encodeURIComponent(playlistId)}&hl=es`, scopeToPanel: true });
  }

  for (const target of urlsToTry) {
    try {
      const res = await fetch(target.url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8',
          'Cookie': 'SOCS=CAI'
        },
        signal: AbortSignal.timeout(12000)
      });
      if (!res.ok) continue;
      const html = await res.text();

      const markerMatch = html.match(/(?:var\s+ytInitialData|window\["ytInitialData"\])\s*=\s*(\{[\s\S]*?\});\s*(?:<\/script>|var\s|window\[)/);
      if (!markerMatch || !markerMatch[1]) continue;

      const initialData = JSON.parse(markerMatch[1]);
      const rootToScan = target.scopeToPanel
        ? (initialData?.contents?.twoColumnWatchNextResults?.playlist?.playlist || null)
        : initialData;
      if (!rootToScan) continue;

      const state = {
        playlistTitle: target.scopeToPanel ? String(rootToScan.title || '').trim() : '',
        channelTitle: target.scopeToPanel ? extractTextFromYtNode(rootToScan.ownerName) : '',
        items: [],
        seenIds: new Set(),
        seenTokens: new Set(),
        nextTokens: []
      };
      collectYouTubePlaylistDataFromTree(rootToScan, state);

      if (state.items.length > 0) {
        return {
          playlistId,
          playlistTitle: state.playlistTitle || 'Playlist de YouTube',
          channelTitle: state.channelTitle || 'YouTube',
          thumbnailUrl: state.items[0]?.thumbnailUrl || '',
          items: state.items.slice(0, maxItems)
        };
      }
    } catch (e) {}
  }
  return null;
}

async function fetchYouTubePlaylistViaYtDlp(rawUrl, playlistId, maxItems = 250, videoId = null) {
  const binPath = await ensureYtDlpBinary();
  if (!binPath) return null;

  const { execFile } = require('child_process');
  const isMixPlaylist = playlistId && /^RD/i.test(playlistId);
  const targetUrl = (isMixPlaylist && videoId)
    ? `https://www.youtube.com/watch?v=${videoId}&list=${playlistId}`
    : (playlistId ? `https://www.youtube.com/playlist?list=${playlistId}` : rawUrl);

  const stdout = await new Promise((resolve, reject) => {
    execFile(
      binPath,
      [
        '--yes-playlist',
        '--flat-playlist',
        '--dump-single-json',
        '--no-warnings',
        '--playlist-end', String(maxItems),
        targetUrl
      ],
      { timeout: 25000, maxBuffer: 20 * 1024 * 1024 },
      (err, out) => {
        if (err) return reject(err);
        resolve(out);
      }
    );
  });

  const data = JSON.parse(stdout);
  const entries = Array.isArray(data.entries) ? data.entries : [];
  const seen = new Set();
  const items = [];

  for (const entry of entries) {
    if (!entry) continue;
    const vid = entry.id || extractYouTubeVideoId(entry.url || '');
    if (!vid || !/^[a-zA-Z0-9_-]{11}$/.test(vid) || seen.has(vid)) continue;
    const rawTitle = String(entry.title || '').trim();
    if (isUnavailableYouTubeTitle(rawTitle)) continue;
    seen.add(vid);
    const rawAuthor = String(entry.uploader || entry.channel || data.uploader || 'YouTube Music').trim();
    const parsed = parseCleanYouTubeTitleAndArtist(rawTitle, rawAuthor);
    items.push({
      videoId: vid,
      title: parsed.title,
      artist: parsed.artist,
      rawTitle,
      rawAuthor,
      duration: parseYouTubeDurationText(entry.duration),
      thumbnailUrl: (Array.isArray(entry.thumbnails) && entry.thumbnails.length > 0)
        ? entry.thumbnails[entry.thumbnails.length - 1].url
        : `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`
    });
    if (items.length >= maxItems) break;
  }

  if (items.length === 0) return null;
  return {
    playlistId: playlistId || data.id || '',
    playlistTitle: String(data.title || 'Playlist de YouTube').trim(),
    channelTitle: String(data.uploader || data.channel || 'YouTube').trim(),
    thumbnailUrl: items[0]?.thumbnailUrl || '',
    items
  };
}

async function fetchYouTubePlaylistInfo(rawUrl, playlistId, maxItems = 250, videoId = null) {
  const isMixPlaylist = /^RD/i.test(String(playlistId || ''));

  // Para Mix/Radio (RD...) usar /youtubei/v1/next primero porque /browse no soporta Mixes
  if (isMixPlaylist) {
    try {
      const viaNext = await fetchYouTubePlaylistViaInnertubeNext(videoId, playlistId, maxItems);
      if (viaNext && viaNext.items.length > 0) return viaNext;
    } catch (e) {
      console.warn('[YouTube Playlist] Innertube next (Mix) falló:', e.message);
    }
  } else {
    try {
      const viaInnertube = await fetchYouTubePlaylistViaInnertube(playlistId, maxItems);
      if (viaInnertube && viaInnertube.items.length > 0) return viaInnertube;
    } catch (e) {
      console.warn('[YouTube Playlist] Innertube browse falló:', e.message);
    }

    // Respaldo inmediato vía /next (excelente para enlaces watch?v=...&list=...)
    try {
      const viaNext = await fetchYouTubePlaylistViaInnertubeNext(videoId, playlistId, maxItems);
      if (viaNext && viaNext.items.length > 0) return viaNext;
    } catch (e) {
      console.warn('[YouTube Playlist] Innertube next falló:', e.message);
    }
  }

  try {
    const viaHtml = await fetchYouTubePlaylistViaHtml(playlistId, maxItems, videoId);
    if (viaHtml && viaHtml.items.length > 0) return viaHtml;
  } catch (e) {
    console.warn('[YouTube Playlist] HTML scrape falló:', e.message);
  }

  try {
    const viaYtDlp = await fetchYouTubePlaylistViaYtDlp(rawUrl, playlistId, maxItems, videoId);
    if (viaYtDlp && viaYtDlp.items.length > 0) return viaYtDlp;
  } catch (e) {
    console.warn('[YouTube Playlist] yt-dlp flat-playlist falló:', e.message);
  }

  return null;
}

function parseCleanYouTubeTitleAndArtist(rawTitle, rawChannel) {
  let channel = String(rawChannel || 'YouTube Music').trim()
    .replace(/\s*-\s*Topic$/i, '')
    .replace(/VEVO$/i, '')
    .trim();

  let cleanedTitle = String(rawTitle || 'Canción de YouTube').trim()
    .replace(/\s*[\(\[]\s*(?:official\s*(?:music\s*)?(?:video|audio|lyric\s*video|visualizer)|video\s*oficial|audio\s*oficial|letra|lyrics?|hd|4k|hq|remastered|mv|m\/v)\s*[\)\]]/gi, '')
    .replace(/\s*\|\s*(?:official\s*video|video\s*oficial).*$/i, '')
    .trim();

  let artist = channel || 'Artista Desconocido';
  let title = cleanedTitle || 'Canción de YouTube';

  const dashParts = cleanedTitle.split(/\s+[-–—]\s+/);
  if (dashParts.length >= 2 && dashParts[0].length >= 2 && dashParts[1].length >= 2) {
    artist = dashParts[0].trim();
    title = dashParts.slice(1).join(' - ').trim();
  }

  return {
    title: title || String(rawTitle || 'Canción de YouTube').trim(),
    artist: artist || 'Artista Desconocido'
  };
}

async function fetchYouTubeVideoMetadata(videoId) {
  const fallback = {
    videoId,
    title: `YouTube Track (${videoId})`,
    artist: 'YouTube Music',
    rawTitle: '',
    rawAuthor: '',
    duration: 0,
    thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
  };

  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`;
    const res = await fetch(oembedUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
      signal: AbortSignal.timeout(7000)
    });
    if (res.ok) {
      const data = await res.json();
      if (data && data.title) {
        const parsed = parseCleanYouTubeTitleAndArtist(data.title, data.author_name);
        fallback.rawTitle = data.title;
        fallback.rawAuthor = data.author_name || '';
        fallback.title = parsed.title;
        fallback.artist = parsed.artist;
        if (data.thumbnail_url) fallback.thumbnailUrl = data.thumbnail_url;
      }
    }
  } catch (e) {}

  return fallback;
}

async function downloadYouTubeThumbnailToUploads(videoId) {
  const thumbCandidates = [
    `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`
  ];

  for (const thumbUrl of thumbCandidates) {
    try {
      const res = await fetch(thumbUrl, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(8000)
      });
      if (!res.ok) continue;
      const arrBuf = await res.arrayBuffer();
      const buf = Buffer.from(arrBuf);
      if (buf.length < 1000) continue;

      const cleanName = `cover-yt-${videoId}-${Date.now()}.jpg`;
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      fs.writeFileSync(path.join(UPLOADS_DIR, cleanName), buf);
      await saveUploadedFileToDb(cleanName, 'image/jpeg', buf.toString('base64'));
      return `/uploads/${cleanName}`;
    } catch (e) {}
  }
  return '';
}

// Motor 1: Extracción directa desde YouTube Innertube (ANDROID_VR / TVHTML5_SIMPLY_EMBEDDED_PLAYER / IOS)
async function tryDownloadViaYouTubeInnertube(videoId) {
  const clients = [
    {
      name: 'ANDROID_VR',
      context: {
        client: {
          clientName: 'ANDROID_VR',
          clientVersion: '1.60.19',
          deviceMake: 'Oculus',
          deviceModel: 'Quest 3',
          androidSdkVersion: 32,
          osName: 'Android',
          osVersion: '12L',
          hl: 'es',
          gl: 'US'
        }
      },
      userAgent: 'com.google.android.apps.youtube.vr.oculus/1.60.19 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip',
      clientId: '28'
    },
    {
      name: 'TV_EMBEDDED',
      context: {
        client: {
          clientName: 'TVHTML5_SIMPLY_EMBEDDED_PLAYER',
          clientVersion: '2.0',
          hl: 'es',
          gl: 'US'
        },
        thirdParty: {
          embedUrl: 'https://www.youtube.com/'
        }
      },
      userAgent: 'Mozilla/5.0 (PlayStation; PlayStation 4/12.00) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.4 Safari/605.1.15',
      clientId: '85'
    },
    {
      name: 'IOS',
      context: {
        client: {
          clientName: 'IOS',
          clientVersion: '20.03.02',
          deviceMake: 'Apple',
          deviceModel: 'iPhone16,2',
          osName: 'iPhone',
          osVersion: '18.2.1.22C161',
          hl: 'es',
          gl: 'US'
        }
      },
      userAgent: 'com.google.ios.youtube/20.03.02 (iPhone16,2; U; CPU iOS 18_2_1 like Mac OS X;)',
      clientId: '5'
    }
  ];

  for (const clientCfg of clients) {
    try {
      const playerRes = await fetch('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': clientCfg.userAgent,
          'X-YouTube-Client-Name': clientCfg.clientId,
          'X-YouTube-Client-Version': clientCfg.context.client.clientVersion
        },
        body: JSON.stringify({
          videoId,
          context: clientCfg.context,
          contentCheckOk: true,
          racyCheckOk: true
        }),
        signal: AbortSignal.timeout(10000)
      });

      if (!playerRes.ok) continue;
      const data = await playerRes.json();
      if (!data || data.playabilityStatus?.status !== 'OK') continue;

      const durationSec = Number(data.videoDetails?.lengthSeconds) || 0;
      const rawTitle = data.videoDetails?.title || '';
      const rawAuthor = data.videoDetails?.author || '';

      const adaptive = Array.isArray(data.streamingData?.adaptiveFormats)
        ? data.streamingData.adaptiveFormats
        : [];
      const formats = Array.isArray(data.streamingData?.formats)
        ? data.streamingData.formats
        : [];

      const allAudioFormats = [...adaptive, ...formats].filter(f => f && f.url && typeof f.mimeType === 'string' && f.mimeType.startsWith('audio/'));
      if (allAudioFormats.length === 0) continue;

      // Priorizar audio/mp4 (itag 140 - m4a/aac universal en todos los navegadores y OBS) y luego audio/webm (itag 251)
      allAudioFormats.sort((a, b) => {
        const aIsMp4 = a.mimeType.includes('mp4') ? 1 : 0;
        const bIsMp4 = b.mimeType.includes('mp4') ? 1 : 0;
        if (aIsMp4 !== bIsMp4) return bIsMp4 - aIsMp4;
        return (Number(b.bitrate) || 0) - (Number(a.bitrate) || 0);
      });

      const chosen = allAudioFormats[0];
      const totalBytes = Number(chosen.contentLength) || 0;
      const isMp4 = chosen.mimeType.includes('mp4');
      const ext = isMp4 ? '.m4a' : '.webm';
      const mimeType = isMp4 ? 'audio/mp4' : 'audio/webm';

      // Descargar por bloques HTTP Range de 2MB para máxima velocidad sin throttling
      const chunks = [];
      let downloaded = 0;

      if (totalBytes > 0 && totalBytes < 65 * 1024 * 1024) {
        const chunkSize = 2 * 1024 * 1024;
        while (downloaded < totalBytes) {
          const end = Math.min(downloaded + chunkSize - 1, totalBytes - 1);
          const chunkRes = await fetch(chosen.url, {
            headers: {
              'User-Agent': clientCfg.userAgent,
              'Range': `bytes=${downloaded}-${end}`
            },
            signal: AbortSignal.timeout(20000)
          });
          if (!chunkRes.ok && chunkRes.status !== 206) {
            throw new Error(`HTTP ${chunkRes.status} en bloque de audio`);
          }
          const buf = Buffer.from(await chunkRes.arrayBuffer());
          if (buf.length === 0) break;
          chunks.push(buf);
          downloaded += buf.length;
          // Si el servidor devolvió el archivo completo de una sola vez (HTTP 200), terminar
          if (chunkRes.status === 200 && buf.length >= totalBytes * 0.9) break;
        }
      } else {
        const directRes = await fetch(chosen.url, {
          headers: { 'User-Agent': clientCfg.userAgent },
          signal: AbortSignal.timeout(45000)
        });
        if (!directRes.ok) continue;
        chunks.push(Buffer.from(await directRes.arrayBuffer()));
      }

      const fullBuffer = Buffer.concat(chunks);
      if (fullBuffer.length > 15000) {
        return {
          buffer: fullBuffer,
          ext,
          mimeType,
          duration: durationSec,
          rawTitle,
          rawAuthor,
          engine: `innertube-${clientCfg.name}`
        };
      }
    } catch (err) {
      console.warn(`[YouTube MP3] Innertube (${clientCfg.name}) falló:`, err.message);
    }
  }
  return null;
}

// Motor 2: Convertidor Cloud MP3 p.savenow.to (Loader.to Cluster con copyright=0 - salta restricciones de copyright, edad y bloqueo de IP en Railway)
async function tryDownloadViaSaveNowMp3(videoId) {
  const formatsToTry = [
    { fmt: 'mp3', ext: '.mp3', mime: 'audio/mpeg' },
    { fmt: 'm4a', ext: '.m4a', mime: 'audio/mp4' }
  ];

  for (const fmtCfg of formatsToTry) {
    try {
      const ytUrl = `https://www.youtube.com/watch?v=${videoId}`;
      const initUrl = `https://p.savenow.to/ajax/download.php?copyright=0&format=${fmtCfg.fmt}&url=${encodeURIComponent(ytUrl)}&api=dfcb6d76f2f6a9894gjkege8a4ab232222`;
      const initRes = await fetch(initUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          'Referer': 'https://en.loader.to/',
          'Origin': 'https://en.loader.to'
        },
        signal: AbortSignal.timeout(15000)
      });
      if (!initRes.ok) continue;
      const initData = await initRes.json();
      if (!initData || !initData.success || !initData.id) continue;

      const jobId = initData.id;
      const progressBaseUrl = initData.progress_url || `https://p.savenow.to/ajax/progress.php?id=${encodeURIComponent(jobId)}`;
      let downloadUrl = '';
      let zeroProgressCount = 0;

      for (let attempt = 0; attempt < 36; attempt++) {
        await new Promise(r => setTimeout(r, 1300));
        const pUrl = progressBaseUrl.includes('?') ? progressBaseUrl : `${progressBaseUrl}?id=${encodeURIComponent(jobId)}`;
        const progRes = await fetch(pUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            'Referer': 'https://en.loader.to/',
            'Origin': 'https://en.loader.to'
          },
          signal: AbortSignal.timeout(10000)
        });
        if (!progRes.ok) continue;
        const progData = await progRes.json();

        if (progData && progData.download_url && Number(progData.success) === 1) {
          downloadUrl = progData.download_url;
          break;
        }

        // Si el servidor reporta error explícito o no avanza de 0 tras varios intentos en un ID inválido
        const txt = String(progData?.text || '').toLowerCase();
        if (Number(progData?.success) < 0 || txt === 'error' || txt.includes('no file') || txt.includes('unavailable')) {
          break;
        }
        if (Number(progData?.progress) === 0 && !initData.title && !initData.info?.title) {
          zeroProgressCount++;
          if (zeroProgressCount >= 8) break;
        }
      }

      if (!downloadUrl) continue;

      const fileRes = await fetch(downloadUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Referer': 'https://en.loader.to/'
        },
        signal: AbortSignal.timeout(60000)
      });
      if (!fileRes.ok) continue;
      const buf = Buffer.from(await fileRes.arrayBuffer());
      if (buf.length > 15000) {
        return {
          buffer: buf,
          ext: fmtCfg.ext,
          mimeType: fmtCfg.mime,
          duration: 0,
          rawTitle: initData.info?.title || initData.title || '',
          rawAuthor: '',
          engine: `savenow-${fmtCfg.fmt}`
        };
      }
    } catch (err) {
      console.warn(`[YouTube MP3] SaveNow (${fmtCfg.fmt}) falló:`, err.message);
    }
  }
  return null;
}

// Motor 3: Binario autónomo yt-dlp (se auto-descarga en data/bin/ si hace falta en Windows o Linux/Railway)
let ytDlpBinaryPathPromise = null;

async function ensureYtDlpBinary() {
  if (ytDlpBinaryPathPromise) return ytDlpBinaryPathPromise;

  ytDlpBinaryPathPromise = (async () => {
    const { execFile } = require('child_process');
    const isWin = process.platform === 'win32';
    const binDir = path.join(DATA_DIR, 'bin');
    const localBinPath = path.join(binDir, isWin ? 'yt-dlp.exe' : 'yt-dlp');

    if (fs.existsSync(localBinPath)) {
      try {
        if (!isWin) fs.chmodSync(localBinPath, 0o755);
        return localBinPath;
      } catch (e) {}
    }

    // Verificar si ya está en el PATH del sistema
    const inSystemPath = await new Promise((resolve) => {
      execFile(isWin ? 'yt-dlp.exe' : 'yt-dlp', ['--version'], { timeout: 4000 }, (err) => {
        resolve(!err);
      });
    });
    if (inSystemPath) return isWin ? 'yt-dlp.exe' : 'yt-dlp';

    // Auto-descargar el binario oficial standalone de GitHub Releases (Windows o Linux x64 para Railway)
    const releaseAsset = isWin
      ? 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe'
      : (process.platform === 'darwin'
          ? 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_macos'
          : 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux');

    try {
      console.log(`[YouTube MP3] Descargando motor autónomo yt-dlp (${process.platform})...`);
      fs.mkdirSync(binDir, { recursive: true });
      const res = await fetch(releaseAsset, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(45000)
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 1000000) throw new Error('Binario incompleto');
      fs.writeFileSync(localBinPath, buf);
      if (!isWin) fs.chmodSync(localBinPath, 0o755);
      console.log(`[YouTube MP3] ✅ Motor yt-dlp listo en ${localBinPath}`);
      return localBinPath;
    } catch (e) {
      console.warn('[YouTube MP3] No se pudo auto-descargar yt-dlp:', e.message);
      ytDlpBinaryPathPromise = null;
      return null;
    }
  })();

  return ytDlpBinaryPathPromise;
}

async function tryDownloadViaYtDlpBinary(videoId) {
  try {
    const binPath = await ensureYtDlpBinary();
    if (!binPath) return null;

    const { execFile } = require('child_process');
    const tmpBase = path.join(DATA_DIR, `tmp-yt-${Date.now()}-${videoId}`);
    const ytUrl = `https://www.youtube.com/watch?v=${videoId}`;

    const args = [
      '--no-playlist',
      '--no-check-certificates',
      '--geo-bypass',
      '--age-limit', '99',
      '--no-warnings',
      '--extractor-args', 'youtube:player_client=default,tv_embedded,android_vr,mweb',
      '-f', 'bestaudio[ext=m4a]/bestaudio[ext=mp3]/bestaudio',
      '-o', `${tmpBase}.%(ext)s`,
      ytUrl
    ];

    await new Promise((resolve, reject) => {
      execFile(binPath, args, { timeout: 60000 }, (err, stdout, stderr) => {
        if (err) return reject(new Error(stderr || err.message));
        resolve(stdout);
      });
    });

    const possibleExts = ['.m4a', '.mp3', '.webm', '.opus', '.ogg'];
    for (const ext of possibleExts) {
      const candidatePath = `${tmpBase}${ext}`;
      if (fs.existsSync(candidatePath)) {
        const buf = fs.readFileSync(candidatePath);
        try { fs.unlinkSync(candidatePath); } catch (e) {}
        if (buf.length > 15000) {
          const mimeType = ext === '.mp3' ? 'audio/mpeg' : (ext === '.m4a' ? 'audio/mp4' : 'audio/webm');
          return {
            buffer: buf,
            ext: ext === '.opus' ? '.webm' : ext,
            mimeType,
            duration: 0,
            rawTitle: '',
            rawAuthor: '',
            engine: 'yt-dlp-binary'
          };
        }
      }
    }
  } catch (err) {
    console.warn('[YouTube MP3] yt-dlp falló:', err.message);
  }
  return null;
}

// Motor 4: Piped Audio Gateways
async function tryDownloadViaPipedGateways(videoId) {
  const gateways = [
    'https://api.piped.private.coffee',
    'https://pipedapi.kavin.rocks',
    'https://pipedapi.drgns.space'
  ];

  for (const gw of gateways) {
    try {
      const res = await fetch(`${gw}/streams/${videoId}`, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(9000)
      });
      if (!res.ok) continue;
      const data = await res.json();
      const streams = Array.isArray(data.audioStreams) ? data.audioStreams.filter(s => s && s.url) : [];
      if (streams.length === 0) continue;

      streams.sort((a, b) => (Number(b.bitrate) || 0) - (Number(a.bitrate) || 0));
      const best = streams.find(s => String(s.mimeType || '').includes('mp4')) || streams[0];
      const audioRes = await fetch(best.url, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(40000)
      });
      if (!audioRes.ok) continue;
      const buf = Buffer.from(await audioRes.arrayBuffer());
      if (buf.length > 15000) {
        const isMp4 = String(best.mimeType || '').includes('mp4');
        return {
          buffer: buf,
          ext: isMp4 ? '.m4a' : '.webm',
          mimeType: isMp4 ? 'audio/mp4' : 'audio/webm',
          duration: Number(data.duration) || 0,
          rawTitle: data.title || '',
          rawAuthor: data.uploader || '',
          engine: `piped (${gw})`
        };
      }
    } catch (e) {}
  }
  return null;
}

// Ejecuta varios motores en paralelo y devuelve el primero que obtenga un audio válido (sin abortar si uno devuelve null antes)
function raceFirstValidAudioResult(promises) {
  return new Promise((resolve) => {
    let pending = promises.length;
    let settled = false;
    if (pending === 0) return resolve(null);

    promises.forEach((p) => {
      Promise.resolve(p)
        .then((res) => {
          if (!settled && res && res.buffer && res.buffer.length > 15000) {
            settled = true;
            resolve(res);
            return;
          }
          pending--;
          if (!settled && pending === 0) {
            resolve(null);
          }
        })
        .catch(() => {
          pending--;
          if (!settled && pending === 0) {
            resolve(null);
          }
        });
    });
  });
}

async function downloadYouTubeAudioMultiEngine(videoId) {
  // Fase 1 (En Paralelo): SaveNow Cloud MP3 (copyright=0, salta bloqueo de IP, edad y VEVO) + YouTube Innertube Direct (ANDROID_VR / TV_EMBEDDED)
  const fastResult = await raceFirstValidAudioResult([
    tryDownloadViaSaveNowMp3(videoId),
    tryDownloadViaYouTubeInnertube(videoId)
  ]);
  if (fastResult) return fastResult;

  // Fase 2 (Respaldo Autónomo): Binario oficial yt-dlp con bypass de edad y certificados + Gateways Piped
  const fallbackResult = await raceFirstValidAudioResult([
    tryDownloadViaYtDlpBinary(videoId),
    tryDownloadViaPipedGateways(videoId)
  ]);
  if (fallbackResult) return fallbackResult;

  return null;
}

// Endpoint REST seguro para crear una nueva playlist (usado al importar playlists de YouTube)
app.post('/api/music/playlists', requireAuth, (req, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    if (!name) {
      return res.status(400).json({ error: 'Ingresa un nombre válido para la playlist' });
    }
    const newPl = {
      id: `playlist-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
      name,
      description: String(req.body?.description || '').trim(),
      trackIds: [],
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    musicData.playlists.push(newPl);
    liveState.music.activePlaylistId = newPl.id;
    saveMusicData(musicData);
    saveSettings();
    io.emit('music-data-updated', musicData);
    io.emit('state-update', liveState);
    return res.json({ success: true, playlist: newPl });
  } catch (err) {
    console.warn('[Music Playlist] Error creando playlist:', err.message);
    return res.status(500).json({ error: 'No se pudo crear la playlist' });
  }
});

// Endpoint rápido para previsualizar video individual O playlist completa al pegar un link de YouTube
app.get('/api/music/youtube-info', requireAuth, async (req, res) => {
  try {
    const rawUrl = String(req.query.url || '').trim();
    const onlyVideo = req.query.onlyVideo === '1' || req.query.onlyVideo === 'true';
    const playlistId = onlyVideo ? null : extractYouTubePlaylistId(rawUrl);
    const videoId = extractYouTubeVideoId(rawUrl);
    let playlistWarning = '';

    // 1. Si el enlace contiene una playlist (ej. /playlist?list=... o watch?v=...&list=...)
    if (playlistId) {
      const ytPlCacheKey = `bv:yt:pl:${playlistId}:${/^RD/i.test(playlistId) ? (videoId || '') : 'all'}`;
      let plInfo = await redisGetJson(ytPlCacheKey);
      let fromCache = Boolean(plInfo);
      if (!plInfo) {
        plInfo = await fetchYouTubePlaylistInfo(rawUrl, playlistId, 250, videoId);
        if (plInfo && Array.isArray(plInfo.items) && plInfo.items.length > 0) {
          redisSetJson(ytPlCacheKey, plInfo, 1800).catch(() => {}); // 30 min en Redis
        }
      }

      if (plInfo && Array.isArray(plInfo.items) && plInfo.items.length > 0) {
        const existingYtIds = new Set(
          (musicData.tracks || []).map(t => t && t.youtubeId).filter(Boolean)
        );
        const enrichedItems = plInfo.items.map(item => ({
          ...item,
          alreadyInLibrary: existingYtIds.has(item.videoId)
        }));

        return res.json({
          success: true,
          isPlaylist: true,
          cached: fromCache,
          playlistId: plInfo.playlistId,
          playlistTitle: plInfo.playlistTitle,
          channelTitle: plInfo.channelTitle,
          thumbnailUrl: plInfo.thumbnailUrl,
          totalCount: enrichedItems.length,
          videoId: videoId || null,
          items: enrichedItems
        });
      }

      // Si el link era únicamente /playlist?list=... y no pudo leerse (ej. playlist privada)
      if (!videoId) {
        return res.status(404).json({
          error: 'No se pudieron obtener los temas de esta playlist (verificá que sea pública o no listada).'
        });
      }

      playlistWarning = 'Este enlace contenía una playlist pero es privada o no se pudo leer completa; se cargó solo el tema individual.';
    }

    // 2. Enlace de video individual
    if (!videoId) {
      return res.status(400).json({ error: 'Link de YouTube no válido' });
    }
    const ytVidCacheKey = `bv:yt:vid:${videoId}`;
    let meta = await redisGetJson(ytVidCacheKey);
    if (!meta) {
      meta = await fetchYouTubeVideoMetadata(videoId);
      if (meta && meta.title && !meta.title.startsWith('YouTube Track (')) {
        redisSetJson(ytVidCacheKey, meta, 3600).catch(() => {}); // 1 hora en Redis
      }
    }
    res.json({
      success: true,
      isPlaylist: false,
      videoId,
      title: meta.title,
      artist: meta.artist,
      thumbnailUrl: meta.thumbnailUrl,
      playlistWarning
    });
  } catch (err) {
    console.warn('[YouTube Info] Error obteniendo metadatos:', err.message);
    res.status(500).json({ error: 'No se pudo obtener información del enlace de YouTube' });
  }
});

// Endpoint principal: recibe un link de YouTube, descarga el audio + portada, lo guarda en la BD y lo agrega a la playlist
app.post('/api/music/youtube', requireAuth, async (req, res) => {
  try {
    const { youtubeUrl, playlistId, customTitle, customArtist, reuseExisting } = req.body || {};
    const videoId = extractYouTubeVideoId(youtubeUrl);
    if (!videoId) {
      return res.status(400).json({
        error: 'El link de YouTube no es válido. Pega un enlace como https://www.youtube.com/watch?v=... o https://youtu.be/...'
      });
    }

    const targetPlaylistId = playlistId || liveState.music.activePlaylistId || 'playlist-default';

    // Si el tema ya existe en la biblioteca (útil al importar playlists), vincularlo al instante sin re-descargar
    if (reuseExisting) {
      const existingTrack = (musicData.tracks || []).find(t => t && t.youtubeId === videoId);
      if (existingTrack) {
        musicData.playlists.forEach(pl => {
          if (pl.id === targetPlaylistId || (targetPlaylistId === '__all__' && pl.id === 'playlist-default')) {
            if (!pl.trackIds.includes(existingTrack.id)) {
              pl.trackIds.push(existingTrack.id);
              pl.updatedAt = Date.now();
            }
          }
        });
        saveMusicData(musicData);
        io.emit('music-data-updated', musicData);
        return res.json({
          success: true,
          reused: true,
          track: existingTrack,
          engine: 'library-cache'
        });
      }
    }

    console.log(`[YouTube MP3] Iniciando descarga para videoId=${videoId}...`);

    // 1. Obtener metadatos y descargar la miniatura oficial como portada en paralelo con el audio
    const [meta, coverUrl, audioResult] = await Promise.all([
      fetchYouTubeVideoMetadata(videoId),
      downloadYouTubeThumbnailToUploads(videoId),
      downloadYouTubeAudioMultiEngine(videoId)
    ]);

    if (!audioResult || !audioResult.buffer || audioResult.buffer.length < 10000) {
      return res.status(502).json({
        error: 'No se pudo extraer el audio de este video de YouTube (puede tener restricción de edad o derechos). Prueba con otro link del mismo tema.'
      });
    }

    console.log(`[YouTube MP3] ✅ Audio descargado (${Math.round(audioResult.buffer.length / 1024)} KB) vía motor: ${audioResult.engine}`);

    // Si oEmbed no devolvió título pero el motor de descarga sí, parsear de ahí
    let finalTitle = String(customTitle || '').trim();
    let finalArtist = String(customArtist || '').trim();

    if (!finalTitle || !finalArtist) {
      const parsedFromEngine = audioResult.rawTitle
        ? parseCleanYouTubeTitleAndArtist(audioResult.rawTitle, audioResult.rawAuthor || meta.rawAuthor)
        : null;
      if (!finalTitle) {
        finalTitle = (meta.title && !meta.title.startsWith('YouTube Track ('))
          ? meta.title
          : (parsedFromEngine ? parsedFromEngine.title : meta.title);
      }
      if (!finalArtist) {
        finalArtist = (meta.artist && meta.artist !== 'YouTube Music')
          ? meta.artist
          : (parsedFromEngine ? parsedFromEngine.artist : meta.artist);
      }
    }

    // 2. Guardar el archivo de audio en public/uploads/ y en PostgreSQL (uploaded_files)
    const ext = audioResult.ext || '.mp3';
    const mimeType = audioResult.mimeType || 'audio/mpeg';
    const cleanFilename = `music-yt-${Date.now()}-${videoId}${ext}`;

    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    const filePath = path.join(UPLOADS_DIR, cleanFilename);
    fs.writeFileSync(filePath, audioResult.buffer);

    await saveUploadedFileToDb(cleanFilename, mimeType, audioResult.buffer.toString('base64'));

    // 3. Crear la canción en la biblioteca y agregarla directamente a la playlist elegida
    const newTrack = {
      id: `track-yt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      title: finalTitle || 'Canción de YouTube',
      artist: finalArtist || 'Artista Desconocido',
      album: 'YouTube Stream',
      duration: Number(audioResult.duration) || Number(meta.duration) || 0,
      url: `/uploads/${cleanFilename}`,
      coverUrl: coverUrl || meta.thumbnailUrl || '',
      filename: `${finalTitle}${ext}`,
      youtubeId: videoId,
      source: 'youtube',
      createdAt: Date.now()
    };

    musicData.tracks.push(newTrack);

    musicData.playlists.forEach(pl => {
      if (pl.id === targetPlaylistId || (targetPlaylistId === '__all__' && pl.id === 'playlist-default')) {
        if (!pl.trackIds.includes(newTrack.id)) {
          pl.trackIds.push(newTrack.id);
          pl.updatedAt = Date.now();
        }
      }
    });

    if (!liveState.music.currentTrackId) {
      liveState.music.currentTrackId = newTrack.id;
      liveState.music.currentTrack = { ...newTrack };
      saveSettings();
      io.emit('state-update', liveState);
    }

    saveMusicData(musicData);
    io.emit('music-data-updated', musicData);

    res.json({
      success: true,
      track: newTrack,
      engine: audioResult.engine
    });
  } catch (err) {
    console.error('[YouTube MP3] Error convirtiendo link de YouTube:', err);
    res.status(500).json({
      error: err.message || 'Ocurrió un error al descargar y convertir la canción de YouTube'
    });
  }
});

// Rutas directas para OBS y Host
app.get('/overlay', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'overlay.html'));
});

// Rutas de Sistema Multicam / Videollamada
app.get(['/multicam', '/overlay-multicam'], (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'multicam.html'));
});

app.get(['/guest', '/call', '/join', '/invitado'], (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'guest.html'));
});

// Ruta pública adaptada para teléfonos: Botón de Emergencia / Juego Activo por Equipos
app.get(['/buzzer', '/jugar', '/trivia', '/equipos'], (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'buzzer.html'));
});

// Rutas públicas: La Velada del Caos — Cronómetro TV y Contador de Puntos Móvil (Reglamento Oficial 1v1)
app.get(['/velada-timer', '/tv', '/timer'], (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'velada-timer.html'));
});

app.get(['/velada-puntos', '/puntos', '/juez'], (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'velada-puntos.html'));
});

// ============================================================
// MOTOR OFICIAL "LA VELADA DEL CAOS" (MODALIDAD 1V1 • REGLAMENTO OFICIAL)
// 3 Rounds de 1:30 (90s) • Descanso 1:00 (60s) • Ruleta cada 30s (4 desafíos oficiales)
// Sin bonos extra • +1 pt por golpe válido cumpliendo desafío • Victoria por TKO / Jueces / Descalificación
// ============================================================
const VELADA_OFFICIAL_RULES = [
  {
    id: 'el_manco',
    name: 'El Manco',
    description: 'Una mano a la espalda o pegada al cuerpo. Solo se permite pelear y puntuar conectando con la mano libre.',
    scoringNote: '1 pt por golpe válido (0 pts si incumple)',
    color: '#ef4444',
    icon: '🥊'
  },
  {
    id: 'solo_jab',
    name: 'Solo Jab',
    description: 'Solo se permiten y puntúan los golpes rectos con la mano adelantada. Ganchos y cruzados están prohibidos y valen 0 puntos.',
    scoringNote: '1 pt por golpe válido (0 pts si incumple)',
    color: '#00ff66',
    icon: '⚡'
  },
  {
    id: 'cuerpo_a_cuerpo',
    name: 'Cuerpo a Cuerpo',
    description: 'Prohibidos estrictamente los golpes a la cabeza. Únicamente suman puntos los impactos limpios conectados al torso.',
    scoringNote: '1 pt por golpe válido (0 pts si incumple)',
    color: '#f59e0b',
    icon: '🛡️'
  },
  {
    id: 'pies_cemento',
    name: 'Pies de Cemento',
    description: 'Para que los golpes conectados sumen puntos, el peleador debe mantener al menos un pie dentro de la marca central del ring al impactar.',
    scoringNote: '1 pt por golpe válido (0 pts fuera de zona)',
    color: '#38bdf8',
    icon: '🧱'
  }
];

function createInitialVeladaState(preserveMeta = null) {
  return {
    isOverlayActive: preserveMeta ? Boolean(preserveMeta.isOverlayActive) : false,
    redFighter: (preserveMeta && preserveMeta.redFighter) || 'Esquina Roja',
    blueFighter: (preserveMeta && preserveMeta.blueFighter) || 'Esquina Azul',
    phase: 'idle', // 'idle' | 'fighting' | 'paused' | 'rest' | 'protection' | 'recovery' | 'finished'
    currentRound: 1,
    maxRounds: 3,
    roundDuration: 90,
    roundTimeLeft: 90,
    restDuration: 60,
    restTimeLeft: 60,
    rouletteInterval: 30,
    rouletteTimeLeft: 30,
    currentRule: null,
    rouletteSpinning: false,
    protectionCount: 0,
    protectionRunning: false,
    recoveryTimeLeft: 0,
    recoveryRunning: false,
    scores: {
      red: 0,
      blue: 0
    },
    winnerDeclaration: null,
    bannerAlert: null,
    rules: VELADA_OFFICIAL_RULES,
    connectedDevices: 1,
    history: []
  };
}

let veladaState = createInitialVeladaState();
let veladaSpinTimer = null;

function logVeladaEvent(text) {
  const time = new Date().toLocaleTimeString('es-AR', { hour12: false });
  veladaState.history.unshift({ time, text });
  if (veladaState.history.length > 40) veladaState.history.pop();
}

function broadcastVeladaState() {
  if (io && io.engine) {
    veladaState.connectedDevices = io.engine.clientsCount || 1;
  }
  io.emit('velada-state', veladaState);
}

function pickNextVeladaRule() {
  let pool = VELADA_OFFICIAL_RULES.filter(r => !veladaState.currentRule || r.id !== veladaState.currentRule.id);
  if (pool.length === 0) pool = VELADA_OFFICIAL_RULES;
  return pool[Math.floor(Math.random() * pool.length)];
}

const VELADA_SPIN_MS = 2200;

function executeVeladaRouletteSpin(forcedRule = null) {
  const chosenRule = forcedRule || pickNextVeladaRule();
  if (!chosenRule) return;

  if (veladaSpinTimer) {
    clearTimeout(veladaSpinTimer);
    veladaSpinTimer = null;
  }

  veladaState.rouletteSpinning = true;
  io.emit('velada-spin', { rule: chosenRule, duration: VELADA_SPIN_MS });
  logVeladaEvent(`🎰 Giro de Ruleta del Caos: ${chosenRule.name}`);
  broadcastVeladaState();

  veladaSpinTimer = setTimeout(() => {
    veladaSpinTimer = null;
    veladaState.currentRule = chosenRule;
    veladaState.rouletteSpinning = false;
    io.emit('velada-sound', 'rule_selected');
    logVeladaEvent(`⚡ Desafío activo (30s): "${chosenRule.name}" — 1 pt por golpe válido`);
    broadcastVeladaState();
  }, VELADA_SPIN_MS);
}

function handleVeladaRoundEnd() {
  io.emit('velada-sound', 'bell');
  logVeladaEvent(`🔔 Campana: Fin del Round ${veladaState.currentRound}`);

  if (veladaSpinTimer) {
    clearTimeout(veladaSpinTimer);
    veladaSpinTimer = null;
  }
  veladaState.rouletteSpinning = false;
  veladaState.currentRule = null;

  if (veladaState.currentRound < veladaState.maxRounds) {
    veladaState.phase = 'rest';
    veladaState.restTimeLeft = veladaState.restDuration;
    veladaState.bannerAlert = {
      title: `DESCANSO — ROUND ${veladaState.currentRound} FINALIZADO`,
      message: '1 minuto de hidratación y asistencia en esquinas. Reloj y ruleta en pausa.',
      type: 'info'
    };
    io.emit('velada-banner', veladaState.bannerAlert);
  } else {
    veladaState.phase = 'finished';
    io.emit('velada-sound', 'triple_bell');
    veladaState.bannerAlert = {
      title: 'COMBATE FINALIZADO',
      message: '3 rounds completados. Esperando Decisión de los Jueces.',
      type: 'info'
    };
    io.emit('velada-banner', veladaState.bannerAlert);
    logVeladaEvent('🏆 3 Rounds completados. Decisión de los Jueces pendiente.');
  }
}

function handleVeladaRestEnd() {
  veladaState.currentRound += 1;
  veladaState.phase = 'fighting';
  veladaState.roundTimeLeft = veladaState.roundDuration;
  veladaState.rouletteTimeLeft = veladaState.rouletteInterval;
  veladaState.currentRule = null;
  veladaState.rouletteSpinning = false;
  veladaState.bannerAlert = null;

  io.emit('velada-sound', 'bell');
  logVeladaEvent(`🥊 Campana de Nuevo Round: Inicio del Round ${veladaState.currentRound} (1er giro en 30s)`);
  broadcastVeladaState();
}

setInterval(() => {
  if (veladaState.phase === 'fighting') {
    if (veladaState.roundTimeLeft > 0) {
      veladaState.roundTimeLeft -= 1;
      veladaState.rouletteTimeLeft -= 1;

      if (veladaState.roundTimeLeft === 10) {
        io.emit('velada-sound', 'tablillas');
        logVeladaEvent('🪵 ¡Últimos 10 segundos del asalto! (Tablillas)');
      }

      if (veladaState.rouletteTimeLeft <= 0 && veladaState.roundTimeLeft > 5) {
        veladaState.rouletteTimeLeft = veladaState.rouletteInterval;
        executeVeladaRouletteSpin();
        return;
      }

      if (veladaState.roundTimeLeft <= 0) {
        handleVeladaRoundEnd();
      }
    }
    broadcastVeladaState();
  } else if (veladaState.phase === 'rest') {
    if (veladaState.restTimeLeft > 0) {
      veladaState.restTimeLeft -= 1;
      if (veladaState.restTimeLeft === 10) {
        veladaState.bannerAlert = {
          title: '¡SEGUNDOS AFUERA!',
          message: 'Asistentes despejan el ring y ambos peleadores se colocan el bucal.',
          type: 'warning'
        };
        io.emit('velada-sound', 'tablillas');
        io.emit('velada-banner', veladaState.bannerAlert);
        logVeladaEvent('⚠️ ¡Segundos Afuera! 10s para el próximo round.');
      }
      if (veladaState.restTimeLeft <= 0) {
        handleVeladaRestEnd();
        return;
      }
    }
    broadcastVeladaState();
  } else if (veladaState.phase === 'protection' && veladaState.protectionRunning) {
    if (veladaState.protectionCount > 0) {
      veladaState.protectionCount -= 1;
      io.emit('velada-sound', 'tick');
      if (veladaState.protectionCount <= 0) {
        veladaState.protectionRunning = false;
        veladaState.phase = 'fighting';
        io.emit('velada-sound', 'bell');
        logVeladaEvent('🛡️ Cuenta de protección (8s) completada. ¡Combate reanudado ("¡BOX!")!');
      }
    }
    broadcastVeladaState();
  } else if (veladaState.phase === 'recovery' && veladaState.recoveryRunning) {
    if (veladaState.recoveryTimeLeft > 0) {
      veladaState.recoveryTimeLeft -= 1;
      if (veladaState.recoveryTimeLeft <= 0) {
        veladaState.recoveryRunning = false;
        veladaState.phase = 'paused';
        io.emit('velada-sound', 'tablillas');
        logVeladaEvent('🩹 Recuperación de 1 minuto finalizada. Listo para reanudar ("¡BOX!").');
      }
    }
    broadcastVeladaState();
  }
}, 1000);

function processVeladaAction(action, data = {}) {
  switch (action) {
    case 'toggle_overlay':
      veladaState.isOverlayActive = typeof data.active === 'boolean'
        ? data.active
        : !veladaState.isOverlayActive;
      logVeladaEvent(veladaState.isOverlayActive
        ? '📡 HUD de Combate y Ruleta ACTIVADO en /overlay'
        : '👁️ HUD de Combate y Ruleta OCULTADO de /overlay');
      break;

    case 'update_fighters':
      if (typeof data.redFighter === 'string' && data.redFighter.trim()) {
        veladaState.redFighter = data.redFighter.trim();
      }
      if (typeof data.blueFighter === 'string' && data.blueFighter.trim()) {
        veladaState.blueFighter = data.blueFighter.trim();
      }
      logVeladaEvent(`🥊 Peleadores actualizados: ${veladaState.redFighter} (Rojo) vs ${veladaState.blueFighter} (Azul)`);
      break;

    case 'start_combat':
      if (veladaState.phase === 'idle' || veladaState.phase === 'finished') {
        veladaState.phase = 'fighting';
        veladaState.currentRound = 1;
        veladaState.roundTimeLeft = veladaState.roundDuration;
        veladaState.rouletteTimeLeft = veladaState.rouletteInterval;
        veladaState.currentRule = null;
        veladaState.rouletteSpinning = false;
        veladaState.protectionRunning = false;
        veladaState.protectionCount = 0;
        veladaState.recoveryRunning = false;
        veladaState.recoveryTimeLeft = 0;
        veladaState.winnerDeclaration = null;
        veladaState.bannerAlert = null;
        io.emit('velada-sound', 'bell');
        logVeladaEvent('🔥 ¡Combate 1v1 iniciado! Round 1 (1:30 — 1er giro en 30s)');
      } else if (veladaState.phase === 'paused' || veladaState.phase === 'recovery') {
        veladaState.phase = 'fighting';
        veladaState.recoveryRunning = false;
        veladaState.recoveryTimeLeft = 0;
        io.emit('velada-sound', 'bell');
        logVeladaEvent('▶️ Combate reanudado ("¡BOX!")');
      }
      break;

    case 'pause_combat':
      if (veladaState.phase === 'fighting') {
        veladaState.phase = 'paused';
        io.emit('velada-sound', 'tablillas');
        logVeladaEvent('⏸️ Combate pausado ("¡STOP!")');
      }
      break;

    case 'resume_combat':
      if (veladaState.phase === 'paused' || veladaState.phase === 'protection' || veladaState.phase === 'recovery') {
        veladaState.phase = 'fighting';
        veladaState.protectionRunning = false;
        veladaState.protectionCount = 0;
        veladaState.recoveryRunning = false;
        veladaState.recoveryTimeLeft = 0;
        io.emit('velada-sound', 'bell');
        logVeladaEvent('▶️ Combate reanudado ("¡BOX!")');
      }
      break;

    case 'restart_round':
      if (veladaSpinTimer) {
        clearTimeout(veladaSpinTimer);
        veladaSpinTimer = null;
      }
      veladaState.roundTimeLeft = veladaState.roundDuration;
      veladaState.rouletteTimeLeft = veladaState.rouletteInterval;
      veladaState.phase = 'paused';
      veladaState.currentRule = null;
      veladaState.rouletteSpinning = false;
      veladaState.protectionRunning = false;
      veladaState.recoveryRunning = false;
      logVeladaEvent(`🔄 Round ${veladaState.currentRound} reiniciado a 01:30`);
      break;

    case 'set_round': {
      const r = parseInt(data.roundNum || data, 10);
      if (r >= 1 && r <= veladaState.maxRounds) {
        if (veladaSpinTimer) {
          clearTimeout(veladaSpinTimer);
          veladaSpinTimer = null;
        }
        veladaState.currentRound = r;
        veladaState.roundTimeLeft = veladaState.roundDuration;
        veladaState.rouletteTimeLeft = veladaState.rouletteInterval;
        veladaState.phase = 'paused';
        veladaState.currentRule = null;
        veladaState.rouletteSpinning = false;
        logVeladaEvent(`🔢 Salto manual a Round ${r} / ${veladaState.maxRounds}`);
      }
      break;
    }

    case 'trigger_spin': {
      const ruleId = typeof data === 'string' ? data : (data && data.ruleId);
      const forced = ruleId ? VELADA_OFFICIAL_RULES.find(item => item.id === ruleId) : null;
      veladaState.rouletteTimeLeft = veladaState.rouletteInterval;
      executeVeladaRouletteSpin(forced || null);
      return;
    }

    case 'score_delta': {
      const side = data.side === 'red' ? 'red' : (data.side === 'blue' ? 'blue' : null);
      const delta = parseInt(data.delta, 10);
      if (!side || !delta || isNaN(delta)) break;
      const nextVal = Math.max(0, (veladaState.scores[side] || 0) + delta);
      veladaState.scores[side] = nextVal;
      const fighterName = side === 'red' ? veladaState.redFighter : veladaState.blueFighter;
      if (delta > 0) {
        io.emit('velada-sound', 'point');
        logVeladaEvent(`🥊 +${delta} pt válido para ${fighterName} (Total: ${nextVal})`);
      } else {
        logVeladaEvent(`✏️ Corrección (${delta} pt) para ${fighterName} (Total: ${nextVal})`);
      }
      break;
    }

    case 'start_protection':
      veladaState.phase = 'protection';
      veladaState.protectionCount = 8;
      veladaState.protectionRunning = true;
      veladaState.recoveryRunning = false;
      io.emit('velada-sound', 'tablillas');
      logVeladaEvent('🛡️ Cuenta de Protección (8 segundos) iniciada por el árbitro.');
      break;

    case 'stop_protection':
      veladaState.protectionRunning = false;
      veladaState.protectionCount = 0;
      if (veladaState.phase === 'protection') veladaState.phase = 'paused';
      logVeladaEvent('🛡️ Cuenta de protección cancelada.');
      break;

    case 'start_recovery':
      veladaState.phase = 'recovery';
      veladaState.recoveryTimeLeft = 60;
      veladaState.recoveryRunning = true;
      veladaState.protectionRunning = false;
      io.emit('velada-sound', 'tablillas');
      veladaState.bannerAlert = {
        title: 'RECUPERACIÓN (HASTA 1 MIN)',
        message: 'Pausa por golpe bajo o falta accidental. Reloj y ruleta detenidos.',
        type: 'warning'
      };
      io.emit('velada-banner', veladaState.bannerAlert);
      logVeladaEvent('🩹 Recuperación por golpe bajo / falta accidental (1:00).');
      break;

    case 'test_sound':
      if (data.sound === 'bell') io.emit('velada-sound', 'bell');
      else if (data.sound === 'tablillas') io.emit('velada-sound', 'tablillas');
      break;

    case 'banner_alert':
      if (data && data.title) {
        veladaState.bannerAlert = {
          title: String(data.title).slice(0, 80),
          message: String(data.message || '').slice(0, 160),
          type: data.type || 'warning'
        };
        io.emit('velada-banner', veladaState.bannerAlert);
        logVeladaEvent(`📢 Alerta en stream: ${veladaState.bannerAlert.title}`);
      }
      break;

    case 'proclaim_winner': {
      const winner = data.winner === 'red' ? 'red' : (data.winner === 'blue' ? 'blue' : 'draw');
      const winnerName = winner === 'red'
        ? veladaState.redFighter
        : (winner === 'blue' ? veladaState.blueFighter : 'EMPATE TÉCNICO');
      veladaState.phase = 'finished';
      veladaState.protectionRunning = false;
      veladaState.recoveryRunning = false;
      veladaState.winnerDeclaration = {
        winner,
        winnerName,
        method: data.method || 'Decisión de los Jueces',
        redScore: veladaState.scores.red,
        blueScore: veladaState.scores.blue,
        notes: data.notes || ''
      };
      io.emit('velada-sound', 'victory');
      logVeladaEvent(`🏆 GANADOR OFICIAL: ${winnerName} (${veladaState.winnerDeclaration.method})`);
      break;
    }

    case 'clear_winner':
      veladaState.winnerDeclaration = null;
      break;

    case 'reset_all':
      if (veladaSpinTimer) {
        clearTimeout(veladaSpinTimer);
        veladaSpinTimer = null;
      }
      veladaState = createInitialVeladaState({
        isOverlayActive: veladaState.isOverlayActive,
        redFighter: veladaState.redFighter,
        blueFighter: veladaState.blueFighter
      });
      logVeladaEvent('🔄 Combate reiniciado a Round 1 (01:30) y marcador 0 - 0.');
      break;
  }

  broadcastVeladaState();
}

app.get('/api/velada/state', (req, res) => {
  if (io && io.engine) {
    veladaState.connectedDevices = io.engine.clientsCount || 1;
  }
  res.json(veladaState);
});

// Endpoint público solo para sumar/restar puntos desde /velada-puntos (juez en teléfono)
app.post('/api/velada/score', (req, res) => {
  const { side, delta } = req.body || {};
  if ((side !== 'red' && side !== 'blue') || (delta !== 1 && delta !== -1)) {
    return res.status(400).json({ error: 'Parámetros de puntaje inválidos' });
  }
  processVeladaAction('score_delta', { side, delta });
  res.json({ success: true, state: veladaState });
});

// Endpoint protegido para acciones de control del moderador/host
app.post('/api/velada/action', requireAuth, (req, res) => {
  const { action, payload } = req.body || {};
  if (!action) return res.status(400).json({ error: 'Acción requerida' });
  processVeladaAction(action, payload || {});
  res.json({ success: true, state: veladaState });
});

app.get('/api/multicam/state', (req, res) => {
  res.json({
    settings: multicamSettings,
    rooms: {
      main: getRoomPeers('main')
    }
  });
});

// Endpoint de diagnóstico del estado de PostgreSQL / SQL
app.get('/api/db-status', async (req, res) => {
  if (dbInitPromise) await dbInitPromise.catch(() => {});
  const hasPgEnv = !!(
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.DATABASE_PUBLIC_URL ||
    process.env.DATABASE_PRIVATE_URL ||
    process.env.PGHOST
  );
  const dbInfo = {
    hasDatabaseUrl: hasPgEnv,
    isPostgresConnected: isDbReady,
    storageType: isDbReady ? 'PostgreSQL (Cloud SQL)' : 'Local JSON Files (data/)',
    serverUptimeSeconds: Math.round(process.uptime()),
    nodeEnv: process.env.NODE_ENV || 'production'
  };

  if (dbPool && isDbReady) {
    try {
      const result = await dbPool.query('SELECT key, updated_at FROM app_storage');
      dbInfo.storedKeys = result.rows;
    } catch (e) {
      dbInfo.queryError = e.message;
    }
  }

  res.json(dbInfo);
});

app.post('/api/multicam/settings', requireAuth, (req, res) => {
  multicamSettings = { ...multicamSettings, ...req.body };
  saveMulticamSettings();
  io.emit('multicam-settings-updated', multicamSettings);
  res.json({ success: true, settings: multicamSettings });
});

app.post('/api/multicam/upload-avatar', async (req, res) => {
  try {
    const { imageBase64, filename } = req.body;
    if (!imageBase64) {
      return res.status(400).json({ error: 'No se envió imagen' });
    }
    const matches = imageBase64.match(/^data:image\/([A-Za-z-+\/]+);base64,(.+)$/);
    if (!matches || matches.length !== 3) {
      return res.status(400).json({ error: 'Formato de imagen inválido' });
    }
    const mimeType = `image/${matches[1]}`;
    const base64Data = matches[2];
    const extension = matches[1] === 'jpeg' ? 'jpg' : matches[1].replace('svg+xml', 'svg');
    const cleanName = `avatar-${Date.now()}-${Math.round(Math.random() * 1e5)}.${extension}`;
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    const filePath = path.join(UPLOADS_DIR, cleanName);
    fs.writeFileSync(filePath, Buffer.from(base64Data, 'base64'));
    await saveUploadedFileToDb(cleanName, mimeType, base64Data);
    res.json({ success: true, url: `/uploads/${cleanName}` });
  } catch (err) {
    console.error('Error al subir avatar de invitado:', err);
    res.status(500).json({ error: 'No se pudo guardar la imagen' });
  }
});

app.post('/api/master-mute', requireAuth, (req, res) => {
  const nextMuted = (req.body && typeof req.body.muted === 'boolean')
    ? req.body.muted
    : !liveState.masterMuted;
  liveState.masterMuted = nextMuted;
  multicamSettings.audioMutedOverall = nextMuted;
  saveSettings();
  saveMulticamSettings();
  const currentPeers = getRoomPeers('main');
  io.emit('state-update', liveState);
  io.emit('multicam-settings-updated', multicamSettings);
  io.emit('master-mute-changed', { muted: nextMuted });
  io.emit('multicam-peers-updated', { roomId: 'main', peers: currentPeers });
  io.emit('multicam-admin-peers-updated', { roomId: 'main', peers: currentPeers });
  res.json({ success: true, muted: nextMuted });
});

// WebSockets en tiempo real
io.on('connection', async (socket) => {
  if (dbInitPromise) {
    try {
      await dbInitPromise;
    } catch (e) {}
  }

  // Verificar si el socket pertenece a un usuario autenticado (Usuario Nivel 1 o MODS)
  // El overlay (/overlay) y /guest pueden conectarse sin sesión, pero NO pueden ejecutar comandos de control del stream
  const isAuthorized = () => !!getAuthenticatedUserFromSocket(socket);
  const currentUser = getAuthenticatedUserFromSocket(socket);
  socket.user = currentUser;

  socket.emit('state-update', liveState);
  socket.emit('presenters-updated', presenters);
  socket.emit('fights-updated', fights);
  socket.emit('questions-updated', questions);
  socket.emit('music-data-updated', musicData);
  socket.emit('multicam-settings-updated', multicamSettings);
  socket.emit('master-mute-changed', { muted: !!liveState.masterMuted });
  if (currentUser) {
    socket.emit('auth-user', currentUser);
    socket.emit('users-updated', users.map(sanitizeUser));
    socket.emit('mods-chat-history', modsChatHistory);
    socket.emit('admin-presence-updated', liveState.adminPresence);
    if (currentUser.level === 'nivel_1') {
      adminSocketsPresence.set(socket.id, {
        status: 'online_panel',
        activeTab: 'main',
        username: currentUser.displayName || currentUser.username || 'Admin',
        updatedAt: Date.now()
      });
      recomputeAdminPresence();
    }
  }

  // Mute Maestro Global (Silenciar o activar todo el audio de la app en OBS)
  socket.on('toggle-master-mute', (payload, callback) => {
    if (!isAuthorized()) return;
    const nextMuted = (payload && typeof payload.muted === 'boolean')
      ? payload.muted
      : !liveState.masterMuted;
    liveState.masterMuted = nextMuted;
    multicamSettings.audioMutedOverall = nextMuted;
    saveSettings();
    saveMulticamSettings();
    const currentPeers = getRoomPeers('main');
    io.emit('state-update', liveState);
    io.emit('multicam-settings-updated', multicamSettings);
    io.emit('master-mute-changed', { muted: nextMuted });
    io.emit('multicam-peers-updated', { roomId: 'main', peers: currentPeers });
    io.emit('multicam-admin-peers-updated', { roomId: 'main', peers: currentPeers });
    if (typeof callback === 'function') {
      callback({ success: true, muted: nextMuted });
    }
  });

  // 1. Preparar un slot (Queue / Preview sin mostrarlo en stream)
  socket.on('prepare-slot', (data) => {
    if (!isAuthorized()) return;
    let target = data.presenter;
    if (!target && data.id) {
      target = presenters.find(p => p.id === data.id);
    }
    const targetSlot = (data.slot === 'right') ? 'right' : 'left';
    liveState.queue[targetSlot] = target || null;
    saveSettings();
    io.emit('state-update', liveState);
  });

  // 2. Lanzar a en vivo lo que ya está preparado
  socket.on('launch-prepared', (data) => {
    if (!isAuthorized()) return;
    const slot = data.slot || 'both';
    const autoHide = (data.autoHideSeconds !== undefined) ? data.autoHideSeconds : liveState.defaultAutoHide;

    if (slot === 'left' || slot === 'both') {
      if (liveState.queue.left) {
        triggerShowSlot('left', liveState.queue.left, autoHide);
      }
    }
    if (slot === 'right' || slot === 'both') {
      if (liveState.queue.right) {
        triggerShowSlot('right', liveState.queue.right, autoHide);
      }
    }
  });

  // 3. Lanzar directo
  socket.on('show-slot', (data) => {
    if (!isAuthorized()) return;
    let target = data.presenter;
    if (!target && data.id) {
      target = presenters.find(p => p.id === data.id);
    }
    if (target) {
      const autoHide = (data.autoHideSeconds !== undefined) ? data.autoHideSeconds : liveState.defaultAutoHide;
      triggerShowSlot(data.slot || 'left', target, autoHide);
    }
  });

  socket.on('show-both', (data) => {
    if (!isAuthorized()) return;
    const autoHide = (data.autoHideSeconds !== undefined) ? data.autoHideSeconds : liveState.defaultAutoHide;
    if (data.leftPresenter) {
      triggerShowSlot('left', data.leftPresenter, autoHide);
    }
    if (data.rightPresenter) {
      triggerShowSlot('right', data.rightPresenter, autoHide);
    }
  });

  // 4. Ocultar overlays
  socket.on('hide-slot', (slot) => {
    if (!isAuthorized()) return;
    triggerHideSlot(slot || 'left');
  });

  socket.on('hide-all', () => {
    if (!isAuthorized()) return;
    triggerHideSlot('all');
  });

  // 5. Escenas de pantalla completa (Ya volvemos, Empezando, Finalizado)
  socket.on('show-scene', (data) => {
    if (!isAuthorized()) return;
    liveState.scene = {
      isActive: true,
      type: data.type || 'brb',
      title: data.title || '',
      subtitle: data.subtitle || '',
      startedAt: Date.now()
    };
    io.emit('state-update', liveState);
  });

  socket.on('hide-scene', () => {
    if (!isAuthorized()) return;
    liveState.scene.isActive = false;
    io.emit('state-update', liveState);
  });

  // 5.b. Banco de Animaciones - Tabla VS Boxeo (La Velada del Caos)
  socket.on('show-vs', (data) => {
    if (!isAuthorized()) return;
    let targetFight = data.fight;
    if (!targetFight && data.id) {
      targetFight = fights.find(f => f.id === data.id);
    }
    if (!targetFight && fights.length > 0) {
      targetFight = fights[0];
    }

    if (targetFight) {
      liveState.vs = {
        isActive: true,
        fight: targetFight,
        shownAt: Date.now()
      };
      io.emit('state-update', liveState);
    }
  });

  socket.on('hide-vs', () => {
    if (!isAuthorized()) return;
    liveState.vs.isActive = false;
    io.emit('state-update', liveState);
  });

  // 5.b.2. Banco de Animaciones - Escena Multicam / Videollamada en Vivo
  socket.on('show-multicam', (data) => {
    if (!isAuthorized()) return;
    if (data && data.scene) {
      multicamSettings.activeScene = data.scene;
      saveMulticamSettings();
      io.emit('multicam-settings-updated', multicamSettings);
    }
    liveState.multicam = {
      isActive: true,
      shownAt: Date.now()
    };
    saveSettings();
    io.emit('state-update', liveState);
  });

  socket.on('hide-multicam', () => {
    if (!isAuthorized()) return;
    liveState.multicam = {
      isActive: false,
      shownAt: null
    };
    saveSettings();
    io.emit('state-update', liveState);
  });

  // 5.b.3. Banco de Animaciones - Sistema de Preguntas (Estilo ¿Quién Quiere Ser Millonario?)
  socket.on('quiz-show-hud', (data, callback) => {
    if (!isAuthorized()) return;
    if (data && typeof data === 'object') {
      if (typeof data.questionId === 'string') liveState.quiz.questionId = data.questionId;
      if (data.section === 'anime' || data.section === 'juegos') liveState.quiz.section = data.section;
      if (typeof data.stage === 'string') liveState.quiz.stage = data.stage;
      if (typeof data.game === 'string') liveState.quiz.game = data.game;
      if (data.type === 'boolean' || data.type === 'multiple') liveState.quiz.type = data.type;
      if (typeof data.category === 'string') liveState.quiz.category = data.category.trim();
      if (typeof data.question === 'string') liveState.quiz.question = data.question.trim();
      if (typeof data.explanation === 'string') liveState.quiz.explanation = data.explanation.trim();
      if (data.options && typeof data.options === 'object') {
        liveState.quiz.options = {
          A: typeof data.options.A === 'string' ? data.options.A.trim() : (liveState.quiz.options?.A || ''),
          B: typeof data.options.B === 'string' ? data.options.B.trim() : (liveState.quiz.options?.B || ''),
          C: typeof data.options.C === 'string' ? data.options.C.trim() : (liveState.quiz.options?.C || ''),
          D: typeof data.options.D === 'string' ? data.options.D.trim() : (liveState.quiz.options?.D || '')
        };
      }
      if (liveState.quiz.type === 'boolean') {
        liveState.quiz.options.A = liveState.quiz.options.A || 'VERDADERO';
        liveState.quiz.options.B = liveState.quiz.options.B || 'FALSO';
      }
      if (['A', 'B', 'C', 'D'].includes(data.correctOption)) {
        liveState.quiz.correctOption = data.correctOption;
      }
      if (['A', 'B', 'C', 'D'].includes(data.selectedOption) || data.selectedOption === null) {
        liveState.quiz.selectedOption = data.selectedOption;
      }
      if (typeof data.showCorrect === 'boolean') {
        liveState.quiz.showCorrect = data.showCorrect;
      } else {
        // Por defecto al mostrar la pregunta en OBS se muestra en modo normal (sin revelar aún la respuesta)
        liveState.quiz.showCorrect = false;
      }
    }
    liveState.quiz.isVisible = true;
    liveState.quiz.shownAt = Date.now();
    liveState.quiz.updatedAt = Date.now();

    // Si el Modo Juego Activo está encendido y aún no hay ganador, armar el botón de emergencia automáticamente
    if (liveState.quizGame.enabled && !liveState.quizGame.winnerTeamId) {
      if (liveState.quiz.questionId && !liveState.quizGame.playedQuestionIds.includes(liveState.quiz.questionId)) {
        liveState.quizGame.playedQuestionIds.push(liveState.quiz.questionId);
      }
      armQuizBuzzerForCurrentQuestion({ isRebound: false, keepLockouts: false });
      saveSettings();
    } else {
      saveSettings();
      io.emit('state-update', liveState);
    }
    if (typeof callback === 'function') callback({ success: true, quiz: liveState.quiz, quizGame: liveState.quizGame });
  });

  socket.on('quiz-hide-hud', (data, callback) => {
    const cb = typeof data === 'function' ? data : callback;
    if (!isAuthorized()) return;
    liveState.quiz.isVisible = false;
    liveState.quiz.updatedAt = Date.now();
    if (liveState.quizGame.enabled) {
      clearQuizTurnTimer();
      clearQuizPendingActionTimer();
      liveState.quizGame.buzzerState = 'idle';
      liveState.quizGame.activeTurnTeamId = null;
      liveState.quizGame.turnEndsAt = null;
      liveState.quizGame.pausedRemainingMs = null;
      liveState.quizGame.buzzQueue = [];
      liveState.quizGame.wrongOptions = [];
      liveState.quizGame.correctAnswerMeta = null;
      liveState.quizGame.updatedAt = Date.now();
    }
    saveSettings();
    io.emit('state-update', liveState);
    if (typeof cb === 'function') cb({ success: true, quiz: liveState.quiz });
  });

  socket.on('quiz-update-data', (data, callback) => {
    if (!isAuthorized()) return;
    if (data && typeof data === 'object') {
      if (typeof data.questionId === 'string') liveState.quiz.questionId = data.questionId;
      if (data.section === 'anime' || data.section === 'juegos') liveState.quiz.section = data.section;
      if (typeof data.stage === 'string') liveState.quiz.stage = data.stage;
      if (typeof data.game === 'string') liveState.quiz.game = data.game;
      if (data.type === 'boolean' || data.type === 'multiple') liveState.quiz.type = data.type;
      if (typeof data.category === 'string') liveState.quiz.category = data.category.trim();
      if (typeof data.question === 'string') liveState.quiz.question = data.question.trim();
      if (typeof data.explanation === 'string') liveState.quiz.explanation = data.explanation.trim();
      if (data.options && typeof data.options === 'object') {
        liveState.quiz.options = {
          A: typeof data.options.A === 'string' ? data.options.A.trim() : (liveState.quiz.options?.A || ''),
          B: typeof data.options.B === 'string' ? data.options.B.trim() : (liveState.quiz.options?.B || ''),
          C: typeof data.options.C === 'string' ? data.options.C.trim() : (liveState.quiz.options?.C || ''),
          D: typeof data.options.D === 'string' ? data.options.D.trim() : (liveState.quiz.options?.D || '')
        };
      }
      if (liveState.quiz.type === 'boolean') {
        liveState.quiz.options.A = liveState.quiz.options.A || 'VERDADERO';
        liveState.quiz.options.B = liveState.quiz.options.B || 'FALSO';
      }
      if (['A', 'B', 'C', 'D'].includes(data.correctOption)) {
        liveState.quiz.correctOption = data.correctOption;
      }
      if (['A', 'B', 'C', 'D'].includes(data.selectedOption) || data.selectedOption === null) {
        liveState.quiz.selectedOption = data.selectedOption;
      }
      if (typeof data.showCorrect === 'boolean') {
        liveState.quiz.showCorrect = data.showCorrect;
      }
      if (typeof data.isVisible === 'boolean') {
        liveState.quiz.isVisible = data.isVisible;
      }
    }
    liveState.quiz.updatedAt = Date.now();
    saveSettings();
    io.emit('state-update', liveState);
    if (typeof callback === 'function') callback({ success: true, quiz: liveState.quiz });
  });

  socket.on('quiz-toggle-correct', (data, callback) => {
    const cb = typeof data === 'function' ? data : callback;
    if (!isAuthorized()) return;
    const nextShow = (data && typeof data.showCorrect === 'boolean')
      ? data.showCorrect
      : !liveState.quiz.showCorrect;
    liveState.quiz.showCorrect = nextShow;
    // Si muestran la respuesta correcta y el HUD estaba oculto, asegurarse de que sea visible si así lo piden
    if (data && data.ensureVisible === true) {
      liveState.quiz.isVisible = true;
    }
    if (nextShow && liveState.quizGame.enabled) {
      clearQuizTurnTimer();
      liveState.quizGame.buzzerState = 'resolved';
      liveState.quizGame.turnEndsAt = null;
      liveState.quizGame.pausedRemainingMs = null;
    }
    liveState.quiz.updatedAt = Date.now();
    saveSettings();
    io.emit('state-update', liveState);
    if (nextShow) {
      io.emit('quiz-correct-revealed', {
        correctOption: liveState.quiz.correctOption,
        selectedOption: liveState.quiz.selectedOption
      });
    }
    if (typeof cb === 'function') cb({ success: true, quiz: liveState.quiz });
  });

  socket.on('quiz-select-option', (data, callback) => {
    const cb = typeof data === 'function' ? data : callback;
    if (!isAuthorized()) return;
    const opt = data && ['A', 'B', 'C', 'D'].includes(data.option) ? data.option : null;
    liveState.quiz.selectedOption = opt;
    liveState.quiz.updatedAt = Date.now();
    saveSettings();
    io.emit('state-update', liveState);
    if (typeof cb === 'function') cb({ success: true, quiz: liveState.quiz });
  });

  socket.on('save-question', (qData, callback) => {
    if (!isAuthorized() || !qData) return;
    const qType = qData.type === 'boolean' ? 'boolean' : 'multiple';
    const qSection = qData.section === 'juegos' ? 'juegos' : 'anime';
    const cleanQ = {
      id: qData.id || `quiz-${Date.now()}`,
      section: qSection,
      stage: String(qData.stage || (qSection === 'juegos' ? 'minecraft' : (qType === 'boolean' ? 'etapa2' : 'etapa1'))).trim(),
      game: String(qData.game || '').trim(),
      type: qType,
      category: String(qData.category || '¿QUIÉN QUIERE SER MILLONARIO? • BIRRAVERDE').trim(),
      question: String(qData.question || '').trim(),
      options: {
        A: qType === 'boolean' ? (String(qData.options?.A || 'VERDADERO').trim() || 'VERDADERO') : String(qData.options?.A || '').trim(),
        B: qType === 'boolean' ? (String(qData.options?.B || 'FALSO').trim() || 'FALSO') : String(qData.options?.B || '').trim(),
        C: qType === 'boolean' ? '' : String(qData.options?.C || '').trim(),
        D: qType === 'boolean' ? '' : String(qData.options?.D || '').trim()
      },
      correctOption: ['A', 'B', 'C', 'D'].includes(qData.correctOption) ? qData.correctOption : 'A',
      explanation: String(qData.explanation || '').trim(),
      updatedAt: Date.now()
    };

    const idx = questions.findIndex(q => q.id === cleanQ.id);
    if (idx !== -1) {
      questions[idx] = { ...questions[idx], ...cleanQ };
    } else {
      cleanQ.createdAt = Date.now();
      questions.push(cleanQ);
    }
    saveQuestions(questions);
    io.emit('questions-updated', questions);
    if (typeof callback === 'function') callback({ success: true, question: cleanQ });
  });

  socket.on('quiz-restore-official', (callback) => {
    if (!isAuthorized()) return;
    const merged = ensureOfficialQuestionsInList(questions);
    questions = merged.list;
    saveQuestions(questions);
    io.emit('questions-updated', questions);
    if (typeof callback === 'function') callback({ success: true, count: questions.length });
  });

  socket.on('delete-question', (id, callback) => {
    if (!isAuthorized()) return;
    questions = questions.filter(q => q.id !== id);
    saveQuestions(questions);
    io.emit('questions-updated', questions);
    if (typeof callback === 'function') callback({ success: true, id });
  });

  // ============================================================
  // 5.b.3.b. MODO JUEGO ACTIVO POR EQUIPOS + BOTÓN DE EMERGENCIA (ADMIN Y JUGADORES MÓVILES)
  // ============================================================
  socket.on('quiz-game-config', (cfg, callback) => {
    if (!isAuthorized() || !cfg || typeof cfg !== 'object') return;
    const qg = liveState.quizGame;
    const wasEnabled = qg.enabled;

    if (typeof cfg.enabled === 'boolean') qg.enabled = cfg.enabled;
    if (typeof cfg.showScoreboardOnObs === 'boolean') qg.showScoreboardOnObs = cfg.showScoreboardOnObs;
    if (typeof cfg.teamCount === 'number') {
      qg.teamCount = Math.max(2, Math.min(4, Math.round(cfg.teamCount)));
      // Si se redujo el número de equipos, limpiar jugadores de equipos inactivos
      qg.teams.slice(qg.teamCount).forEach(t => { t.players = []; });
    }
    if (typeof cfg.maxPlayersPerTeam === 'number') {
      qg.maxPlayersPerTeam = Math.max(1, Math.min(8, Math.round(cfg.maxPlayersPerTeam)));
    }
    if (typeof cfg.pointsPerQuestion === 'number') {
      qg.pointsPerQuestion = Math.max(1, Math.min(100, Math.round(cfg.pointsPerQuestion)));
    }
    if (typeof cfg.targetScore === 'number') {
      qg.targetScore = Math.max(10, Math.min(1000, Math.round(cfg.targetScore)));
    }
    if (typeof cfg.turnDurationSec === 'number') {
      qg.turnDurationSec = Math.max(3, Math.min(60, Math.round(cfg.turnDurationSec)));
    }
    if (cfg.reboundMode === 'auto_next' || cfg.reboundMode === 'open_buzzer') {
      qg.reboundMode = cfg.reboundMode;
    }
    if (Array.isArray(cfg.teams)) {
      cfg.teams.forEach(tCfg => {
        if (!tCfg || !tCfg.id) return;
        const target = qg.teams.find(t => t.id === tCfg.id);
        if (!target) return;
        if (typeof tCfg.name === 'string' && tCfg.name.trim()) {
          target.name = tCfg.name.trim().slice(0, 32);
        }
        if (typeof tCfg.color === 'string' && tCfg.color.trim()) {
          target.color = tCfg.color.trim();
        }
      });
    }

    if (!qg.enabled && wasEnabled) {
      clearQuizTurnTimer();
      qg.buzzerState = 'idle';
      qg.activeTurnTeamId = null;
      qg.turnEndsAt = null;
      qg.pausedRemainingMs = null;
    } else if (qg.enabled && !wasEnabled && liveState.quiz.isVisible && !liveState.quiz.showCorrect && !qg.winnerTeamId) {
      armQuizBuzzerForCurrentQuestion({ isRebound: false, keepLockouts: false });
      saveSettings();
      if (typeof callback === 'function') callback({ success: true, quizGame: qg });
      return;
    }

    qg.updatedAt = Date.now();
    saveSettings();
    io.emit('state-update', liveState);
    if (typeof callback === 'function') callback({ success: true, quizGame: qg });
  });

  socket.on('quiz-game-arm', (options, callback) => {
    const cb = typeof options === 'function' ? options : callback;
    if (!isAuthorized()) return;
    if (!liveState.quizGame.enabled) {
      liveState.quizGame.enabled = true;
    }
    liveState.quizGame.winnerTeamId = null;
    armQuizBuzzerForCurrentQuestion({
      isRebound: !!(options && options.isRebound),
      keepLockouts: !!(options && options.keepLockouts)
    });
    saveSettings();
    if (typeof cb === 'function') cb({ success: true, quizGame: liveState.quizGame });
  });

  socket.on('quiz-game-disarm', (callback) => {
    if (!isAuthorized()) return;
    clearQuizTurnTimer();
    const qg = liveState.quizGame;
    qg.buzzerState = 'idle';
    qg.activeTurnTeamId = null;
    qg.buzzedByPlayer = null;
    qg.turnEndsAt = null;
    qg.pausedRemainingMs = null;
    qg.updatedAt = Date.now();
    io.emit('state-update', liveState);
    if (typeof callback === 'function') callback({ success: true, quizGame: qg });
  });

  socket.on('quiz-game-award', (data, callback) => {
    if (!isAuthorized()) return;
    const teamId = (data && data.teamId) || liveState.quizGame.activeTurnTeamId;
    if (!teamId) {
      if (typeof callback === 'function') callback({ success: false, error: 'No hay equipo seleccionado' });
      return;
    }
    const result = awardQuizPointsToTeam(teamId);
    if (typeof callback === 'function') callback({ success: !!result, ...result, quizGame: liveState.quizGame });
  });

  socket.on('quiz-game-wrong', (data, callback) => {
    const cb = typeof data === 'function' ? data : callback;
    if (!isAuthorized()) return;
    const teamId = (data && data.teamId) || liveState.quizGame.activeTurnTeamId;
    if (!teamId) {
      if (typeof cb === 'function') cb({ success: false, error: 'Ningún equipo en turno' });
      return;
    }
    handleQuizTurnFailed(teamId, 'wrong');
    if (typeof cb === 'function') cb({ success: true, quizGame: liveState.quizGame });
  });

  socket.on('quiz-game-toggle-pause', (callback) => {
    if (!isAuthorized()) return;
    const qg = liveState.quizGame;
    if (qg.buzzerState === 'answering' && qg.turnEndsAt) {
      const remaining = Math.max(500, qg.turnEndsAt - Date.now());
      clearQuizTurnTimer();
      qg.buzzerState = 'paused';
      qg.pausedRemainingMs = remaining;
      qg.turnEndsAt = null;
      qg.updatedAt = Date.now();
      io.emit('state-update', liveState);
      if (typeof callback === 'function') callback({ success: true, paused: true, remainingMs: remaining });
    } else if (qg.buzzerState === 'paused' && qg.activeTurnTeamId) {
      const remaining = Math.max(1000, qg.pausedRemainingMs || (qg.turnDurationSec * 1000));
      startQuizTeamTurn(qg.activeTurnTeamId, qg.buzzedByPlayer, qg.isReboundTurn, remaining);
      if (typeof callback === 'function') callback({ success: true, paused: false, remainingMs: remaining });
    } else {
      if (typeof callback === 'function') callback({ success: false });
    }
  });

  socket.on('quiz-game-manual-buzz', (data, callback) => {
    if (!isAuthorized() || !data || !data.teamId) return;
    if (!liveState.quizGame.enabled) liveState.quizGame.enabled = true;
    const ok = startQuizTeamTurn(data.teamId, 'Turno asignado por Host', false);
    if (typeof callback === 'function') callback({ success: ok, quizGame: liveState.quizGame });
  });

  socket.on('quiz-game-adjust-score', (data, callback) => {
    if (!isAuthorized() || !data || !data.teamId) return;
    const team = liveState.quizGame.teams.find(t => t.id === data.teamId);
    if (!team) return;
    if (typeof data.score === 'number') {
      team.score = Math.max(0, Math.round(data.score));
    } else if (typeof data.delta === 'number') {
      team.score = Math.max(0, (team.score || 0) + Math.round(data.delta));
    }
    const target = liveState.quizGame.targetScore || 100;
    const activeTeams = getActiveQuizTeams();
    const winner = activeTeams.find(t => (t.score || 0) >= target);
    liveState.quizGame.winnerTeamId = winner ? winner.id : null;
    liveState.quizGame.updatedAt = Date.now();
    saveSettings();
    io.emit('state-update', liveState);
    if (typeof callback === 'function') callback({ success: true, team, quizGame: liveState.quizGame });
  });

  socket.on('quiz-game-kick-player', (data, callback) => {
    if (!isAuthorized() || !data || !data.playerId) return;
    const removed = removePlayerFromAllQuizTeams(data.playerId);
    liveState.quizGame.updatedAt = Date.now();
    io.emit('quiz-player-kicked', { playerId: data.playerId });
    io.emit('state-update', liveState);
    if (typeof callback === 'function') callback({ success: removed });
  });

  socket.on('quiz-game-reset-match', (options, callback) => {
    const cb = typeof options === 'function' ? options : callback;
    if (!isAuthorized()) return;
    clearQuizTurnTimer();
    clearQuizPendingActionTimer();
    const qg = liveState.quizGame;
    qg.teams.forEach(t => {
      t.score = 0;
      if (options && options.clearPlayers) {
        t.players = [];
      }
    });
    qg.buzzerState = 'idle';
    qg.activeTurnTeamId = null;
    qg.buzzedByPlayer = null;
    qg.buzzedAt = null;
    qg.turnEndsAt = null;
    qg.pausedRemainingMs = null;
    qg.isReboundTurn = false;
    qg.lockedOutTeamIds = [];
    qg.buzzQueue = [];
    qg.wrongOptions = [];
    qg.correctAnswerMeta = null;
    qg.roundWinnerTeamId = null;
    qg.winnerTeamId = null;
    qg.playedQuestionIds = [];
    qg.lastEvent = null;
    qg.updatedAt = Date.now();
    saveSettings();
    io.emit('state-update', liveState);
    if (typeof cb === 'function') cb({ success: true, quizGame: qg });
  });

  // Eventos PÚBLICOS para jugadores desde teléfonos (/buzzer)
  socket.on('quiz-player-join', (payload, callback) => {
    const cb = typeof callback === 'function' ? callback : () => {};
    if (!payload || typeof payload !== 'object') {
      return cb({ success: false, error: 'Datos inválidos' });
    }
    const rawName = String(payload.name || '').trim().slice(0, 24);
    const teamId = String(payload.teamId || '').trim();
    const playerId = String(payload.playerId || `p-${socket.id}`).trim().slice(0, 48);

    if (!rawName || rawName.length < 2) {
      return cb({ success: false, error: 'Ingresa tu nombre (mínimo 2 caracteres).' });
    }
    const targetTeam = getQuizTeamById(teamId);
    if (!targetTeam) {
      return cb({ success: false, error: 'El equipo seleccionado no está disponible.' });
    }

    const maxPerTeam = liveState.quizGame.maxPlayersPerTeam || 4;
    const alreadyInTarget = targetTeam.players.find(p => p.id === playerId);
    if (!alreadyInTarget && targetTeam.players.length >= maxPerTeam) {
      return cb({ success: false, error: `${targetTeam.name} ya está lleno (${maxPerTeam}/${maxPerTeam} jugadores). Escoge otro grupo.` });
    }

    // Quitar de cualquier otro equipo si estaba cambiando de grupo
    liveState.quizGame.teams.forEach(t => {
      if (t.id !== targetTeam.id) {
        t.players = t.players.filter(p => p.id !== playerId);
      }
    });

    if (alreadyInTarget) {
      alreadyInTarget.name = rawName;
      alreadyInTarget.socketId = socket.id;
      alreadyInTarget.connected = true;
    } else {
      targetTeam.players.push({
        id: playerId,
        name: rawName,
        socketId: socket.id,
        connected: true,
        joinedAt: Date.now()
      });
    }

    socket.quizPlayerId = playerId;
    socket.quizTeamId = targetTeam.id;
    liveState.quizGame.updatedAt = Date.now();
    io.emit('state-update', liveState);
    cb({
      success: true,
      player: { id: playerId, name: rawName, teamId: targetTeam.id },
      quizGame: liveState.quizGame
    });
  });

  socket.on('quiz-player-leave', (payload, callback) => {
    const cb = typeof callback === 'function' ? callback : () => {};
    const playerId = (payload && payload.playerId) || socket.quizPlayerId;
    if (playerId) {
      removePlayerFromAllQuizTeams(playerId);
      socket.quizPlayerId = null;
      socket.quizTeamId = null;
      liveState.quizGame.updatedAt = Date.now();
      io.emit('state-update', liveState);
    }
    cb({ success: true });
  });

  socket.on('quiz-player-buzz', (payload, callback) => {
    const cb = typeof callback === 'function' ? callback : () => {};
    const qg = liveState.quizGame;
    if (!qg.enabled) {
      return cb({ success: false, reason: 'disabled', error: 'El modo juego activo aún no está encendido por el Host.' });
    }
    if (qg.winnerTeamId) {
      return cb({ success: false, reason: 'winner', error: 'La partida ya terminó.' });
    }
    if (!['armed', 'answering', 'transition'].includes(qg.buzzerState)) {
      return cb({ success: false, reason: 'not_armed', error: 'El botón no está habilitado en este momento.' });
    }

    const playerId = (payload && payload.playerId) || socket.quizPlayerId;
    const teamId = (payload && payload.teamId) || socket.quizTeamId;
    const team = getQuizTeamById(teamId);
    if (!team) {
      return cb({ success: false, reason: 'no_team', error: 'No perteneces a un equipo activo.' });
    }
    const player = team.players.find(p => p.id === playerId || p.socketId === socket.id);
    if (!player) {
      return cb({ success: false, reason: 'not_joined', error: 'Vuelve a unirte a tu equipo.' });
    }
    if (qg.lockedOutTeamIds.includes(team.id)) {
      return cb({ success: false, reason: 'locked_out', error: 'Tu equipo ya intentó responder esta pregunta.' });
    }

    if (!Array.isArray(qg.buzzQueue)) qg.buzzQueue = [];
    const existingQueueIdx = qg.buzzQueue.findIndex(e => e && e.teamId === team.id);
    if (existingQueueIdx !== -1 || qg.activeTurnTeamId === team.id) {
      return cb({
        success: false,
        reason: 'already_queued',
        position: existingQueueIdx !== -1 ? existingQueueIdx + 1 : 1,
        error: 'Tu equipo ya presionó el botón en esta ronda.'
      });
    }

    qg.buzzQueue.push({
      teamId: team.id,
      teamName: team.name,
      teamColor: team.color,
      playerName: player.name,
      buzzedAt: Date.now()
    });
    const position = qg.buzzQueue.length;

    if (qg.buzzerState === 'armed') {
      const started = startQuizTeamTurn(team.id, player.name, !!qg.isReboundTurn);
      return cb({ success: started, queued: false, position, teamId: team.id, teamName: team.name, playerName: player.name });
    }

    // Otro equipo ya está respondiendo -> registrar orden de presión en la cola para el rebote
    qg.updatedAt = Date.now();
    io.emit('state-update', liveState);
    return cb({ success: true, queued: true, position, teamId: team.id, teamName: team.name, playerName: player.name });
  });

  // El jugador del equipo en turno marca una respuesta (A, B, C o D) desde su teléfono
  socket.on('quiz-player-answer', (payload, callback) => {
    const cb = typeof callback === 'function' ? callback : () => {};
    const qg = liveState.quizGame;
    if (!qg.enabled || qg.winnerTeamId) {
      return cb({ success: false, error: 'La partida no está activa.' });
    }
    if (qg.buzzerState !== 'answering') {
      return cb({ success: false, error: 'Tu equipo no tiene el turno activo en este momento.' });
    }

    const opt = payload && typeof payload.option === 'string' ? payload.option.trim().toUpperCase() : '';
    const validOpts = liveState.quiz.type === 'boolean' ? ['A', 'B'] : ['A', 'B', 'C', 'D'];
    if (!validOpts.includes(opt)) {
      return cb({ success: false, error: 'Opción no válida.' });
    }

    const playerId = (payload && payload.playerId) || socket.quizPlayerId;
    const teamId = (payload && payload.teamId) || socket.quizTeamId;
    if (!teamId || teamId !== qg.activeTurnTeamId) {
      return cb({ success: false, error: 'No es el turno de tu equipo.' });
    }

    const team = getQuizTeamById(teamId);
    if (!team) {
      return cb({ success: false, error: 'Equipo no encontrado.' });
    }
    const player = team.players.find(p => p.id === playerId || p.socketId === socket.id);
    if (!player) {
      return cb({ success: false, error: 'No estás unido a este equipo.' });
    }

    if (Array.isArray(qg.wrongOptions) && qg.wrongOptions.some(w => w.option === opt)) {
      return cb({ success: false, error: 'Esa opción ya fue descartada.' });
    }

    const isCorrect = opt === liveState.quiz.correctOption;
    if (isCorrect) {
      const result = awardQuizPointsToTeam(team.id, opt, player.name);
      return cb({
        success: true,
        isCorrect: true,
        option: opt,
        isChampion: !!(result && result.isChampion),
        newScore: result && result.team ? result.team.score : team.score
      });
    } else {
      handleQuizTurnFailed(team.id, 'wrong', opt, player.name);
      return cb({
        success: true,
        isCorrect: false,
        option: opt
      });
    }
  });

  // ============================================================
  // 5.b.3. SISTEMA DE MÚSICA, PLAYLISTS Y NOTIFICACIONES EN STREAM
  // ============================================================
  function triggerMusicTrackPlayback(track, options = {}) {
    if (!track) return;
    const wasPlaying = !!liveState.music.isPlaying;
    const isTrackSwitch = !!(liveState.music.currentTrackId && liveState.music.currentTrackId !== track.id);
    if (isTrackSwitch && !options.fromPrevHistory) {
      musicPlayHistory.push(liveState.music.currentTrackId);
      if (musicPlayHistory.length > 50) musicPlayHistory.shift();
    }

    liveState.music.currentTrackId = track.id;
    liveState.music.currentTrack = { ...track };
    liveState.music.isPlaying = true;
    liveState.music.isMuted = false;
    // Asegurar que /overlay no esté muteado globalmente al darle Play a la música
    if (liveState.masterMuted || multicamSettings.audioMutedOverall) {
      liveState.masterMuted = false;
      multicamSettings.audioMutedOverall = false;
      saveMulticamSettings();
      io.emit('master-mute-changed', { muted: false });
      io.emit('multicam-settings-updated', multicamSettings);
    }
    const offsetSec = (typeof options.offsetSec === 'number' && options.offsetSec >= 0) ? options.offsetSec : 0;
    const crossfadeDelayMs = (wasPlaying && (isTrackSwitch || options.forceRestart)) ? 450 : 0;
    liveState.music.pausedAtOffset = offsetSec;
    liveState.music.startedAt = Date.now() + crossfadeDelayMs - Math.round(offsetSec * 1000);
    liveState.music.lastPlayTriggeredAt = Date.now();
    liveState.music.updatedAt = Date.now();

    // Mostrar siempre la notificación cada vez que se le da Play o empieza un nuevo tema (salvo que se indique explícitamente false)
    const shouldNotify = options.triggerNotification !== undefined
      ? !!options.triggerNotification
      : (liveState.music.showNotificationOnChange !== false);

    if (shouldNotify) {
      setMusicHudVisibilityOnServer(true, liveState.music.notificationDurationSec);
    }

    saveSettings();
    io.emit('state-update', liveState);
    io.emit('music-command', {
      action: 'play',
      track: liveState.music.currentTrack,
      offsetSec,
      forceRestart: !!options.forceRestart,
      startedAt: liveState.music.startedAt,
      playTriggeredAt: liveState.music.lastPlayTriggeredAt,
      volume: liveState.music.volume,
      isMuted: liveState.music.isMuted,
      showNotification: shouldNotify,
      notificationDurationSec: liveState.music.notificationDurationSec
    });

    if (shouldNotify) {
      io.emit('music-now-playing-notification', {
        track: liveState.music.currentTrack,
        playlistName: (musicData.playlists.find(p => p.id === liveState.music.activePlaylistId)?.name) || 'Playlist General Stream',
        durationSec: liveState.music.notificationDurationSec,
        timestamp: liveState.music.lastPlayTriggeredAt
      });
    }
  }

  function advanceMusicTrackOnServer(direction = 1, options = {}) {
    let list = getOrderedTracksForActivePlaylist(liveState.music.activePlaylistId);
    if (!list || list.length === 0) {
      list = musicData.tracks;
    }
    if (!list || list.length === 0) {
      liveState.music.isPlaying = false;
      liveState.music.updatedAt = Date.now();
      saveSettings();
      io.emit('state-update', liveState);
      io.emit('music-command', { action: 'stop' });
      return null;
    }

    const currentId = liveState.music.currentTrackId;
    const currentIdx = list.findIndex(t => t.id === currentId);

    // Si terminó una canción automáticamente y loopMode === 'one', repetir la misma canción
    if (options.isAutoEnded && liveState.music.loopMode === 'one') {
      const currentTrack = (currentIdx !== -1 ? list[currentIdx] : null) || musicData.tracks.find(t => t.id === currentId) || list[0];
      if (currentTrack) {
        triggerMusicTrackPlayback(currentTrack, { forceRestart: true, offsetSec: 0, triggerNotification: liveState.music.showNotificationOnChange !== false });
        return currentTrack;
      }
    }

    // Si es Volver Atrás (direction < 0) y tenemos historial reciente en modo aleatorio
    if (direction < 0 && liveState.music.shuffle && musicPlayHistory.length > 0) {
      while (musicPlayHistory.length > 0) {
        const prevId = musicPlayHistory.pop();
        const foundPrev = musicData.tracks.find(t => t.id === prevId);
        if (foundPrev) {
          triggerMusicTrackPlayback(foundPrev, { forceRestart: true, offsetSec: 0, fromPrevHistory: true });
          return foundPrev;
        }
      }
    }

    let nextTrack = null;

    if (liveState.music.shuffle && list.length > 1) {
      const candidates = list.filter(t => t.id !== currentId);
      nextTrack = candidates[Math.floor(Math.random() * candidates.length)] || list[0];
    } else {
      if (currentIdx === -1) {
        nextTrack = list[0];
      } else {
        const rawNextIdx = currentIdx + direction;
        if (options.isAutoEnded && rawNextIdx >= list.length && liveState.music.loopMode === 'off') {
          // Fin de la playlist sin repetición
          liveState.music.isPlaying = false;
          liveState.music.pausedAtOffset = 0;
          liveState.music.updatedAt = Date.now();
          saveSettings();
          io.emit('state-update', liveState);
          io.emit('music-command', { action: 'stop' });
          return null;
        }
        const wrappedIdx = ((rawNextIdx % list.length) + list.length) % list.length;
        nextTrack = list[wrappedIdx];
      }
    }

    if (nextTrack) {
      triggerMusicTrackPlayback(nextTrack, { forceRestart: true, offsetSec: 0 });
    }
    return nextTrack;
  }

  socket.on('music-add-track', async (data, callback) => {
    if (!isAuthorized() || !data || !data.url) return;
    let finalCoverUrl = String(data.coverUrl || '').trim();

    // Si el cliente no envió coverUrl, verificar si el archivo MP3 subido en disco tiene portada embebida
    if (!finalCoverUrl && data.url && String(data.url).startsWith('/uploads/')) {
      try {
        const audioFilename = path.basename(String(data.url));
        const localAudioPath = path.join(UPLOADS_DIR, audioFilename);
        if (fs.existsSync(localAudioPath)) {
          const audioBuf = fs.readFileSync(localAudioPath);
          const extractedImg = extractEmbeddedCoverFromAudioBuffer(audioBuf);
          if (extractedImg) {
            finalCoverUrl = await saveExtractedCoverToUploads(extractedImg);
          }
        }
      } catch (e) {}
    }

    const newTrack = {
      id: data.id || `track-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      title: String(data.title || 'Canción Sin Título').trim(),
      artist: String(data.artist || 'Artista Desconocido').trim(),
      album: String(data.album || '').trim(),
      duration: Number(data.duration) || 0,
      url: String(data.url).trim(),
      coverUrl: finalCoverUrl,
      filename: String(data.filename || '').trim(),
      createdAt: Date.now()
    };

    musicData.tracks.push(newTrack);

    // Agregar a la playlist solicitada y también a la playlist general si corresponde
    const targetPlaylistId = data.playlistId || liveState.music.activePlaylistId || 'playlist-default';
    musicData.playlists.forEach(pl => {
      if (pl.id === targetPlaylistId || (targetPlaylistId === '__all__' && pl.id === 'playlist-default')) {
        if (!pl.trackIds.includes(newTrack.id)) {
          pl.trackIds.push(newTrack.id);
          pl.updatedAt = Date.now();
        }
      }
    });

    if (!liveState.music.currentTrackId) {
      liveState.music.currentTrackId = newTrack.id;
      liveState.music.currentTrack = { ...newTrack };
      saveSettings();
      io.emit('state-update', liveState);
    }

    saveMusicData(musicData);
    io.emit('music-data-updated', musicData);
    if (typeof callback === 'function') callback({ success: true, track: newTrack, musicData });
  });

  socket.on('music-update-track', (data, callback) => {
    if (!isAuthorized() || !data || !data.id) return;
    const idx = musicData.tracks.findIndex(t => t.id === data.id);
    if (idx === -1) {
      if (typeof callback === 'function') callback({ success: false, error: 'Canción no encontrada' });
      return;
    }

    const curr = musicData.tracks[idx];
    musicData.tracks[idx] = {
      ...curr,
      title: typeof data.title === 'string' ? data.title.trim() || curr.title : curr.title,
      artist: typeof data.artist === 'string' ? data.artist.trim() || curr.artist : curr.artist,
      album: typeof data.album === 'string' ? data.album.trim() : curr.album,
      coverUrl: typeof data.coverUrl === 'string' ? data.coverUrl.trim() : curr.coverUrl,
      duration: typeof data.duration === 'number' && data.duration > 0 ? data.duration : curr.duration,
      updatedAt: Date.now()
    };

    saveMusicData(musicData);
    io.emit('music-data-updated', musicData);

    if (liveState.music.currentTrackId === data.id) {
      liveState.music.currentTrack = { ...musicData.tracks[idx] };
      saveSettings();
      io.emit('state-update', liveState);
    }

    if (typeof callback === 'function') callback({ success: true, track: musicData.tracks[idx] });
  });

  socket.on('music-delete-track', (trackId, callback) => {
    if (!isAuthorized() || !trackId) return;
    musicData.tracks = musicData.tracks.filter(t => t.id !== trackId);
    musicData.playlists.forEach(pl => {
      pl.trackIds = (pl.trackIds || []).filter(id => id !== trackId);
    });
    saveMusicData(musicData);
    io.emit('music-data-updated', musicData);

    if (liveState.music.currentTrackId === trackId) {
      const nextList = getOrderedTracksForActivePlaylist(liveState.music.activePlaylistId);
      if (liveState.music.isPlaying && nextList.length > 0) {
        triggerMusicTrackPlayback(nextList[0], { forceRestart: true, offsetSec: 0 });
      } else {
        liveState.music.isPlaying = false;
        liveState.music.currentTrackId = nextList[0] ? nextList[0].id : null;
        liveState.music.currentTrack = nextList[0] ? { ...nextList[0] } : null;
        liveState.music.pausedAtOffset = 0;
        saveSettings();
        io.emit('state-update', liveState);
        io.emit('music-command', { action: 'stop' });
      }
    }

    if (typeof callback === 'function') callback({ success: true, id: trackId });
  });

  socket.on('music-create-playlist', (data, callback) => {
    if (!isAuthorized() || !data || !data.name) return;
    const newPl = {
      id: `playlist-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
      name: String(data.name).trim(),
      description: String(data.description || '').trim(),
      trackIds: Array.isArray(data.trackIds) ? data.trackIds : [],
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    musicData.playlists.push(newPl);
    liveState.music.activePlaylistId = newPl.id;
    saveMusicData(musicData);
    saveSettings();
    io.emit('music-data-updated', musicData);
    io.emit('state-update', liveState);
    if (typeof callback === 'function') callback({ success: true, playlist: newPl });
  });

  socket.on('music-update-playlist', (data, callback) => {
    if (!isAuthorized() || !data || !data.id) return;
    const pl = musicData.playlists.find(p => p.id === data.id);
    if (!pl) return;
    if (typeof data.name === 'string' && data.name.trim()) pl.name = data.name.trim();
    if (typeof data.description === 'string') pl.description = data.description.trim();
    if (Array.isArray(data.trackIds)) {
      pl.trackIds = data.trackIds.filter(id => musicData.tracks.some(t => t.id === id));
    }
    pl.updatedAt = Date.now();
    saveMusicData(musicData);
    io.emit('music-data-updated', musicData);
    if (typeof callback === 'function') callback({ success: true, playlist: pl });
  });

  socket.on('music-delete-playlist', (playlistId, callback) => {
    if (!isAuthorized() || !playlistId || playlistId === 'playlist-default') return;
    musicData.playlists = musicData.playlists.filter(p => p.id !== playlistId);
    if (liveState.music.activePlaylistId === playlistId) {
      liveState.music.activePlaylistId = 'playlist-default';
      saveSettings();
      io.emit('state-update', liveState);
    }
    saveMusicData(musicData);
    io.emit('music-data-updated', musicData);
    if (typeof callback === 'function') callback({ success: true, id: playlistId });
  });

  socket.on('music-add-to-playlist', ({ playlistId, trackId }, callback) => {
    if (!isAuthorized() || !playlistId || !trackId) return;
    const pl = musicData.playlists.find(p => p.id === playlistId);
    const trackExists = musicData.tracks.some(t => t.id === trackId);
    if (pl && trackExists) {
      if (!pl.trackIds.includes(trackId)) {
        pl.trackIds.push(trackId);
        pl.updatedAt = Date.now();
        saveMusicData(musicData);
        io.emit('music-data-updated', musicData);
      }
    }
    if (typeof callback === 'function') callback({ success: true, playlist: pl });
  });

  socket.on('music-remove-from-playlist', ({ playlistId, trackId }, callback) => {
    if (!isAuthorized() || !playlistId || !trackId) return;
    const pl = musicData.playlists.find(p => p.id === playlistId);
    if (pl) {
      pl.trackIds = (pl.trackIds || []).filter(id => id !== trackId);
      pl.updatedAt = Date.now();
      saveMusicData(musicData);
      io.emit('music-data-updated', musicData);
    }
    if (typeof callback === 'function') callback({ success: true, playlist: pl });
  });

  socket.on('music-reorder-playlist', ({ playlistId, trackIds }, callback) => {
    if (!isAuthorized() || !Array.isArray(trackIds)) return;
    if (playlistId === '__all__') {
      // Reordenar biblioteca general
      const map = new Map();
      musicData.tracks.forEach(t => map.set(t.id, t));
      const reordered = [];
      trackIds.forEach(id => {
        if (map.has(id)) {
          reordered.push(map.get(id));
          map.delete(id);
        }
      });
      map.forEach(t => reordered.push(t));
      musicData.tracks = reordered;
    } else {
      const pl = musicData.playlists.find(p => p.id === (playlistId || liveState.music.activePlaylistId));
      if (pl) {
        const validIds = trackIds.filter(id => musicData.tracks.some(t => t.id === id));
        pl.trackIds = validIds;
        pl.updatedAt = Date.now();
      }
    }
    saveMusicData(musicData);
    io.emit('music-data-updated', musicData);
    if (typeof callback === 'function') callback({ success: true });
  });

  socket.on('music-select-playlist', ({ playlistId, autoPlayFirst = false }, callback) => {
    if (!isAuthorized() || !playlistId) return;
    liveState.music.activePlaylistId = playlistId;
    const list = getOrderedTracksForActivePlaylist(playlistId);
    if (autoPlayFirst && list.length > 0) {
      triggerMusicTrackPlayback(list[0], { forceRestart: true, offsetSec: 0 });
    } else {
      if ((!liveState.music.currentTrackId || !list.some(t => t.id === liveState.music.currentTrackId)) && list.length > 0 && !liveState.music.isPlaying) {
        liveState.music.currentTrackId = list[0].id;
        liveState.music.currentTrack = { ...list[0] };
        liveState.music.pausedAtOffset = 0;
      }
      liveState.music.updatedAt = Date.now();
      saveSettings();
      io.emit('state-update', liveState);
    }
    if (typeof callback === 'function') callback({ success: true, activePlaylistId: playlistId });
  });

  socket.on('music-play', (data = {}, callback) => {
    const cb = typeof data === 'function' ? data : callback;
    if (!isAuthorized()) return;

    if (data && data.playlistId) {
      liveState.music.activePlaylistId = data.playlistId;
    }

    let targetTrack = null;
    let isResumingSame = false;

    if (data && data.trackId) {
      targetTrack = musicData.tracks.find(t => t.id === data.trackId);
      if (targetTrack && liveState.music.currentTrackId === targetTrack.id && !data.forceRestart) {
        isResumingSame = true;
      }
    } else if (liveState.music.currentTrackId) {
      targetTrack = musicData.tracks.find(t => t.id === liveState.music.currentTrackId);
      isResumingSame = true;
    }

    if (!targetTrack) {
      const list = getOrderedTracksForActivePlaylist(liveState.music.activePlaylistId);
      targetTrack = list[0] || musicData.tracks[0] || null;
      isResumingSame = false;
    }

    if (!targetTrack) {
      if (typeof cb === 'function') cb({ success: false, error: 'No hay canciones en la playlist' });
      return;
    }

    const offsetSec = (typeof data.offsetSec === 'number')
      ? data.offsetSec
      : (isResumingSame ? (liveState.music.pausedAtOffset || 0) : 0);

    triggerMusicTrackPlayback(targetTrack, {
      forceRestart: !isResumingSame || !!data.forceRestart,
      offsetSec,
      triggerNotification: data.triggerNotification !== undefined
        ? !!data.triggerNotification
        : (liveState.music.showNotificationOnChange !== false)
    });

    if (typeof cb === 'function') cb({ success: true, music: liveState.music });
  });

  socket.on('music-pause', (data = {}, callback) => {
    const cb = typeof data === 'function' ? data : callback;
    if (!isAuthorized()) return;
    liveState.music.isPlaying = false;
    if (data && typeof data.currentTime === 'number' && data.currentTime >= 0) {
      liveState.music.pausedAtOffset = data.currentTime;
    } else if (liveState.music.startedAt) {
      liveState.music.pausedAtOffset = Math.max(0, (Date.now() - liveState.music.startedAt) / 1000);
    }
    liveState.music.updatedAt = Date.now();
    saveSettings();
    io.emit('state-update', liveState);
    io.emit('music-command', {
      action: 'pause',
      offsetSec: liveState.music.pausedAtOffset
    });
    if (typeof cb === 'function') cb({ success: true, music: liveState.music });
  });

  socket.on('music-stop', (data = {}, callback) => {
    const cb = typeof data === 'function' ? data : callback;
    if (!isAuthorized()) return;
    liveState.music.isPlaying = false;
    liveState.music.pausedAtOffset = 0;
    liveState.music.startedAt = null;
    setMusicHudVisibilityOnServer(false);
    liveState.music.updatedAt = Date.now();
    saveSettings();
    io.emit('state-update', liveState);
    io.emit('music-command', { action: 'stop' });
    io.emit('music-hide-now-playing');
    if (typeof cb === 'function') cb({ success: true, music: liveState.music });
  });

  socket.on('music-seek', (data = {}, callback) => {
    if (!isAuthorized() || typeof data.currentTime !== 'number') return;
    const seekSec = Math.max(0, data.currentTime);
    liveState.music.pausedAtOffset = seekSec;
    liveState.music.startedAt = Date.now() - Math.round(seekSec * 1000);
    liveState.music.updatedAt = Date.now();
    saveSettings();
    io.emit('music-command', {
      action: 'seek',
      offsetSec: seekSec,
      isPlaying: liveState.music.isPlaying
    });
    if (typeof callback === 'function') callback({ success: true, offsetSec: seekSec });
  });

  socket.on('music-next', (data = {}, callback) => {
    const cb = typeof data === 'function' ? data : callback;
    if (!isAuthorized()) return;
    const nextTrack = advanceMusicTrackOnServer(1, { isAutoEnded: false });
    if (typeof cb === 'function') cb({ success: !!nextTrack, track: nextTrack });
  });

  socket.on('music-prev', (data = {}, callback) => {
    const cb = typeof data === 'function' ? data : callback;
    if (!isAuthorized()) return;
    const prevTrack = advanceMusicTrackOnServer(-1, { isAutoEnded: false });
    if (typeof cb === 'function') cb({ success: !!prevTrack, track: prevTrack });
  });

  // Notificación cuando una pista termina (desde el Panel de Host o desde OBS /overlay)
  socket.on('music-track-ended', (data = {}) => {
    if (!liveState.music.isPlaying) return;
    if (data && data.trackId && liveState.music.currentTrackId && data.trackId !== liveState.music.currentTrackId) {
      return;
    }
    const now = Date.now();
    if (now - (liveState.music.lastAutoAdvanceAt || 0) < 1500) {
      return;
    }
    liveState.music.lastAutoAdvanceAt = now;

    if (liveState.music.autoplay !== false) {
      advanceMusicTrackOnServer(1, { isAutoEnded: true });
    } else {
      liveState.music.isPlaying = false;
      liveState.music.pausedAtOffset = 0;
      setMusicHudVisibilityOnServer(false);
      liveState.music.updatedAt = now;
      saveSettings();
      io.emit('state-update', liveState);
      io.emit('music-command', { action: 'stop' });
      io.emit('music-hide-now-playing');
    }
  });

  socket.on('music-update-settings', (data = {}, callback) => {
    if (!isAuthorized() || !data) return;
    let volumeChanged = false;
    if (typeof data.volume === 'number') {
      liveState.music.volume = Math.max(0, Math.min(100, Math.round(data.volume)));
      volumeChanged = true;
    }
    if (typeof data.isMuted === 'boolean') {
      liveState.music.isMuted = data.isMuted;
      volumeChanged = true;
    }
    if (typeof data.autoplay === 'boolean') {
      liveState.music.autoplay = data.autoplay;
    }
    if (typeof data.shuffle === 'boolean') {
      liveState.music.shuffle = data.shuffle;
    }
    if (['playlist', 'one', 'off'].includes(data.loopMode)) {
      liveState.music.loopMode = data.loopMode;
    }
    if (typeof data.showNotificationOnChange === 'boolean') {
      liveState.music.showNotificationOnChange = data.showNotificationOnChange;
    }
    if (typeof data.notificationDurationSec === 'number') {
      liveState.music.notificationDurationSec = Math.max(0, Math.min(60, data.notificationDurationSec));
      if (liveState.music.notificationVisible) {
        setMusicHudVisibilityOnServer(true, liveState.music.notificationDurationSec);
      }
    }
    if (typeof data.loadingSceneMiniHud === 'boolean') {
      liveState.music.loadingSceneMiniHud = data.loadingSceneMiniHud;
    }
    liveState.music.updatedAt = Date.now();
    saveSettings();
    io.emit('state-update', liveState);
    if (volumeChanged) {
      io.emit('music-command', {
        action: 'volume',
        volume: liveState.music.volume,
        isMuted: liveState.music.isMuted
      });
    }
    if (typeof callback === 'function') callback({ success: true, music: liveState.music });
  });

  socket.on('music-show-notification', (data = {}, callback) => {
    const cb = typeof data === 'function' ? data : callback;
    if (!isAuthorized()) return;
    const track = liveState.music.currentTrack || musicData.tracks.find(t => t.id === liveState.music.currentTrackId) || musicData.tracks[0];
    if (!track) {
      if (typeof cb === 'function') cb({ success: false, error: 'No hay canción seleccionada' });
      return;
    }
    const dur = typeof data.durationSec === 'number' ? data.durationSec : liveState.music.notificationDurationSec;
    setMusicHudVisibilityOnServer(true, dur);
    liveState.music.updatedAt = Date.now();
    saveSettings();
    io.emit('state-update', liveState);
    io.emit('music-now-playing-notification', {
      track,
      playlistName: (musicData.playlists.find(p => p.id === liveState.music.activePlaylistId)?.name) || 'Playlist General Stream',
      durationSec: dur,
      timestamp: Date.now()
    });
    if (typeof cb === 'function') cb({ success: true, track, music: liveState.music });
  });

  socket.on('music-hide-notification', (data = {}, callback) => {
    const cb = typeof data === 'function' ? data : callback;
    if (!isAuthorized()) return;
    setMusicHudVisibilityOnServer(false);
    liveState.music.updatedAt = Date.now();
    saveSettings();
    io.emit('state-update', liveState);
    io.emit('music-hide-now-playing');
    if (typeof cb === 'function') cb({ success: true, music: liveState.music });
  });

  // 5.c. Overlay Superior Dinámico BirraVerde (HUD, Marquesina y Espectro Musical Inferior)
  socket.on('toggle-top-hud', (payload) => {
    if (!isAuthorized()) return;
    if (payload && typeof payload.isVisible === 'boolean') {
      liveState.topHud.isVisible = payload.isVisible;
    } else {
      liveState.topHud.isVisible = !liveState.topHud.isVisible;
    }
    saveSettings();
    io.emit('state-update', liveState);
  });

  socket.on('toggle-top-hud-spectrum', (payload, callback) => {
    const cb = typeof payload === 'function' ? payload : callback;
    if (!isAuthorized()) return;
    if (payload && typeof payload.enabled === 'boolean') {
      liveState.topHud.spectrumEnabled = payload.enabled;
    } else {
      liveState.topHud.spectrumEnabled = !(liveState.topHud.spectrumEnabled !== false);
    }
    saveSettings();
    io.emit('state-update', liveState);
    if (typeof cb === 'function') {
      cb({ success: true, spectrumEnabled: liveState.topHud.spectrumEnabled });
    }
  });

  socket.on('update-top-hud-text', (data) => {
    if (!isAuthorized()) return;
    if (data && typeof data.text === 'string') {
      liveState.topHud.customText = data.text.trim();
      saveSettings();
      io.emit('state-update', liveState);
    }
  });

  socket.on('trigger-hud-alert', (alertData) => {
    if (!isAuthorized()) return;
    // alertData: { type: 'follow'|'donation'|'comment'|'subscription'|'gifted_sub'|'raid', user, detail, amount }
    const enriched = { ...(alertData || {}) };
    const type = String(enriched.type || 'follow').toLowerCase();
    if (['follow', 'donation', 'subscription', 'gifted_sub', 'raid', 'reward'].includes(type)) {
      const style = (liveState.chatOverlay && liveState.chatOverlay.ttsStyle) || 'equipo';
      enriched.rawTtsPhrase = enriched.rawTtsPhrase || buildKickAlertThankYouPhrase({
        actionType: type,
        targetUser: enriched.user || 'un espectador',
        amount: enriched.amount || '',
        detail: enriched.detail || '',
        style
      });
      enriched.speakOnHudAlert = enriched.tts !== false && liveState.chatOverlay.ttsEnabled !== false;
      enriched.ttsRate = liveState.chatOverlay.ttsRate || 0.93;
      enriched.ttsPitch = liveState.chatOverlay.ttsPitch || 0.82;
      enriched.ttsVoiceName = liveState.chatOverlay.ttsVoiceName || '';
    }
    io.emit('hud-alert', enriched);
  });

  // 5.c.2. Contador de Próximo Evento en Pantallas de Espera
  socket.on('toggle-event-countdown', (payload, callback) => {
    if (!isAuthorized()) return;
    if (payload && typeof payload.enabled === 'boolean') {
      liveState.eventCountdown.enabled = payload.enabled;
    } else {
      liveState.eventCountdown.enabled = !liveState.eventCountdown.enabled;
    }
    liveState.eventCountdown.updatedAt = Date.now();
    saveSettings();
    io.emit('state-update', liveState);
    if (typeof callback === 'function') {
      callback({ success: true, eventCountdown: liveState.eventCountdown });
    }
  });

  socket.on('update-event-countdown', (data, callback) => {
    if (!isAuthorized()) return;
    if (!data || typeof data !== 'object') return;
    applyEventCountdownUpdateData(data);
    saveSettings();
    io.emit('state-update', liveState);
    if (typeof callback === 'function') {
      callback({ success: true, eventCountdown: liveState.eventCountdown });
    }
  });

  // 5.d. Overlay Inferior de Chat Destacado y TTS
  socket.on('trigger-chat-announcement', (data) => {
    if (!isAuthorized()) return;
    // data: { user: '@...', text: '...', tts: boolean }
    if (!data || !data.text) return;

    let cleanText = String(data.text).trim();
    const prefix = liveState.chatOverlay.commandPrefix || '!anuncio';
    if (cleanText.toLowerCase().startsWith(prefix.toLowerCase())) {
      cleanText = cleanText.slice(prefix.length).trim();
    }
    if (!cleanText) return;

    const payload = {
      user: data.user || '@espectador',
      text: cleanText,
      prefix: prefix,
      tts: typeof data.tts === 'boolean' ? data.tts : liveState.chatOverlay.ttsEnabled,
      ttsStyle: typeof data.ttsStyle === 'string' ? data.ttsStyle : (liveState.chatOverlay.ttsStyle || 'equipo'),
      ttsRate: typeof data.ttsRate === 'number' && !isNaN(data.ttsRate) ? data.ttsRate : (liveState.chatOverlay.ttsRate || 0.93),
      ttsPitch: typeof data.ttsPitch === 'number' && !isNaN(data.ttsPitch) ? data.ttsPitch : (liveState.chatOverlay.ttsPitch || 0.82),
      ttsVoiceName: typeof data.ttsVoiceName === 'string' ? data.ttsVoiceName : (liveState.chatOverlay.ttsVoiceName || ''),
      platform: data.platform === 'youtube' ? 'youtube' : 'kick',
      source: 'manual',
      isTest: Boolean(data.isTest),
      timestamp: Date.now()
    };

    liveState.chatOverlay.isVisible = true;
    liveState.chatOverlay.lastMessage = payload;
    io.emit('state-update', liveState);
    io.emit('chat-announcement', payload);
  });

  socket.on('hide-chat-announcement', () => {
    if (!isAuthorized()) return;
    liveState.chatOverlay.isVisible = false;
    io.emit('state-update', liveState);
    io.emit('stop-chat-tts');
  });

  // ============================================================
  // 5.e. APARTADO DE MODS: CHAT INTERNO ADMIN <-> MODS, ALERTA EN STREAM Y TTS ESPECIAL DE MODS
  // ============================================================
  socket.on('send-mods-chat', (data, callback) => {
    const authUser = getAuthenticatedUserFromSocket(socket);
    if (!authUser) return;
    const text = data && typeof data.text === 'string' ? data.text.trim() : '';
    if (!text) return;

    const msg = {
      id: `modmsg-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      userId: authUser.id,
      username: authUser.username,
      displayName: authUser.displayName || authUser.username,
      level: authUser.level, // 'nivel_1' | 'mods'
      text: text.slice(0, 800),
      timestamp: Date.now()
    };

    modsChatHistory.push(msg);
    if (modsChatHistory.length > 200) {
      modsChatHistory = modsChatHistory.slice(-200);
    }
    saveModsChat(modsChatHistory);
    io.emit('mods-chat-message', msg);

    if (typeof callback === 'function') {
      callback({ ok: true, success: true, message: msg });
    }
  });

  socket.on('clear-mods-chat', (callback) => {
    const authUser = getAuthenticatedUserFromSocket(socket);
    if (!authUser) return;
    modsChatHistory = [];
    saveModsChat(modsChatHistory);
    io.emit('mods-chat-history', []);
    if (typeof callback === 'function') {
      callback({ ok: true, success: true });
    }
  });

  // Activar alerta visual en esquina inferior izquierda del stream (con sonido de 1 segundo al recibirla)
  socket.on('activate-mod-alert', (data, callback) => {
    const cb = typeof data === 'function' ? data : callback;
    const authUser = getAuthenticatedUserFromSocket(socket);
    if (!authUser) return;

    liveState.modAlert = {
      isActive: true,
      triggeredBy: authUser.displayName || authUser.username || 'MODS',
      triggeredAt: Date.now()
    };

    io.emit('state-update', liveState);
    io.emit('mod-alert-triggered', liveState.modAlert);

    if (typeof cb === 'function') {
      cb({ ok: true, success: true, modAlert: liveState.modAlert });
    }
  });

  // Desactivar alerta (Solo cuando el MOD la desactiva o el Admin entra al apartado de MODS)
  socket.on('deactivate-mod-alert', (data, callback) => {
    const cb = typeof data === 'function' ? data : callback;
    const authUser = getAuthenticatedUserFromSocket(socket);
    if (!authUser) return;

    if (liveState.modAlert.isActive) {
      liveState.modAlert.isActive = false;
      io.emit('state-update', liveState);
      io.emit('mod-alert-cleared', {
        clearedBy: authUser.displayName || authUser.username,
        reason: (data && typeof data === 'object' && data.reason) || 'manual-mod'
      });
    }

    if (typeof cb === 'function') {
      cb({ ok: true, success: true, modAlert: liveState.modAlert });
    }
  });

  // Cuando el Admin (Usuario Nivel 1) entra o interactúa activamente en el apartado de MODS, se desactiva la alerta si estaba activa
  socket.on('admin-entered-mods', (data, callback) => {
    const cb = typeof data === 'function' ? data : callback;
    const authUser = getAuthenticatedUserFromSocket(socket);
    if (!authUser || authUser.level !== 'nivel_1') return;

    if (liveState.modAlert && liveState.modAlert.isActive) {
      liveState.modAlert.isActive = false;
      io.emit('state-update', liveState);
      io.emit('mod-alert-cleared', {
        clearedBy: authUser.displayName || authUser.username,
        reason: 'admin-entered-mods'
      });
    }

    if (typeof cb === 'function') {
      cb({ ok: true, success: true, modAlert: liveState.modAlert });
    }
  });

  // Reporte de presencia real del Admin (En Línea vs Ausente / Ventana Minimizada / Otra Pestaña)
  socket.on('admin-presence-report', (data) => {
    const authUser = getAuthenticatedUserFromSocket(socket);
    if (!authUser || authUser.level !== 'nivel_1') return;

    const activeTab = (data && typeof data.activeTab === 'string') ? data.activeTab : 'main';
    const isVisible = !!(data && data.isVisible);
    const isFocused = !!(data && data.isFocused);
    const isIdle = !!(data && data.isIdle);

    let status = 'away';
    if (isVisible && isFocused && !isIdle) {
      status = activeTab === 'mods' ? 'online_mods' : 'online_panel';
    } else {
      status = 'away';
    }

    adminSocketsPresence.set(socket.id, {
      status,
      activeTab,
      isVisible,
      isFocused,
      isIdle,
      username: authUser.displayName || authUser.username || 'Admin',
      updatedAt: Date.now()
    });
    recomputeAdminPresence();
  });

  // TTS Especial de MODS para hablar en el stream
  socket.on('trigger-mod-tts', (data, callback) => {
    const cb = typeof data === 'function' ? data : callback;
    const authUser = getAuthenticatedUserFromSocket(socket);
    if (!authUser) return;
    const rawText = data && typeof data.text === 'string' ? data.text.trim() : '';
    if (!rawText) return;

    const payload = {
      isModSpecial: true,
      user: authUser.displayName || authUser.username || 'MODS',
      username: authUser.username || 'mods',
      level: authUser.level,
      text: rawText,
      introStyle: (data && data.introStyle) || 'mod_equipo',
      prefix: 'MODS TTS',
      tts: true,
      ttsRate: liveState.chatOverlay.ttsRate || 0.93,
      ttsPitch: liveState.chatOverlay.ttsPitch || 0.82,
      ttsVoiceName: liveState.chatOverlay.ttsVoiceName || '',
      timestamp: Date.now()
    };

    liveState.chatOverlay.isVisible = true;
    liveState.chatOverlay.lastMessage = payload;
    io.emit('state-update', liveState);
    io.emit('mod-tts-announcement', payload);

    if (typeof cb === 'function') {
      cb({ ok: true, success: true, payload });
    }
  });

  socket.on('hide-mod-tts', () => {
    if (!isAuthorized()) return;
    liveState.chatOverlay.isVisible = false;
    io.emit('state-update', liveState);
    io.emit('stop-mod-tts');
  });

  socket.on('toggle-chat-tts', (payload) => {
    if (!isAuthorized()) return;
    if (payload && typeof payload.enabled === 'boolean') {
      liveState.chatOverlay.ttsEnabled = payload.enabled;
    } else {
      liveState.chatOverlay.ttsEnabled = !liveState.chatOverlay.ttsEnabled;
    }
    saveSettings();
    io.emit('state-update', liveState);
  });

  socket.on('update-chat-prefix', (data) => {
    if (!isAuthorized()) return;
    if (data && typeof data.prefix === 'string' && data.prefix.trim()) {
      liveState.chatOverlay.commandPrefix = data.prefix.trim();
      saveSettings();
      io.emit('state-update', liveState);
    }
  });

  socket.on('update-chat-tts-config', (data) => {
    if (!isAuthorized()) return;
    if (!data) return;
    if (typeof data.style === 'string') liveState.chatOverlay.ttsStyle = data.style;
    if (typeof data.rate === 'number') liveState.chatOverlay.ttsRate = data.rate;
    if (typeof data.pitch === 'number') liveState.chatOverlay.ttsPitch = data.pitch;
    if (typeof data.voiceName === 'string') liveState.chatOverlay.ttsVoiceName = data.voiceName;
    saveSettings();
    io.emit('state-update', liveState);
  });

  socket.on('update-youtube-chat-url', (data, callback) => {
    if (!isAuthorized()) {
      if (typeof callback === 'function') callback({ success: false, error: 'No autorizado' });
      return;
    }
    const rawInput = (data && typeof data.url === 'string') ? data.url.trim() : '';
    const videoId = extractYouTubeLiveVideoId(rawInput);
    if (!videoId) {
      if (typeof callback === 'function') {
        callback({ success: false, error: 'Link o ID de YouTube Live inválido. Pegá el link del chat o del directo.' });
      }
      return;
    }
    const normalizedUrl = rawInput.startsWith('http')
      ? rawInput
      : `https://studio.youtube.com/live_chat?is_popout=1&v=${videoId}`;

    liveState.chatOverlay.youtubeUrl = normalizedUrl;
    liveState.chatOverlay.youtubeVideoId = videoId;
    saveSettings();
    io.emit('state-update', liveState);

    restartYouTubeChatListener(videoId, normalizedUrl);
    if (typeof callback === 'function') {
      callback({ success: true, videoId, url: normalizedUrl });
    }
  });

  socket.on('save-fight', (fightData, callback) => {
    if (!isAuthorized()) return;
    if (!fightData) return;

    if (!fightData.id) {
      fightData.id = `fight-${Date.now()}`;
      fights.push(fightData);
    } else {
      const idx = fights.findIndex(f => f.id === fightData.id);
      if (idx !== -1) {
        fights[idx] = { ...fights[idx], ...fightData };
      } else {
        fights.push(fightData);
      }
    }
    saveFights(fights);

    // Si el combate guardado está actualmente activo en pantalla, actualizarlo
    if (liveState.vs.isActive && liveState.vs.fight && liveState.vs.fight.id === fightData.id) {
      liveState.vs.fight = fightData;
      io.emit('state-update', liveState);
    }

    io.emit('fights-updated', fights);
    if (typeof callback === 'function') callback({ success: true, fight: fightData });
  });

  socket.on('delete-fight', (id, callback) => {
    if (!isAuthorized()) return;
    fights = fights.filter(f => f.id !== id);
    saveFights(fights);

    if (liveState.vs.isActive && liveState.vs.fight && liveState.vs.fight.id === id) {
      liveState.vs.isActive = false;
      liveState.vs.fight = null;
      io.emit('state-update', liveState);
    }

    io.emit('fights-updated', fights);
    if (typeof callback === 'function') callback({ success: true });
  });

  // 6. Configuración: Escala y Auto-Hide (Persistencia total)
  socket.on('set-scale', (scalePercent) => {
    if (!isAuthorized()) return;
    const s = Math.min(100, Math.max(40, Number(scalePercent) || 65));
    liveState.scale = s;
    saveSettings();
    io.emit('state-update', liveState);
  });

  socket.on('set-autohide', (seconds) => {
    if (!isAuthorized()) return;
    const sec = Math.max(0, parseInt(seconds, 10) || 0);
    liveState.defaultAutoHide = sec;
    saveSettings();
    io.emit('state-update', liveState);
  });

  // 7. Guardar / Editar / Eliminar / Sincronizar Presentadores
  socket.on('save-presenter', (presData, callback) => {
    if (!isAuthorized()) return;
    if (!presData) return;

    if (!presData.id) {
      presData.id = `pres-${Date.now()}`;
      presenters.push(presData);
    } else {
      const idx = presenters.findIndex(p => p.id === presData.id);
      if (idx !== -1) {
        presenters[idx] = { ...presenters[idx], ...presData };
      } else {
        presenters.push(presData);
      }
    }
    savePresenters(presenters);

    // Si el presentador guardado está en vivo o en cola, actualizarlo de inmediato
    let stateChanged = false;
    if (liveState.left.presenter && liveState.left.presenter.id === presData.id) {
      liveState.left.presenter = { ...liveState.left.presenter, ...presData };
      stateChanged = true;
    }
    if (liveState.right.presenter && liveState.right.presenter.id === presData.id) {
      liveState.right.presenter = { ...liveState.right.presenter, ...presData };
      stateChanged = true;
    }
    if (liveState.queue.left && liveState.queue.left.id === presData.id) {
      liveState.queue.left = { ...liveState.queue.left, ...presData };
      stateChanged = true;
    }
    if (liveState.queue.right && liveState.queue.right.id === presData.id) {
      liveState.queue.right = { ...liveState.queue.right, ...presData };
      stateChanged = true;
    }

    if (stateChanged) {
      saveSettings();
      io.emit('state-update', liveState);
    }
    io.emit('presenters-updated', presenters);

    if (typeof callback === 'function') {
      callback({ success: true, presenter: presData });
    }
  });

  socket.on('delete-presenter', (id, callback) => {
    if (!isAuthorized()) return;
    presenters = presenters.filter(p => p.id !== id);
    savePresenters(presenters);

    let stateChanged = false;
    if (liveState.left.presenter && liveState.left.presenter.id === id) {
      liveState.left.isVisible = false;
      liveState.left.presenter = null;
      stateChanged = true;
    }
    if (liveState.right.presenter && liveState.right.presenter.id === id) {
      liveState.right.isVisible = false;
      liveState.right.presenter = null;
      stateChanged = true;
    }
    if (liveState.queue.left && liveState.queue.left.id === id) {
      liveState.queue.left = presenters[0] || null;
      stateChanged = true;
    }
    if (liveState.queue.right && liveState.queue.right.id === id) {
      liveState.queue.right = presenters[1] || presenters[0] || null;
      stateChanged = true;
    }

    if (stateChanged) {
      saveSettings();
      io.emit('state-update', liveState);
    }
    io.emit('presenters-updated', presenters);

    if (typeof callback === 'function') {
      callback({ success: true, id });
    }
  });

  // 8. Sincronización masiva (para respaldos o auto-recuperación de localStorage)
  socket.on('sync-all-presenters', (list, callback) => {
    if (!isAuthorized()) return;
    if (Array.isArray(list) && list.length > 0) {
      // Merge preservando IDs únicos
      const map = new Map();
      presenters.forEach(p => map.set(p.id, p));
      list.forEach(p => map.set(p.id, p));
      presenters = Array.from(map.values());
      savePresenters(presenters);
      io.emit('presenters-updated', presenters);
      if (typeof callback === 'function') callback({ success: true, count: presenters.length });
    }
  });

  socket.on('import-backup', (backupData, callback) => {
    if (!isAuthorized()) return;
    try {
      if (backupData.presenters && Array.isArray(backupData.presenters)) {
        presenters = backupData.presenters;
        savePresenters(presenters);
      }
      if (backupData.settings) {
        if (typeof backupData.settings.scale === 'number') liveState.scale = backupData.settings.scale;
        if (typeof backupData.settings.defaultAutoHide === 'number') liveState.defaultAutoHide = backupData.settings.defaultAutoHide;
        if (backupData.settings.eventCountdown && typeof backupData.settings.eventCountdown === 'object') {
          liveState.eventCountdown = { ...liveState.eventCountdown, ...backupData.settings.eventCountdown };
        }
      }
      if (presenters.length > 0) {
        liveState.queue.left = presenters[0];
        liveState.queue.right = presenters[1] || presenters[0];
      }
      saveSettings();
      io.emit('state-update', liveState);
      io.emit('presenters-updated', presenters);
      if (typeof callback === 'function') callback({ success: true });
    } catch (err) {
      if (typeof callback === 'function') callback({ success: false, error: err.message });
    }
  });

  // ============================================================
  // EVENTOS DE WEBRTC Y SALAS MULTICAM
  // ============================================================

  // Enviar estado actual a nuevos clientes conectados
  socket.emit('multicam-settings-updated', multicamSettings);
  socket.emit('multicam-admin-peers-updated', { roomId: 'main', peers: getRoomPeers('main') });
  socket.emit('multicam-waiting-updated', { roomId: 'main', waiting: getWaitingPeers('main') });
  socket.emit('multicam-banned-ips-updated', { bannedIps: Array.from(bannedIps) });

  // Solicitud de ingreso a la sala (Verificación / Sala de Espera para que el Host acepte o rechace)
  socket.on('multicam-request-join', ({ roomId = 'main', peerId, userInfo = {}, role = 'guest' }, callback) => {
    if (!peerId) {
      if (typeof callback === 'function') callback({ success: false, error: 'peerId requerido' });
      return;
    }

    if (!multicamRooms[roomId]) {
      multicamRooms[roomId] = { peers: {}, waiting: {} };
    }
    if (!multicamRooms[roomId].waiting) {
      multicamRooms[roomId].waiting = {};
    }

    const clientIp = getClientIp(socket);
    if (role !== 'overlay' && bannedIps.has(clientIp)) {
      socket.emit('multicam-banned', { reason: 'Has sido bloqueado de esta sala por el anfitrión.' });
      if (typeof callback === 'function') callback({ success: false, banned: true, error: 'Has sido bloqueado por el anfitrión.' });
      socket.disconnect(true);
      return;
    }

    // Si es un overlay de OBS o un participante que ya fue aprobado previamente en esta sesión, aprobar directo
    if (role === 'overlay' || approvedPeerIds.has(peerId)) {
      if (typeof callback === 'function') {
        callback({ success: true, status: 'approved' });
      }
      return;
    }

    let initials = userInfo.initials;
    if (!initials && userInfo.name) {
      const parts = userInfo.name.trim().split(/\s+/);
      initials = (parts.length > 1)
        ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
        : parts[0].substring(0, 2).toUpperCase();
    }
    if (!initials) initials = 'BV';

    const isHost = !!(userInfo.isHost || role === 'host');
    const existingWaiting = multicamRooms[roomId].waiting[peerId];
    const waitingPeer = {
      id: peerId,
      socketId: socket.id,
      roomId,
      role: isHost ? 'host' : 'guest',
      isHost,
      name: userInfo.name || 'Invitado',
      photo: userInfo.photo || '',
      initials,
      hasVideo: userInfo.hasVideo !== false,
      hasAudio: userInfo.hasAudio !== false,
      clientIp,
      requestedAt: existingWaiting ? existingWaiting.requestedAt : Date.now(),
      ttsAnnounced: false
    };

    multicamRooms[roomId].waiting[peerId] = waitingPeer;
    socket.multicamRoomId = roomId;
    socket.multicamPeerId = peerId;
    socket.multicamWaiting = true;

    const timerKey = `${roomId}:${peerId}`;
    if (waitingTtsTimers.has(timerKey)) {
      clearTimeout(waitingTtsTimers.get(timerKey));
    }

    // 1. Primero disparar el TTS y el vector de audio brillante en verde en la esquina inferior derecha de OBS
    io.emit('multicam-join-request-tts-start', { roomId, peer: waitingPeer });

    // 2. Respaldo automático: si el audio está muteado o ningún navegador confirma el fin del TTS en 5.2s, mostrar la notificación en Escenas
    const fallbackMs = (liveState.masterMuted || multicamSettings.audioMutedOverall || (liveState.chatOverlay && liveState.chatOverlay.ttsEnabled === false))
      ? 600
      : 5200;
    const t = setTimeout(() => {
      completeJoinRequestTts(roomId, peerId);
    }, fallbackMs);
    waitingTtsTimers.set(timerKey, t);

    if (typeof callback === 'function') {
      callback({ success: true, status: 'waiting' });
    }
  });

  // Confirmación de que OBS Overlay tomó la reproducción del TTS de ingreso (evita eco doble en Admin)
  socket.on('join-request-tts-ack', (data) => {
    io.emit('join-request-tts-ack', data);
  });

  // Cuando el TTS termina de anunciar al usuario que intenta entrar, mostrar la notificación en Escenas
  socket.on('multicam-join-request-tts-complete', ({ roomId = 'main', peerId } = {}) => {
    completeJoinRequestTts(roomId, peerId);
  });

  // Cancelar solicitud de ingreso desde /guest
  socket.on('multicam-cancel-join', ({ roomId = 'main', peerId }) => {
    const targetId = peerId || socket.multicamPeerId;
    const timerKey = `${roomId}:${targetId}`;
    if (waitingTtsTimers.has(timerKey)) {
      clearTimeout(waitingTtsTimers.get(timerKey));
      waitingTtsTimers.delete(timerKey);
    }
    if (targetId && multicamRooms[roomId] && multicamRooms[roomId].waiting && multicamRooms[roomId].waiting[targetId]) {
      delete multicamRooms[roomId].waiting[targetId];
      socket.multicamWaiting = false;
      io.emit('multicam-join-request-tts-ended', { roomId, peerId: targetId });
      io.emit('multicam-waiting-updated', { roomId, waiting: getWaitingPeers(roomId) });
    }
  });

  // Aprobar ingreso de un participante desde el Panel de Host
  socket.on('multicam-approve-join', ({ roomId = 'main', peerId, asHost = null }) => {
    if (!isAuthorized()) return;
    if (!peerId || !multicamRooms[roomId] || !multicamRooms[roomId].waiting) return;
    const waitingPeer = multicamRooms[roomId].waiting[peerId];
    approvedPeerIds.add(peerId);
    delete multicamRooms[roomId].waiting[peerId];

    if (waitingPeer && waitingPeer.socketId) {
      const finalIsHost = typeof asHost === 'boolean' ? asHost : !!waitingPeer.isHost;
      io.to(waitingPeer.socketId).emit('multicam-join-approved', {
        roomId,
        peerId,
        isHost: finalIsHost
      });
    }

    io.emit('multicam-waiting-updated', { roomId, waiting: getWaitingPeers(roomId) });
  });

  // Aprobar a todos los que están en sala de espera
  socket.on('multicam-approve-all-waiting', ({ roomId = 'main' } = {}) => {
    if (!isAuthorized()) return;
    if (!multicamRooms[roomId] || !multicamRooms[roomId].waiting) return;
    const waitingList = Object.values(multicamRooms[roomId].waiting);
    multicamRooms[roomId].waiting = {};

    waitingList.forEach(waitingPeer => {
      approvedPeerIds.add(waitingPeer.id);
      if (waitingPeer.socketId) {
        io.to(waitingPeer.socketId).emit('multicam-join-approved', {
          roomId,
          peerId: waitingPeer.id,
          isHost: !!waitingPeer.isHost
        });
      }
    });

    io.emit('multicam-waiting-updated', { roomId, waiting: [] });
  });

  // Rechazar ingreso de un participante desde el Panel de Host (con opción de banear IP)
  socket.on('multicam-reject-join', ({ roomId = 'main', peerId, banIp = false }) => {
    if (!isAuthorized()) return;
    if (!peerId || !multicamRooms[roomId] || !multicamRooms[roomId].waiting) return;
    const waitingPeer = multicamRooms[roomId].waiting[peerId];
    approvedPeerIds.delete(peerId);
    delete multicamRooms[roomId].waiting[peerId];

    if (waitingPeer) {
      if (banIp && waitingPeer.clientIp && waitingPeer.clientIp !== 'unknown') {
        bannedIps.add(waitingPeer.clientIp);
        saveBannedIps();
        io.emit('multicam-banned-ips-updated', { bannedIps: Array.from(bannedIps) });
        if (waitingPeer.socketId) {
          io.to(waitingPeer.socketId).emit('multicam-banned', {
            reason: 'Tu solicitud de ingreso fue rechazada y tu IP fue bloqueada por el anfitrión.'
          });
        }
      } else if (waitingPeer.socketId) {
        io.to(waitingPeer.socketId).emit('multicam-join-rejected', {
          reason: 'El anfitrión no autorizó tu ingreso a la sala en este momento.'
        });
      }
    }

    io.emit('multicam-waiting-updated', { roomId, waiting: getWaitingPeers(roomId) });
  });

  // Unirse a una sala (Invitado, Host u Overlay de OBS)
  socket.on('multicam-join', ({ roomId = 'main', peerId, userInfo = {}, role = 'guest' }, callback) => {
    if (!peerId) {
      if (typeof callback === 'function') callback({ success: false, error: 'peerId requerido' });
      return;
    }

    if (!multicamRooms[roomId]) {
      multicamRooms[roomId] = { peers: {}, waiting: {} };
    }
    if (multicamRooms[roomId].waiting && multicamRooms[roomId].waiting[peerId]) {
      delete multicamRooms[roomId].waiting[peerId];
      io.emit('multicam-waiting-updated', { roomId, waiting: getWaitingPeers(roomId) });
    }
    socket.multicamWaiting = false;
    approvedPeerIds.add(peerId);

    // Iniciales automáticas estilo Teams (primer letra de nombre y apellido, o 2 primeras letras)
    let initials = userInfo.initials;
    if (!initials && userInfo.name) {
      const parts = userInfo.name.trim().split(/\s+/);
      initials = (parts.length > 1)
        ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
        : parts[0].substring(0, 2).toUpperCase();
    }
    if (!initials) initials = 'BV';

    const clientIp = getClientIp(socket);
    if (role === 'guest' && bannedIps.has(clientIp)) {
      socket.emit('multicam-banned', { reason: 'Has sido bloqueado de esta sala por el anfitrión.' });
      if (typeof callback === 'function') callback({ success: false, banned: true, error: 'Has sido bloqueado por el anfitrión.' });
      socket.disconnect(true);
      return;
    }

    const existingPeer = multicamRooms[roomId].peers[peerId];
    const isHost = existingPeer ? !!existingPeer.isHost : !!(userInfo.isHost || role === 'host');
    const peerData = {
      id: peerId,
      socketId: socket.id,
      roomId,
      role: isHost ? 'host' : role, // 'guest' | 'host' | 'overlay'
      isHost: isHost,
      name: userInfo.name || (existingPeer && existingPeer.name) || 'Invitado',
      photo: userInfo.photo || (existingPeer && existingPeer.photo) || '',
      initials,
      hasVideo: userInfo.hasVideo !== false,
      hasAudio: userInfo.hasAudio !== false,
      isStreamMuted: existingPeer ? !!existingPeer.isStreamMuted : false, // Silenciado en stream pero audible en sala
      isHidden: existingPeer ? !!existingPeer.isHidden : false,
      slot: existingPeer ? existingPeer.slot : null,
      clientIp,
      joinedAt: existingPeer ? existingPeer.joinedAt : Date.now()
    };

    multicamRooms[roomId].peers[peerId] = peerData;
    socket.multicamRoomId = roomId;
    socket.multicamPeerId = peerId;
    socket.multicamRole = role;

    socket.join('multicam-' + roomId);

    const currentPeers = getRoomPeers(roomId);
    
    // Notificar a todos en la sala del nuevo participante
    io.to('multicam-' + roomId).emit('multicam-peers-updated', { roomId, peers: currentPeers });
    // Notificar también al panel de Host general
    io.emit('multicam-admin-peers-updated', { roomId, peers: currentPeers });

    if (typeof callback === 'function') {
      callback({
        success: true,
        settings: multicamSettings,
        peerId,
        peers: currentPeers
      });
    }
  });

  // Señalización WebRTC (Offer, Answer, ICE Candidate)
  socket.on('multicam-signal', ({ toPeerId, fromPeerId, signal, roomId = 'main' }) => {
    const room = multicamRooms[roomId];
    if (room && room.peers[toPeerId]) {
      const targetSocketId = room.peers[toPeerId].socketId;
      io.to(targetSocketId).emit('multicam-signal', {
        fromPeerId: fromPeerId || socket.multicamPeerId,
        signal
      });
    }
  });

  // Actualizar perfil de participante en vivo (ej. apagar cámara, mutearse, cambiar nombre o foto)
  socket.on('multicam-update-profile', ({ roomId = 'main', userInfo }) => {
    const pId = socket.multicamPeerId;
    if (pId && multicamRooms[roomId] && multicamRooms[roomId].peers[pId]) {
      const peer = multicamRooms[roomId].peers[pId];
      if (typeof userInfo.name === 'string') peer.name = userInfo.name;
      if (typeof userInfo.photo === 'string') peer.photo = userInfo.photo;
      if (typeof userInfo.hasVideo === 'boolean') peer.hasVideo = userInfo.hasVideo;
      if (typeof userInfo.hasAudio === 'boolean') peer.hasAudio = userInfo.hasAudio;
      // Solo cambiar isHost desde el cliente si fue un cambio explícito del checkbox de Host, NUNCA al encender/apagar cámara o mic
      if (userInfo.explicitHostChange === true && typeof userInfo.isHost === 'boolean') {
        peer.isHost = userInfo.isHost;
        peer.role = userInfo.isHost ? 'host' : 'guest';
      }
      if (userInfo.initials) peer.initials = userInfo.initials;

      const currentPeers = getRoomPeers(roomId);
      io.to('multicam-' + roomId).emit('multicam-peers-updated', { roomId, peers: currentPeers });
      io.emit('multicam-admin-peers-updated', { roomId, peers: currentPeers });
    }
  });

  // Señalización en tiempo real de quién está hablando (permite iluminar en verde en OBS incluso al Host cuyo audio no pasa a OBS)
  socket.on('multicam-speaking', ({ roomId = 'main', peerId, speaking }) => {
    const pId = peerId || socket.multicamPeerId;
    if (!pId) return;
    io.emit('multicam-peer-speaking', { roomId, peerId: pId, speaking: !!speaking });
  });

  // Designar / Desmarcar Anfitrión (Host) desde panel o cliente
  socket.on('multicam-set-host', ({ roomId = 'main', peerId, isHost }) => {
    if (!isAuthorized()) return;
    if (multicamRooms[roomId] && multicamRooms[roomId].peers[peerId]) {
      const peer = multicamRooms[roomId].peers[peerId];
      peer.isHost = !!isHost;
      peer.role = isHost ? 'host' : 'guest';
      if (peer.socketId) {
        io.to(peer.socketId).emit('multicam-host-status-changed', { isHost: !!isHost });
      }
      const currentPeers = getRoomPeers(roomId);
      io.to('multicam-' + roomId).emit('multicam-peers-updated', { roomId, peers: currentPeers });
      io.emit('multicam-admin-peers-updated', { roomId, peers: currentPeers });
    }
  });

  // Cambio de Escena Multicam desde el panel de Host
  socket.on('multicam-change-scene', ({ scene }) => {
    if (!isAuthorized()) return;
    if (scene) {
      multicamSettings.activeScene = scene;
      saveMulticamSettings();
      io.emit('multicam-settings-updated', multicamSettings);
    }
  });

  // Guardar ajustes generales de multicam
  socket.on('multicam-save-settings', (newSettings) => {
    if (!isAuthorized()) return;
    multicamSettings = { ...multicamSettings, ...newSettings };
    saveMulticamSettings();
    io.emit('multicam-settings-updated', multicamSettings);
  });

  // Ocultar o mostrar una cámara específica en el overlay
  socket.on('multicam-toggle-peer-visibility', ({ roomId = 'main', peerId, isHidden }) => {
    if (!isAuthorized()) return;
    if (multicamRooms[roomId] && multicamRooms[roomId].peers[peerId]) {
      multicamRooms[roomId].peers[peerId].isHidden = !!isHidden;
      const currentPeers = getRoomPeers(roomId);
      io.to('multicam-' + roomId).emit('multicam-peers-updated', { roomId, peers: currentPeers });
      io.emit('multicam-admin-peers-updated', { roomId, peers: currentPeers });
    }
  });

  // Asignar slot / posición a una cámara
  socket.on('multicam-assign-slot', ({ roomId = 'main', peerId, slot }) => {
    if (!isAuthorized()) return;
    if (multicamRooms[roomId] && multicamRooms[roomId].peers[peerId]) {
      multicamRooms[roomId].peers[peerId].slot = slot;
      const currentPeers = getRoomPeers(roomId);
      io.to('multicam-' + roomId).emit('multicam-peers-updated', { roomId, peers: currentPeers });
      io.emit('multicam-admin-peers-updated', { roomId, peers: currentPeers });
    }
  });

  // Expulsar participante de la sala
  socket.on('multicam-kick-peer', ({ roomId = 'main', peerId }) => {
    if (!isAuthorized()) return;
    approvedPeerIds.delete(peerId);
    if (multicamRooms[roomId] && multicamRooms[roomId].peers[peerId]) {
      const targetSocketId = multicamRooms[roomId].peers[peerId].socketId;
      io.to(targetSocketId).emit('multicam-kicked');
      delete multicamRooms[roomId].peers[peerId];
      const currentPeers = getRoomPeers(roomId);
      io.to('multicam-' + roomId).emit('multicam-peers-updated', { roomId, peers: currentPeers });
      io.emit('multicam-admin-peers-updated', { roomId, peers: currentPeers });
    }
  });

  // Silenciar en Stream (en OBS queda mudo pero en la sala privada se sigue escuchando)
  socket.on('multicam-toggle-stream-mute', ({ roomId = 'main', peerId, isStreamMuted }) => {
    if (!isAuthorized()) return;
    if (multicamRooms[roomId] && multicamRooms[roomId].peers[peerId]) {
      multicamRooms[roomId].peers[peerId].isStreamMuted = !!isStreamMuted;
      const currentPeers = getRoomPeers(roomId);
      io.to('multicam-' + roomId).emit('multicam-peers-updated', { roomId, peers: currentPeers });
      io.emit('multicam-admin-peers-updated', { roomId, peers: currentPeers });
    }
  });

  // Forzar mute de micrófono al participante (en toda la sala)
  socket.on('multicam-force-mute-peer', ({ roomId = 'main', peerId }) => {
    if (!isAuthorized()) return;
    if (multicamRooms[roomId] && multicamRooms[roomId].peers[peerId]) {
      const targetSocketId = multicamRooms[roomId].peers[peerId].socketId;
      multicamRooms[roomId].peers[peerId].hasAudio = false;
      io.to(targetSocketId).emit('multicam-force-mute');
      const currentPeers = getRoomPeers(roomId);
      io.to('multicam-' + roomId).emit('multicam-peers-updated', { roomId, peers: currentPeers });
      io.emit('multicam-admin-peers-updated', { roomId, peers: currentPeers });
    }
  });

  // Banear participante por IP
  socket.on('multicam-ban-peer', ({ roomId = 'main', peerId, reason }) => {
    if (!isAuthorized()) return;
    approvedPeerIds.delete(peerId);
    if (multicamRooms[roomId] && multicamRooms[roomId].peers[peerId]) {
      const peer = multicamRooms[roomId].peers[peerId];
      const targetSocketId = peer.socketId;
      const ip = peer.clientIp;

      if (ip && ip !== 'unknown') {
        bannedIps.add(ip);
        saveBannedIps();
      }

      io.to(targetSocketId).emit('multicam-banned', { reason: reason || 'Has sido expulsado y bloqueado por el anfitrión.' });
      delete multicamRooms[roomId].peers[peerId];

      const currentPeers = getRoomPeers(roomId);
      io.to('multicam-' + roomId).emit('multicam-peers-updated', { roomId, peers: currentPeers });
      io.to('multicam-' + roomId).emit('multicam-peer-left', { peerId });
      io.emit('multicam-admin-peers-updated', { roomId, peers: currentPeers });
      io.emit('multicam-banned-ips-updated', { bannedIps: Array.from(bannedIps) });
    }
  });

  // Desbanear IP
  socket.on('multicam-unban-ip', ({ ip }) => {
    if (!isAuthorized()) return;
    if (ip && bannedIps.has(ip)) {
      bannedIps.delete(ip);
      saveBannedIps();
      io.emit('multicam-banned-ips-updated', { bannedIps: Array.from(bannedIps) });
    }
  });

  // Obtener lista de IPs baneadas
  socket.on('multicam-get-banned-ips', (callback) => {
    if (typeof callback === 'function') {
      callback({ bannedIps: Array.from(bannedIps) });
    }
  });

  // Enviar estado de Kick Chat, YouTube Live Chat y Combate La Velada al conectarse el socket
  socket.emit('kick-chat-status', kickChatState);
  socket.emit('youtube-chat-status', youtubeChatState);
  socket.emit('velada-state', veladaState);

  // Acciones de La Velada del Caos (Host/Moderador)
  socket.on('velada-action', ({ action, payload } = {}, callback) => {
    if (!isAuthorized()) {
      if (typeof callback === 'function') callback({ success: false, error: 'No autorizado' });
      return;
    }
    if (action) processVeladaAction(action, payload || {});
    if (typeof callback === 'function') callback({ success: true, state: veladaState });
  });

  // Puntaje en vivo desde /velada-puntos (teléfono del juez)
  socket.on('velada-score', ({ side, delta } = {}, callback) => {
    if ((side !== 'red' && side !== 'blue') || (delta !== 1 && delta !== -1)) {
      if (typeof callback === 'function') callback({ success: false });
      return;
    }
    processVeladaAction('score_delta', { side, delta });
    if (typeof callback === 'function') callback({ success: true, state: veladaState });
  });

  // Manejo de desconexión para limpiar WebRTC, presencia de Admin, jugadores de Quiz y sala de espera
  socket.on('disconnect', () => {
    if (adminSocketsPresence.has(socket.id)) {
      adminSocketsPresence.delete(socket.id);
      recomputeAdminPresence();
    }
    if (socket.quizPlayerId) {
      let quizChanged = false;
      liveState.quizGame.teams.forEach(t => {
        const p = t.players.find(item => item.id === socket.quizPlayerId && item.socketId === socket.id);
        if (p) {
          p.connected = false;
          quizChanged = true;
        }
      });
      if (quizChanged) {
        liveState.quizGame.updatedAt = Date.now();
        io.emit('state-update', liveState);
      }
    }
    const roomId = socket.multicamRoomId;
    const peerId = socket.multicamPeerId;
    if (roomId && peerId && multicamRooms[roomId]) {
      const timerKey = `${roomId}:${peerId}`;
      if (waitingTtsTimers.has(timerKey)) {
        clearTimeout(waitingTtsTimers.get(timerKey));
        waitingTtsTimers.delete(timerKey);
      }
      if (multicamRooms[roomId].waiting && multicamRooms[roomId].waiting[peerId]) {
        delete multicamRooms[roomId].waiting[peerId];
        io.emit('multicam-join-request-tts-ended', { roomId, peerId });
        io.emit('multicam-waiting-updated', { roomId, waiting: getWaitingPeers(roomId) });
      }
      if (multicamRooms[roomId].peers && multicamRooms[roomId].peers[peerId]) {
        delete multicamRooms[roomId].peers[peerId];
        const currentPeers = getRoomPeers(roomId);
        io.to('multicam-' + roomId).emit('multicam-peers-updated', { roomId, peers: currentPeers });
        io.to('multicam-' + roomId).emit('multicam-peer-left', { peerId });
        io.emit('multicam-admin-peers-updated', { roomId, peers: currentPeers });
      }
    }
  });
});

// ============================================================
// MOTOR TTS EN SERVIDOR (/api/tts -> MP3 COMPATIBLE 100% CON OBS)
// Voces neuronales reales (Masculinas y Femeninas) vía msedge-tts
// con respaldo automático en Google TTS.
// ============================================================
let MsEdgeTTS = null;
let EDGE_OUTPUT_FORMAT = null;
try {
  const edgePkg = require('msedge-tts');
  MsEdgeTTS = edgePkg.MsEdgeTTS;
  EDGE_OUTPUT_FORMAT = edgePkg.OUTPUT_FORMAT;
} catch (e) {
  console.warn('[TTS API] msedge-tts no disponible, se usará respaldo Google TTS:', e.message);
}

const CURATED_TTS_VOICES = {
  'es-AR-TomasNeural': {
    id: 'es-AR-TomasNeural',
    label: 'Masculino — Tomás (Argentina)',
    gender: 'male',
    lang: 'es-AR'
  },
  'es-ES-AlvaroNeural': {
    id: 'es-ES-AlvaroNeural',
    label: 'Masculino — Álvaro (España • Locutor)',
    gender: 'male',
    lang: 'es-ES'
  },
  'es-AR-ElenaNeural': {
    id: 'es-AR-ElenaNeural',
    label: 'Femenino — Elena (Argentina)',
    gender: 'female',
    lang: 'es-AR'
  },
  'es-MX-DaliaNeural': {
    id: 'es-MX-DaliaNeural',
    label: 'Femenino — Dalia (Latino)',
    gender: 'female',
    lang: 'es-MX'
  }
};

const DEFAULT_TTS_VOICE_ID = 'es-ES-AlvaroNeural';

function resolveCuratedVoiceId(rawVoice = '') {
  const v = String(rawVoice || '').trim();
  if (CURATED_TTS_VOICES[v]) return v;

  const lower = v.toLowerCase();
  if (!lower) return DEFAULT_TTS_VOICE_ID;

  // Compatibilidad con voces guardadas previamente del navegador
  if (lower.includes('tomas') || lower.includes('tomás') || (lower.includes('ar') && (lower.includes('male') || lower.includes('masc')))) {
    return 'es-AR-TomasNeural';
  }
  if (lower.includes('elena') || (lower.includes('ar') && (lower.includes('fem') || lower.includes('mujer')))) {
    return 'es-AR-ElenaNeural';
  }
  if (lower.includes('dalia') || lower.includes('sabina') || lower.includes('elvira') || lower.includes('paloma') || lower.includes('female') || lower.includes('femenin')) {
    return 'es-MX-DaliaNeural';
  }
  if (lower.includes('alvaro') || lower.includes('álvaro') || lower.includes('raul') || lower.includes('raúl') || lower.includes('jorge') || lower.includes('male') || lower.includes('masculin')) {
    return 'es-ES-AlvaroNeural';
  }
  return DEFAULT_TTS_VOICE_ID;
}

function numericRateToEdgePercent(rateVal) {
  const n = Number(rateVal);
  if (!Number.isFinite(n)) return '-5%';
  const pct = Math.max(-30, Math.min(35, Math.round((n - 1) * 100)));
  return `${pct >= 0 ? '+' : ''}${pct}%`;
}

function numericPitchToEdgePercent(pitchVal) {
  const n = Number(pitchVal);
  if (!Number.isFinite(n)) return '-6%';
  // Mapear 0.75..1.15 a un rango natural para voces neuronales (-16%..+12%)
  const pct = Math.max(-18, Math.min(14, Math.round((n - 1) * 65)));
  return `${pct >= 0 ? '+' : ''}${pct}%`;
}

const ttsAudioCache = new Map();
const TTS_CACHE_MAX_ENTRIES = 60;

function splitTtsTextIntoChunks(rawText, maxLen = 180) {
  const cleaned = String(rawText || '').replace(/\s+/g, ' ').trim().slice(0, 500);
  if (!cleaned) return [];
  if (cleaned.length <= maxLen) return [cleaned];

  const chunks = [];
  let remaining = cleaned;
  while (remaining.length > maxLen) {
    let splitIdx = -1;
    for (let i = maxLen; i >= Math.floor(maxLen * 0.45); i--) {
      if ('.!?;:'.includes(remaining[i])) {
        splitIdx = i + 1;
        break;
      }
    }
    if (splitIdx === -1) {
      splitIdx = remaining.lastIndexOf(' ', maxLen);
    }
    if (splitIdx <= 0) {
      splitIdx = maxLen;
    }
    chunks.push(remaining.slice(0, splitIdx).trim());
    remaining = remaining.slice(splitIdx).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks.filter(Boolean);
}

async function synthesizeEdgeNeuralTtsMp3(text, voiceId, rateVal, pitchVal) {
  if (!MsEdgeTTS || !EDGE_OUTPUT_FORMAT) return null;

  const cleanText = String(text || '').replace(/[<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 500);
  if (!cleanText) return null;

  const safeVoiceId = resolveCuratedVoiceId(voiceId);
  const rateStr = numericRateToEdgePercent(rateVal);
  const pitchStr = numericPitchToEdgePercent(pitchVal);

  const cacheKey = `edge|${safeVoiceId}|${rateStr}|${pitchStr}|${cleanText}`;
  if (ttsAudioCache.has(cacheKey)) {
    const cached = ttsAudioCache.get(cacheKey);
    ttsAudioCache.delete(cacheKey);
    ttsAudioCache.set(cacheKey, cached);
    return cached;
  }

  const redisTtsKey = `bv:tts:mp3:${makeRedisHash(cacheKey)}`;
  const redisCachedMp3 = await redisGetBuffer(redisTtsKey);
  if (redisCachedMp3) {
    ttsAudioCache.set(cacheKey, redisCachedMp3);
    if (ttsAudioCache.size > TTS_CACHE_MAX_ENTRIES) {
      ttsAudioCache.delete(ttsAudioCache.keys().next().value);
    }
    return redisCachedMp3;
  }

  const mp3Buffer = await new Promise((resolve, reject) => {
    let settled = false;
    const timeoutId = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error('Timeout Edge Neural TTS'));
      }
    }, 10000);

    (async () => {
      try {
        const tts = new MsEdgeTTS();
        await tts.setMetadata(safeVoiceId, EDGE_OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
        const { audioStream } = tts.toStream(cleanText, { rate: rateStr, pitch: pitchStr });
        const chunks = [];
        audioStream.on('data', (chunk) => chunks.push(chunk));
        audioStream.on('end', () => {
          if (settled) return;
          settled = true;
          clearTimeout(timeoutId);
          const buf = Buffer.concat(chunks);
          if (buf.length < 128) {
            reject(new Error('Audio Edge Neural TTS vacío'));
          } else {
            resolve(buf);
          }
        });
        audioStream.on('error', (err) => {
          if (settled) return;
          settled = true;
          clearTimeout(timeoutId);
          reject(err);
        });
      } catch (err) {
        if (!settled) {
          settled = true;
          clearTimeout(timeoutId);
          reject(err);
        }
      }
    })();
  });

  ttsAudioCache.set(cacheKey, mp3Buffer);
  if (ttsAudioCache.size > TTS_CACHE_MAX_ENTRIES) {
    const oldestKey = ttsAudioCache.keys().next().value;
    ttsAudioCache.delete(oldestKey);
  }
  redisSetBuffer(redisTtsKey, mp3Buffer, 604800).catch(() => {});
  return mp3Buffer;
}

async function synthesizeGoogleTtsMp3(text, lang = 'es-ES') {
  const safeLang = /^[a-z]{2}(-[A-Za-z]{2,4})?$/.test(String(lang || '')) ? String(lang) : 'es-ES';
  const chunks = splitTtsTextIntoChunks(text, 180);
  if (chunks.length === 0) return null;

  const cacheKey = `google|${safeLang}|${chunks.join(' ')}`;
  if (ttsAudioCache.has(cacheKey)) {
    const cached = ttsAudioCache.get(cacheKey);
    ttsAudioCache.delete(cacheKey);
    ttsAudioCache.set(cacheKey, cached);
    return cached;
  }

  const redisTtsKey = `bv:tts:mp3:${makeRedisHash(cacheKey)}`;
  const redisCachedMp3 = await redisGetBuffer(redisTtsKey);
  if (redisCachedMp3) {
    ttsAudioCache.set(cacheKey, redisCachedMp3);
    if (ttsAudioCache.size > TTS_CACHE_MAX_ENTRIES) {
      ttsAudioCache.delete(ttsAudioCache.keys().next().value);
    }
    return redisCachedMp3;
  }

  const buffers = [];
  for (const chunk of chunks) {
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=${encodeURIComponent(safeLang)}&client=tw-ob&q=${encodeURIComponent(chunk)}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);
    try {
      const resp = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
          'Referer': 'https://translate.google.com/',
          'Accept': 'audio/mpeg, audio/*;q=0.9, */*;q=0.8'
        }
      });
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }
      const arrBuf = await resp.arrayBuffer();
      const buf = Buffer.from(arrBuf);
      if (buf.length < 128) {
        throw new Error('Respuesta TTS vacía');
      }
      buffers.push(buf);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  const combined = Buffer.concat(buffers);
  ttsAudioCache.set(cacheKey, combined);
  if (ttsAudioCache.size > TTS_CACHE_MAX_ENTRIES) {
    const oldestKey = ttsAudioCache.keys().next().value;
    ttsAudioCache.delete(oldestKey);
  }
  redisSetBuffer(redisTtsKey, combined, 604800).catch(() => {});
  return combined;
}

app.get('/api/tts/voices', (req, res) => {
  res.json({
    defaultVoice: DEFAULT_TTS_VOICE_ID,
    voices: Object.values(CURATED_TTS_VOICES)
  });
});

app.get('/api/tts', async (req, res) => {
  try {
    const text = typeof req.query.text === 'string' ? req.query.text.trim() : '';
    const voiceId = resolveCuratedVoiceId(typeof req.query.voice === 'string' ? req.query.voice : (liveState.chatOverlay.ttsVoiceName || DEFAULT_TTS_VOICE_ID));
    const rate = req.query.rate !== undefined ? Number(req.query.rate) : (liveState.chatOverlay.ttsRate || 0.93);
    const pitch = req.query.pitch !== undefined ? Number(req.query.pitch) : (liveState.chatOverlay.ttsPitch || 0.82);

    if (!text) {
      return res.status(400).json({ error: 'Texto vacío para TTS' });
    }

    let mp3Buffer = null;
    let engine = 'edge-neural';

    try {
      mp3Buffer = await synthesizeEdgeNeuralTtsMp3(text, voiceId, rate, pitch);
    } catch (edgeErr) {
      console.warn(`[TTS API] Edge Neural falló (${voiceId}), usando respaldo Google TTS:`, edgeErr.message);
    }

    if (!mp3Buffer || mp3Buffer.length === 0) {
      const fallbackLang = (CURATED_TTS_VOICES[voiceId] && CURATED_TTS_VOICES[voiceId].lang) || 'es-ES';
      mp3Buffer = await synthesizeGoogleTtsMp3(text, fallbackLang);
      engine = 'google-fallback';
    }

    if (!mp3Buffer || mp3Buffer.length === 0) {
      return res.status(502).json({ error: 'No se pudo sintetizar audio TTS' });
    }

    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', mp3Buffer.length);
    res.setHeader('X-TTS-Engine', engine);
    res.setHeader('X-TTS-Voice', voiceId);
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(mp3Buffer);
  } catch (err) {
    console.warn('[TTS API] Error sintetizando audio:', err.message);
    res.status(502).json({ error: 'Error al sintetizar TTS' });
  }
});

// ============================================================
// INTEGRACIÓN KICK CHAT EN VIVO (Centrifugo + Respaldo Pusher)
// Detecta comando configurado (ej. !anuncio) Y Mensajes Destacados / Recompensas
// Canal: birraverde | ID: 113928888 | Chatroom ID: 113639376
// URL: https://kick.com/popout/birraverde/chat
// ============================================================
const KICK_CHANNEL_SLUG = 'birraverde';
const KICK_CHANNEL_ID = '113928888';
const KICK_CHATROOM_ID = '113639376';

let kickChatState = {
  connected: false,
  provider: null,
  lastPing: null,
  channel: KICK_CHANNEL_SLUG,
  chatroomId: KICK_CHATROOM_ID,
  recentAnnouncements: []
};

const seenKickMsgIds = new Set();
let kickWsInstance = null;
let kickReconnectTimer = null;
let kickRefreshTimer = null;

app.get('/api/kick/status', (req, res) => {
  res.json(kickChatState);
});

function escapeRegexChars(str) {
  return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function cleanKickEmotesForDisplay(text) {
  return String(text || '')
    .replace(/\[emote:\d+:([^\]]+)\]/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeForMatch(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function formatUsernameForSpeech(rawUser) {
  const cleaned = String(rawUser || 'un espectador')
    .replace(/^@+/, '')
    .replace(/[_\-.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || 'un espectador';
}

function formatAmountForSpeech(rawAmount) {
  let amt = String(rawAmount || '').trim();
  if (!amt) return '';
  amt = amt
    .replace(/^(?:us\$|usd\s*\$?)\s*([\d.,]+)/i, '$1 dólares')
    .replace(/^\$\s*([\d.,]+)\s*(?:usd|dolares|dólares)?$/i, '$1 dólares')
    .replace(/^€\s*([\d.,]+)/i, '$1 euros')
    .replace(/([\d.,]+)\s*kicks?/i, '$1 kicks');
  return amt;
}

const KICK_ALERT_BOT_USERNAMES = new Set([
  'kickbot',
  'kick_bot',
  'botrix',
  'streamelements',
  'streamlabs',
  'kick'
]);

const recentKickAlertDedup = new Map();

function isDuplicateKickAlert(actionType, targetUser) {
  const now = Date.now();
  for (const [k, ts] of recentKickAlertDedup.entries()) {
    if (now - ts > 15000) recentKickAlertDedup.delete(k);
  }
  const key = `${actionType}:${normalizeForMatch(String(targetUser || '').replace(/^@+/, ''))}`;
  if (recentKickAlertDedup.has(key)) return true;
  recentKickAlertDedup.set(key, now);
  return false;
}

function buildKickAlertThankYouPhrase({ actionType, targetUser, amount = '', count = null, months = '', detail = '', style = 'equipo' }) {
  const spokenUser = formatUsernameForSpeech(targetUser);
  const spokenAmount = formatAmountForSpeech(amount);
  const useEquipo = style !== 'classic';
  const lead = useEquipo ? 'Equipo, ' : '';

  switch (actionType) {
    case 'follow':
      return `${lead}muchas gracias a ${spokenUser} por seguir el canal. ¡Bienvenido al directo!`;
    case 'donation':
      return spokenAmount
        ? `${lead}muchísimas gracias a ${spokenUser} por su donación de ${spokenAmount}. ¡Se agradece muchísimo el apoyo!`
        : `${lead}muchísimas gracias a ${spokenUser} por su donación. ¡Se agradece muchísimo el apoyo!`;
    case 'gifted_sub': {
      const n = Number(count);
      const countText = n > 1 ? `${n} suscripciones` : 'una suscripción';
      return `${lead}increíble apoyo de ${spokenUser}, acaba de regalar ${countText} al canal. ¡Muchísimas gracias!`;
    }
    case 'subscription':
      return months
        ? `${lead}muchísimas gracias a ${spokenUser} por su suscripción de ${months} en el canal. ¡Gracias por el apoyo!`
        : `${lead}muchísimas gracias a ${spokenUser} por suscribirse al canal. ¡Bienvenido a la familia!`;
    case 'raid': {
      const n = Number(count);
      const viewersText = n > 0 ? ` con ${n} espectadores` : '';
      return `${lead}muchas gracias a ${spokenUser} por el raid${viewersText}. ¡Bienvenidos todos al directo!`;
    }
    case 'reward':
      return detail
        ? `${lead}gracias a ${spokenUser} por canjear ${detail} en el canal.`
        : `${lead}gracias a ${spokenUser} por canjear una recompensa en el canal.`;
    default:
      return `${lead}muchas gracias a ${spokenUser} por apoyar el stream.`;
  }
}

function getKickAlertDisplayMeta(actionType) {
  switch (actionType) {
    case 'follow':
      return { icon: '⭐', title: 'NUEVO FOLLOWER', badge: 'FOLLOW', hudType: 'follow', defaultDetail: 'acaba de seguir el canal' };
    case 'donation':
      return { icon: '💎', title: 'NUEVA DONACIÓN', badge: 'DONACIÓN', hudType: 'donation', defaultDetail: 'envió una donación al stream' };
    case 'gifted_sub':
      return { icon: '🎁', title: 'SUBS REGALADAS', badge: 'GIFT SUB', hudType: 'gifted_sub', defaultDetail: 'regaló suscripciones al canal' };
    case 'subscription':
      return { icon: '👑', title: 'NUEVA SUSCRIPCIÓN', badge: 'SUB', hudType: 'subscription', defaultDetail: 'se suscribió al canal' };
    case 'raid':
      return { icon: '🚀', title: 'RAID / HOST EN VIVO', badge: 'RAID', hudType: 'raid', defaultDetail: 'trajo su comunidad al stream' };
    case 'reward':
      return { icon: '🎯', title: 'RECOMPENSA CANJEADA', badge: 'RECOMPENSA', hudType: 'reward', defaultDetail: 'canjeó una recompensa' };
    default:
      return { icon: '🔔', title: 'ALERTA DE KICKBOT', badge: 'KICKBOT', hudType: 'follow', defaultDetail: 'apoyó la transmisión' };
  }
}

function parseKickBotAlertMessage(sender, rawContent) {
  const senderKey = normalizeForMatch(sender).replace(/\s+/g, '');
  if (!KICK_ALERT_BOT_USERNAMES.has(senderKey)) return null;

  const cleanContent = cleanKickEmotesForDisplay(rawContent);
  if (!cleanContent) return null;

  const norm = normalizeForMatch(cleanContent);

  // Extraer usuario mencionado con @ (soporta saltos de línea como "Gracias por seguirnos\n@0guita_ll")
  let targetUser = '';
  const atMatch = cleanContent.match(/@([a-zA-Z0-9_.-]{2,32})/);
  if (atMatch) {
    targetUser = `@${atMatch[1]}`;
  } else {
    // Respaldo si KickBot escribe el usuario sin @ antes de la acción
    const plainUserMatch = cleanContent.match(/^([a-zA-Z0-9_.-]{2,32})\s+(?:te\s+empez|acaba\s+de|se\s+suscrib|regal|don|envi|hizo\s+un|canje|followed|subscribed|resubscribed|gifted|donated|tipped|raided|hosted|redeemed)/i);
    if (plainUserMatch) {
      targetUser = `@${plainUserMatch[1]}`;
    }
  }

  // Detectar tipo de acción en el mensaje del bot
  let actionType = null;
  let amount = '';
  let count = null;
  let months = '';

  const amountMatch = cleanContent.match(/(?:us\$|usd\s*\$?|\$|€)\s*[\d]+(?:[.,][\d]+)?(?:\s*(?:usd|ars|mxn|clp|cop|eur))?|\b[\d]+(?:[.,][\d]+)?\s*(?:usd|dolares|dólares|pesos|euros|kicks?|bits?)\b/i);
  if (amountMatch) {
    amount = amountMatch[0].trim();
  }

  const monthsMatch = norm.match(/\b(\d+)\s*(?:mes(?:es)?|months?)\b/i);
  if (monthsMatch) {
    months = Number(monthsMatch[1]) === 1 ? '1 mes' : `${monthsMatch[1]} meses`;
  }

  const countMatch = norm.match(/\b(\d+)\s*(?:su[bs](?:cripcion(?:es)?|criptions?)?|subs?|regalos?|gifts?|espectadores|viewers|personas)\b/i);
  if (countMatch) {
    count = Number(countMatch[1]);
  }

  if (/(regal[oa]\w*\s+.*(?:su[bs]|suscri)|gifted\s+.*sub|su[bs]\w*\s+regalad|gift\s*sub)/i.test(norm)) {
    actionType = 'gifted_sub';
    if (!count) count = 1;
  } else if (/(donaci|don[oa]\b|donated|propina|\btip(?:ped)?\b|envi[oa]\s+.*kicks?|regal[oa]\s+.*kicks?|\bkicks\b|\bbits\b|superchat|aport[oa]\s+.*(?:\$|usd|pesos|kicks))/i.test(norm)) {
    actionType = 'donation';
  } else if (/(suscrib|suscripc|resub|subscrib|nuevo\s+sub|nueva\s+sub|\bsub\s+de\b|meses\s+suscrito)/i.test(norm)) {
    actionType = 'subscription';
  } else if (/(\braid\b|raide|\bhost\b|hoste|trajo\s+.*espectadores|llego\s+con\s+\d+\s+espectadores)/i.test(norm)) {
    actionType = 'raid';
  } else if (/(canje|recompensa|redeem)/i.test(norm)) {
    actionType = 'reward';
  } else if (/(gracias\s+por\s+seguir|por\s+seguirnos|empezo\s+a\s+seguir|sigui[oa]\s+el\s+canal|nuevo\s+seguidor|new\s+follow|thanks\s+for\s+follow|followed|\bfollow\b)/i.test(norm)) {
    actionType = 'follow';
  }

  if (!actionType) return null;
  if (!targetUser) {
    // Evitar disparar con timers genéricos de KickBot ("Síguenos en redes...") si no menciona ningún usuario
    return null;
  }

  return {
    actionType,
    targetUser,
    amount,
    count,
    months,
    rawContent: cleanContent
  };
}

function emitKickBotAlertAndTts({ actionType, targetUser, amount = '', count = null, months = '', detail = '', rawContent = '', sourceLabel = 'kickbot' }) {
  if (isDuplicateKickAlert(actionType, targetUser)) return;

  const meta = getKickAlertDisplayMeta(actionType);
  const style = (liveState.chatOverlay && liveState.chatOverlay.ttsStyle) || 'equipo';
  const rawTtsPhrase = buildKickAlertThankYouPhrase({
    actionType,
    targetUser,
    amount,
    count,
    months,
    detail,
    style
  });

  let displayDetail = detail;
  if (!displayDetail) {
    if (actionType === 'donation' && amount) {
      displayDetail = `donó ${amount} al stream`;
    } else if (actionType === 'gifted_sub' && count) {
      displayDetail = count > 1 ? `regaló ${count} suscripciones al canal` : 'regaló una suscripción al canal';
    } else if (actionType === 'subscription' && months) {
      displayDetail = `se suscribió (${months})`;
    } else if (actionType === 'raid' && count) {
      displayDetail = `hizo raid con ${count} espectadores`;
    } else {
      displayDetail = meta.defaultDetail;
    }
  }

  const normalizedUser = targetUser.startsWith('@') ? targetUser : `@${targetUser}`;

  console.log(`[KickBot Alert] ${meta.icon} ${meta.title} | ${normalizedUser} -> "${rawTtsPhrase}"`);

  // 1. Mostrar alerta visual en el HUD Superior (sin duplicar voz porque la lee chat-announcement)
  io.emit('hud-alert', {
    type: meta.hudType,
    user: normalizedUser,
    amount: amount || '',
    detail: displayDetail,
    speakOnHudAlert: false,
    source: sourceLabel
  });

  // 2. Mostrar tarjeta destacada inferior + reproducir timbre y agradecimiento por TTS
  const payload = {
    user: normalizedUser,
    text: rawContent || `${displayDetail}`,
    prefix: meta.badge,
    alertType: actionType,
    customIcon: meta.icon,
    customTitle: meta.title,
    isHighlighted: true,
    isBotAlert: true,
    rawTtsPhrase,
    tts: liveState.chatOverlay.ttsEnabled !== false,
    ttsStyle: style,
    ttsRate: liveState.chatOverlay.ttsRate || 0.93,
    ttsPitch: liveState.chatOverlay.ttsPitch || 0.82,
    ttsVoiceName: liveState.chatOverlay.ttsVoiceName || '',
    timestamp: Date.now(),
    platform: 'kick',
    source: 'kickbot'
  };

  liveState.chatOverlay.isVisible = true;
  liveState.chatOverlay.lastMessage = payload;
  io.emit('state-update', liveState);
  io.emit('chat-announcement', payload);

  kickChatState.recentAnnouncements.unshift(payload);
  if (kickChatState.recentAnnouncements.length > 20) {
    kickChatState.recentAnnouncements.pop();
  }
}

function handleKickChatEvent(eventName, rawEventData) {
  if (!eventName) return;
  const evLower = String(eventName).toLowerCase();
  const isChatEvent =
    evLower.includes('chatmessageevent') ||
    evLower.includes('chatmessagesentevent') ||
    evLower.includes('chatmessagehighlighted');
  const isRewardOrHighlightEvent =
    evLower.includes('rewardredeem') ||
    evLower.includes('rewardredemption') ||
    evLower.includes('kicksgifted') ||
    evLower.includes('highlighted');
  const isNativeSubEvent = evLower.includes('subscriptionevent') && !evLower.includes('gifted');
  const isNativeGiftedEvent = evLower.includes('giftedsubscription') || evLower.includes('luckyuserswhogotgifted');
  const isNativeHostEvent = evLower.includes('streamhostevent');

  if (!isChatEvent && !isRewardOrHighlightEvent && !isNativeSubEvent && !isNativeGiftedEvent && !isNativeHostEvent) return;

  let chatData = rawEventData;
  if (typeof chatData === 'string') {
    try { chatData = JSON.parse(chatData); } catch (e) {}
  }
  if (chatData && typeof chatData.data === 'string') {
    try { chatData = JSON.parse(chatData.data); } catch (e) {}
  } else if (chatData && chatData.data && typeof chatData.data === 'object' && !chatData.content && !chatData.message) {
    chatData = chatData.data;
  }
  if (!chatData || typeof chatData !== 'object') return;

  // Eventos nativos de suscripción / subs regaladas / raid de Kick
  if (isNativeSubEvent) {
    const subUser = chatData.username || chatData.user?.username || chatData.sender?.username;
    if (subUser) {
      const m = Number(chatData.months) || 0;
      emitKickBotAlertAndTts({
        actionType: 'subscription',
        targetUser: subUser,
        months: m > 1 ? `${m} meses` : (m === 1 ? '1 mes' : ''),
        rawContent: m > 1 ? `Se suscribió por ${m} meses al canal` : 'Se acaba de suscribir al canal',
        sourceLabel: 'kick-native'
      });
    }
    return;
  }

  if (isNativeGiftedEvent) {
    const gifter = chatData.gifter_username || chatData.gifter?.username || chatData.username || chatData.sender?.username;
    const qty = Array.isArray(chatData.gifted_usernames) ? chatData.gifted_usernames.length : (Number(chatData.gifted_total || chatData.count) || 1);
    if (gifter) {
      emitKickBotAlertAndTts({
        actionType: 'gifted_sub',
        targetUser: gifter,
        count: qty,
        rawContent: qty > 1 ? `Regaló ${qty} suscripciones al canal` : 'Regaló una suscripción al canal',
        sourceLabel: 'kick-native'
      });
    }
    return;
  }

  if (isNativeHostEvent) {
    const hostUser = chatData.host_username || chatData.username || chatData.sender?.username;
    const viewers = Number(chatData.number_viewers || chatData.viewers) || null;
    if (hostUser) {
      emitKickBotAlertAndTts({
        actionType: 'raid',
        targetUser: hostUser,
        count: viewers,
        rawContent: viewers ? `Hizo host con ${viewers} espectadores` : 'Hizo host al canal',
        sourceLabel: 'kick-native'
      });
    }
    return;
  }

  const messageId =
    chatData.id ||
    chatData.message_id ||
    `${chatData.sender?.id || chatData.user_id || 'anon'}_${(chatData.content || chatData.message || chatData.user_input || '').slice(0, 32)}_${Math.floor(Date.now() / 3000)}`;
  if (messageId && seenKickMsgIds.has(messageId)) return;
  if (messageId) {
    seenKickMsgIds.add(messageId);
    if (seenKickMsgIds.size > 300) {
      const first = seenKickMsgIds.values().next().value;
      seenKickMsgIds.delete(first);
    }
  }

  const rawContent = String(
    chatData.content ||
    chatData.message ||
    chatData.user_input ||
    chatData.text ||
    ''
  ).trim();
  const sender =
    chatData.sender?.username ||
    chatData.sender?.slug ||
    chatData.username ||
    chatData.user?.username ||
    'Espectador Kick';

  if (rawContent) {
    console.log(`[Kick Chat] @${sender}: ${rawContent}`);
  }

  // 0. Detectar alertas de KickBot (Follows, Donaciones, Subs, Subs Regaladas, Raids, Recompensas)
  const kickBotAlert = parseKickBotAlertMessage(sender, rawContent);
  if (kickBotAlert) {
    emitKickBotAlertAndTts({
      actionType: kickBotAlert.actionType,
      targetUser: kickBotAlert.targetUser,
      amount: kickBotAlert.amount,
      count: kickBotAlert.count,
      months: kickBotAlert.months,
      rawContent: kickBotAlert.rawContent,
      sourceLabel: 'kickbot'
    });
    return;
  }

  // 1. Verificar comando configurado dinámicamente (por defecto !anuncio)
  const configuredPrefix = (liveState.chatOverlay && liveState.chatOverlay.commandPrefix)
    ? liveState.chatOverlay.commandPrefix.trim()
    : '!anuncio';
  const prefixRegex = new RegExp(`^${escapeRegexChars(configuredPrefix)}(?:\\s+([\\s\\S]+))?$`, 'i');
  const prefixMatch = rawContent.match(prefixRegex);

  // 2. Verificar si es un Mensaje Destacado / Recompensa de Puntos / Kicks
  const msgTypeLower = String(chatData.type || '').toLowerCase();
  const meta = (chatData.metadata && typeof chatData.metadata === 'object') ? chatData.metadata : {};
  const metaTypeLower = String(meta.message_type || meta.type || '').toLowerCase();
  const rewardObj = meta.reward || chatData.reward || null;
  const rewardTitle = (rewardObj && (rewardObj.title || rewardObj.name))
    ? String(rewardObj.title || rewardObj.name).trim()
    : (chatData.reward_title ? String(chatData.reward_title).trim() : '');

  const isHighlightedMessage = Boolean(
    isRewardOrHighlightEvent ||
    meta.is_highlighted === true ||
    meta.highlighted === true ||
    chatData.is_highlighted === true ||
    chatData.highlighted === true ||
    Boolean(rewardObj) ||
    Boolean(meta.kicks || meta.gift || chatData.gift) ||
    msgTypeLower.includes('highlight') ||
    msgTypeLower.includes('reward') ||
    msgTypeLower.includes('celebration') ||
    msgTypeLower.includes('kicks') ||
    metaTypeLower.includes('highlight') ||
    metaTypeLower.includes('reward') ||
    metaTypeLower.includes('kicks')
  );

  let announcementText = '';
  let badgePrefix = configuredPrefix;

  if (prefixMatch) {
    announcementText = cleanKickEmotesForDisplay(prefixMatch[1] || '');
    badgePrefix = configuredPrefix;
  } else if (isHighlightedMessage) {
    announcementText = cleanKickEmotesForDisplay(rawContent);
    if (!announcementText && rewardTitle) {
      announcementText = `Canjeó la recompensa ${rewardTitle}`;
    }
    badgePrefix = rewardTitle ? rewardTitle.toUpperCase().slice(0, 22) : 'DESTACADO';
  }

  if (!announcementText) return;

  console.log(
    `[Kick Chat] 📢 ${isHighlightedMessage && !prefixMatch ? 'MENSAJE DESTACADO' : `COMANDO ${configuredPrefix}`} de @${sender}: "${announcementText}"`
  );

  const payload = {
    user: `@${sender}`,
    text: announcementText,
    prefix: badgePrefix,
    isHighlighted: isHighlightedMessage,
    tts: liveState.chatOverlay.ttsEnabled !== false,
    ttsStyle: liveState.chatOverlay.ttsStyle || 'equipo',
    ttsRate: liveState.chatOverlay.ttsRate || 0.93,
    ttsPitch: liveState.chatOverlay.ttsPitch || 0.82,
    ttsVoiceName: liveState.chatOverlay.ttsVoiceName || '',
    timestamp: Date.now(),
    platform: 'kick',
    source: 'kick'
  };

  liveState.chatOverlay.isVisible = true;
  liveState.chatOverlay.lastMessage = payload;
  io.emit('state-update', liveState);
  io.emit('chat-announcement', payload);

  kickChatState.recentAnnouncements.unshift(payload);
  if (kickChatState.recentAnnouncements.length > 20) {
    kickChatState.recentAnnouncements.pop();
  }
}

function scheduleKickReconnect(delayMs = 4000) {
  if (kickReconnectTimer) {
    clearTimeout(kickReconnectTimer);
    kickReconnectTimer = null;
  }
  kickReconnectTimer = setTimeout(() => {
    kickReconnectTimer = null;
    initKickChatListener();
  }, delayMs);
}

function cleanupKickSocket() {
  if (kickRefreshTimer) {
    clearTimeout(kickRefreshTimer);
    kickRefreshTimer = null;
  }
  if (kickWsInstance) {
    try {
      kickWsInstance.removeAllListeners();
      kickWsInstance.close();
    } catch (e) {}
    kickWsInstance = null;
  }
}

function connectKickViaPusher(WebSocket, appKey = '34bf7a0ff419a2a775b9', cluster = 'us2') {
  cleanupKickSocket();
  const wsUrl = `wss://ws-${cluster}.pusher.com/app/${appKey}?protocol=7&client=js&version=8.4.0&flash=false`;
  console.log(`[Kick Chat] Conectando WebSocket Pusher (respaldo) a ${wsUrl}...`);
  const ws = new WebSocket(wsUrl);
  kickWsInstance = ws;

  ws.on('open', () => {
    console.log('[Kick Chat] Socket Pusher abierto, esperando establecimiento...');
  });

  ws.on('message', (raw) => {
    try {
      const rawStr = raw ? raw.toString() : '';
      if (!rawStr) return;
      const msg = JSON.parse(rawStr);

      if (msg.event === 'pusher:connection_established') {
        console.log(`[Kick Chat] Handshake Pusher OK. Suscribiéndose a chatrooms.${KICK_CHATROOM_ID}.v2...`);
        ws.send(JSON.stringify({
          event: 'pusher:subscribe',
          data: { auth: '', channel: `chatrooms.${KICK_CHATROOM_ID}.v2` }
        }));
        ws.send(JSON.stringify({
          event: 'pusher:subscribe',
          data: { auth: '', channel: `channel.${KICK_CHANNEL_ID}` }
        }));
        return;
      }

      if (msg.event === 'pusher_internal:subscription_succeeded') {
        if (!kickChatState.connected) {
          kickChatState.connected = true;
          kickChatState.provider = 'pusher';
          console.log(`[Kick Chat] ✅ CONECTADO (Pusher) AL CHAT DE KICK (@${KICK_CHANNEL_SLUG})`);
          io.emit('kick-chat-status', kickChatState);
        }
        return;
      }

      if (msg.event === 'pusher:ping') {
        kickChatState.lastPing = Date.now();
        ws.send(JSON.stringify({ event: 'pusher:pong', data: {} }));
        return;
      }

      if (msg.event && !String(msg.event).startsWith('pusher')) {
        handleKickChatEvent(msg.event, msg.data);
      }
    } catch (err) {
      console.warn('[Kick Chat] Error al procesar mensaje Pusher:', err.message);
    }
  });

  ws.on('error', (err) => {
    console.warn('[Kick Chat] Error en WebSocket Pusher:', err.message || err);
  });

  ws.on('close', () => {
    kickChatState.connected = false;
    kickChatState.provider = null;
    io.emit('kick-chat-status', kickChatState);
    console.warn('[Kick Chat] Conexión Pusher cerrada. Reconectando en 4s...');
    scheduleKickReconnect(4000);
  });
}

function connectKickViaCentrifugo(WebSocket, wsUrl, token) {
  cleanupKickSocket();
  console.log(`[Kick Chat] Conectando WebSocket Centrifugo a ${wsUrl}...`);
  const ws = new WebSocket(wsUrl, {
    headers: {
      Origin: 'https://kick.com',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'
    }
  });
  kickWsInstance = ws;

  ws.on('open', () => {
    console.log('[Kick Chat] Socket Centrifugo abierto, autenticando...');
    ws.send(JSON.stringify({
      connect: { token, name: 'js' },
      id: 1
    }));
  });

  ws.on('message', (raw) => {
    try {
      const rawStr = raw ? raw.toString() : '';
      if (!rawStr) return;

      // Centrifugo puede agrupar múltiples frames JSON separados por salto de línea
      const lines = rawStr.split('\n').map(l => l.trim()).filter(Boolean);
      for (const line of lines) {
        let msg;
        try {
          msg = JSON.parse(line);
        } catch (e) {
          continue;
        }

        // Heartbeat ping de Centrifugo (objeto vacío {})
        if (msg && typeof msg === 'object' && Object.keys(msg).length === 0) {
          kickChatState.lastPing = Date.now();
          try { ws.send('{}'); } catch (e) {}
          continue;
        }

        // Respuesta al handshake connect
        if (msg.id === 1 && msg.connect) {
          console.log(`[Kick Chat] Handshake Centrifugo OK. Suscribiéndose a chatrooms.${KICK_CHATROOM_ID}.v2...`);
          ws.send(JSON.stringify({
            subscribe: { channel: `chatrooms.${KICK_CHATROOM_ID}.v2` },
            id: 2
          }));
          ws.send(JSON.stringify({
            subscribe: { channel: `channel_${KICK_CHANNEL_ID}` },
            id: 3
          }));

          // Renovar conexión limpiamente antes de que expire el token JWT
          const ttlSec = Number(msg.connect.ttl) || 2400;
          const refreshMs = Math.max(60000, (ttlSec - 120) * 1000);
          if (kickRefreshTimer) clearTimeout(kickRefreshTimer);
          kickRefreshTimer = setTimeout(() => {
            console.log('[Kick Chat] Renovando token Centrifugo de Kick...');
            initKickChatListener();
          }, refreshMs);
          continue;
        }

        // Suscripción confirmada
        if (msg.id === 2 && msg.subscribe) {
          kickChatState.connected = true;
          kickChatState.provider = 'centrifugo';
          console.log(`[Kick Chat] ✅ CONECTADO (Centrifugo) AL CHAT DE KICK (@${KICK_CHANNEL_SLUG})`);
          io.emit('kick-chat-status', kickChatState);
          continue;
        }

        // Publicación en tiempo real (mensajes de chat, destacados y recompensas)
        if (msg.push && msg.push.pub && msg.push.pub.data) {
          const pubData = msg.push.pub.data;
          if (pubData.event) {
            handleKickChatEvent(pubData.event, pubData.data);
          } else if (pubData.content || pubData.message) {
            handleKickChatEvent('App\\Events\\ChatMessageEvent', pubData);
          }
        }
      }
    } catch (err) {
      console.warn('[Kick Chat] Error al procesar mensaje Centrifugo:', err.message);
    }
  });

  ws.on('error', (err) => {
    console.warn('[Kick Chat] Error en WebSocket Centrifugo:', err.message || err);
  });

  ws.on('close', () => {
    kickChatState.connected = false;
    kickChatState.provider = null;
    io.emit('kick-chat-status', kickChatState);
    console.warn('[Kick Chat] Conexión Centrifugo cerrada. Reconectando en 4s...');
    scheduleKickReconnect(4000);
  });
}

async function initKickChatListener() {
  const WebSocket = require('ws');
  console.log(`[Kick Chat] Iniciando conexión en vivo para canal "${KICK_CHANNEL_SLUG}"...`);

  try {
    const clientId = crypto.randomUUID();
    let centrifugoUrl = null;
    let pusherAppKey = '34bf7a0ff419a2a775b9';
    let pusherCluster = 'us2';

    // 1. Negociar proveedor realtime activo (Centrifugo prioritario, Pusher respaldo)
    try {
      const connRes = await fetch(`https://web.kick.com/api/v1/realtime/channels/${KICK_CHANNEL_ID}/chat/connection`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'
        },
        body: JSON.stringify({
          client: { id: clientId, type: 'web' },
          capabilities: {
            accepted_providers: [
              { provider: 'centrifugo' },
              { provider: 'pusher' }
            ]
          }
        })
      });
      if (connRes.ok) {
        const connData = await connRes.json();
        const connections = connData?.data?.connections || [];
        const centConn = connections.find(c => c.provider === 'centrifugo');
        const pushConn = connections.find(c => c.provider === 'pusher');
        if (centConn?.credentials?.url) {
          centrifugoUrl = centConn.credentials.url;
        }
        if (pushConn?.credentials?.app_key) {
          pusherAppKey = pushConn.credentials.app_key;
          pusherCluster = pushConn.credentials.cluster || 'us2';
        }
      }
    } catch (e) {
      console.warn('[Kick Chat] Advertencia negociando config dinámica:', e.message);
    }

    // 2. Si Kick devolvió Centrifugo, solicitar token JWT y conectar por Centrifugo
    if (centrifugoUrl) {
      try {
        const authRes = await fetch('https://web.kick.com/api/v1/realtime/auth/connection', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'
          },
          body: JSON.stringify({ client_id: clientId })
        });
        if (authRes.ok) {
          const authData = await authRes.json();
          const token = authData?.data?.token;
          if (token) {
            connectKickViaCentrifugo(WebSocket, centrifugoUrl, token);
            return;
          }
        }
      } catch (e) {
        console.warn('[Kick Chat] No se pudo obtener token Centrifugo, usando respaldo Pusher:', e.message);
      }
    }

    // 3. Respaldo automático vía Pusher
    connectKickViaPusher(WebSocket, pusherAppKey, pusherCluster);
  } catch (err) {
    kickChatState.connected = false;
    kickChatState.provider = null;
    io.emit('kick-chat-status', kickChatState);
    console.warn('[Kick Chat] Falló inicialización:', err.message, 'Reintentando en 6s...');
    scheduleKickReconnect(6000);
  }
}

// ============================================================
// INTEGRACIÓN YOUTUBE LIVE CHAT EN VIVO (YouTube InnerTube Polling)
// Detecta comando configurado (ej. !anuncio) Y Super Chats / Membresías
// URL por defecto: https://studio.youtube.com/live_chat?is_popout=1&v=V1DwAjQteUM
// ============================================================
const DEFAULT_YOUTUBE_LIVE_URL = 'https://studio.youtube.com/live_chat?is_popout=1&v=V1DwAjQteUM';
const DEFAULT_YOUTUBE_VIDEO_ID = 'V1DwAjQteUM';

let youtubeChatState = {
  connected: false,
  videoId: DEFAULT_YOUTUBE_VIDEO_ID,
  url: DEFAULT_YOUTUBE_LIVE_URL,
  statusMessage: 'Iniciando conexión con YouTube Live...',
  lastPoll: null,
  recentAnnouncements: []
};

const seenYoutubeMsgIds = new Set();
let youtubePollTimer = null;
let youtubeChatSessionId = 0;

function extractYouTubeLiveVideoId(rawInput) {
  const str = String(rawInput || '').trim();
  if (!str) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(str)) return str;

  try {
    const parsed = new URL(str.startsWith('http') ? str : `https://${str}`);
    const vParam = parsed.searchParams.get('v');
    if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) return vParam;

    const host = parsed.hostname.toLowerCase();
    if (host === 'youtu.be') {
      const seg = parsed.pathname.split('/').filter(Boolean)[0];
      if (seg && /^[a-zA-Z0-9_-]{11}$/.test(seg)) return seg;
    }

    const pathMatch = parsed.pathname.match(/\/(?:live|embed|shorts|v)\/([a-zA-Z0-9_-]{11})/);
    if (pathMatch) return pathMatch[1];
  } catch (e) {
    // Fallback regex
  }

  const fallbackMatch = str.match(/(?:[?&]v=|\/live\/|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return fallbackMatch ? fallbackMatch[1] : null;
}

app.get('/api/youtube/chat/status', (req, res) => {
  res.json(youtubeChatState);
});

function extractYouTubeRunsText(runs) {
  if (!Array.isArray(runs)) return '';
  return runs
    .map((part) => {
      if (!part || typeof part !== 'object') return '';
      if (typeof part.text === 'string') return part.text;
      if (part.emoji && part.emoji.isCustomEmoji !== true) {
        if (typeof part.emoji.emojiId === 'string' && !part.emoji.emojiId.startsWith('UC')) {
          return part.emoji.emojiId;
        }
      }
      return '';
    })
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractYouTubeContinuation(obj) {
  if (!obj || typeof obj !== 'object') return null;

  const checkArr = (arr) => {
    if (!Array.isArray(arr)) return null;
    for (const c of arr) {
      const data = c && (c.invalidationContinuationData || c.timedContinuationData || c.reloadContinuationData);
      if (data && typeof data.continuation === 'string' && data.continuation.length > 10) {
        return {
          continuation: data.continuation,
          timeoutMs: Number(data.timeoutMs) || 3000
        };
      }
    }
    return null;
  };

  // Rutas directas comunes
  const direct =
    checkArr(obj?.continuationContents?.liveChatContinuation?.continuations) ||
    checkArr(obj?.contents?.liveChatRenderer?.continuations) ||
    checkArr(obj?.contents?.twoColumnWatchNextResults?.conversationBar?.liveChatRenderer?.continuations);
  if (direct) return direct;

  // Búsqueda BFS segura por si YouTube cambia anidamiento
  const queue = [obj];
  const visited = new Set();
  let steps = 0;
  while (queue.length > 0 && steps < 4000) {
    steps++;
    const cur = queue.shift();
    if (!cur || typeof cur !== 'object' || visited.has(cur)) continue;
    visited.add(cur);

    if (cur.liveChatRenderer && Array.isArray(cur.liveChatRenderer.continuations)) {
      const found = checkArr(cur.liveChatRenderer.continuations);
      if (found) return found;
    }
    if (cur.liveChatContinuation && Array.isArray(cur.liveChatContinuation.continuations)) {
      const found = checkArr(cur.liveChatContinuation.continuations);
      if (found) return found;
    }

    const values = Array.isArray(cur) ? cur : Object.values(cur);
    for (const val of values) {
      if (val && typeof val === 'object') queue.push(val);
    }
  }
  return null;
}

function extractYtInitialDataFromHtml(html) {
  const markers = [
    'window["ytInitialData"] = ',
    'var ytInitialData = ',
    'ytInitialData = '
  ];
  for (const marker of markers) {
    const idx = html.indexOf(marker);
    if (idx === -1) continue;
    const start = html.indexOf('{', idx + marker.length);
    if (start === -1) continue;

    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = start; i < html.length; i++) {
      const ch = html[i];
      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (ch === '\\') {
          escaped = true;
        } else if (ch === '"') {
          inString = false;
        }
      } else {
        if (ch === '"') {
          inString = true;
        } else if (ch === '{') {
          depth++;
        } else if (ch === '}') {
          depth--;
          if (depth === 0) {
            const jsonStr = html.slice(start, i + 1);
            try {
              return JSON.parse(jsonStr);
            } catch (e) {
              break;
            }
          }
        }
      }
    }
  }
  return null;
}

async function bootstrapYouTubeLiveChat(videoId) {
  const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8',
    'Cookie': 'CONSENT=YES+cb.20210328-17-p0.en+FX+667'
  };

  const urlsToTry = [
    `https://www.youtube.com/live_chat?is_popout=1&v=${encodeURIComponent(videoId)}`,
    `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`
  ];

  let lastError = 'No se encontró un chat en vivo activo para este video';

  for (const targetUrl of urlsToTry) {
    try {
      const res = await fetch(targetUrl, { headers });
      if (!res.ok) {
        lastError = `HTTP ${res.status} al consultar YouTube`;
        continue;
      }
      const html = await res.text();
      const apiKeyMatch = html.match(/"INNERTUBE_API_KEY"\s*:\s*"([^"]+)"/);
      const clientVersionMatch = html.match(/"INNERTUBE_CLIENT_VERSION"\s*:\s*"([^"]+)"/);
      const apiKey = apiKeyMatch ? apiKeyMatch[1] : null;
      const clientVersion = clientVersionMatch ? clientVersionMatch[1] : '2.20250101.00.00';

      let continuationInfo = null;
      const initialData = extractYtInitialDataFromHtml(html);
      if (initialData) {
        continuationInfo = extractYouTubeContinuation(initialData);
      }

      // Respaldo regex directo si ytInitialData cambió de formato
      if (!continuationInfo) {
        const contMatch = html.match(/"(?:invalidationContinuationData|timedContinuationData)"\s*:\s*\{[^{}]*"continuation"\s*:\s*"([^"]{15,})"/);
        if (contMatch) {
          continuationInfo = { continuation: contMatch[1], timeoutMs: 3000 };
        }
      }

      if (apiKey && continuationInfo && continuationInfo.continuation) {
        return {
          apiKey,
          clientVersion,
          continuation: continuationInfo.continuation,
          timeoutMs: continuationInfo.timeoutMs || 3000
        };
      }
    } catch (err) {
      lastError = err.message || 'Error de red con YouTube';
    }
  }

  throw new Error(lastError);
}

function handleYouTubeChatAction(action, isInitialBatch = false) {
  const item = action?.addChatItemAction?.item;
  if (!item || typeof item !== 'object') return;

  const textRenderer = item.liveChatTextMessageRenderer;
  const paidRenderer = item.liveChatPaidMessageRenderer;
  const stickerRenderer = item.liveChatPaidStickerRenderer;
  const memberRenderer = item.liveChatMembershipItemRenderer;

  const renderer = textRenderer || paidRenderer || stickerRenderer || memberRenderer;
  if (!renderer) return;

  const messageId = renderer.id || null;
  if (messageId && seenYoutubeMsgIds.has(messageId)) return;
  if (messageId) {
    seenYoutubeMsgIds.add(messageId);
    if (seenYoutubeMsgIds.size > 400) {
      const first = seenYoutubeMsgIds.values().next().value;
      seenYoutubeMsgIds.delete(first);
    }
  }

  // En el primer lote histórico al conectarse, solo indexamos los IDs para no repetir mensajes viejos
  if (isInitialBatch) return;

  const rawAuthor = String(renderer.authorName?.simpleText || 'Espectador YouTube').trim();
  const normalizedUser = rawAuthor.startsWith('@') ? rawAuthor : `@${rawAuthor}`;

  // 1. Mensajes de texto normales en el chat de YouTube -> detectar !anuncio (prefijo configurado)
  if (textRenderer) {
    const rawContent = extractYouTubeRunsText(textRenderer.message?.runs);
    if (!rawContent) return;

    console.log(`[YouTube Chat] ${normalizedUser}: ${rawContent}`);

    const configuredPrefix = (liveState.chatOverlay && liveState.chatOverlay.commandPrefix)
      ? liveState.chatOverlay.commandPrefix.trim()
      : '!anuncio';
    const prefixRegex = new RegExp(`^${escapeRegexChars(configuredPrefix)}(?:\\s+([\\s\\S]+))?$`, 'i');
    const prefixMatch = rawContent.match(prefixRegex);
    if (!prefixMatch) return;

    const announcementText = String(prefixMatch[1] || '').trim();
    if (!announcementText) return;

    console.log(`[YouTube Chat] 📢 COMANDO ${configuredPrefix} de ${normalizedUser}: "${announcementText}"`);

    const payload = {
      user: normalizedUser,
      text: announcementText,
      prefix: configuredPrefix,
      isHighlighted: false,
      tts: liveState.chatOverlay.ttsEnabled !== false,
      ttsStyle: liveState.chatOverlay.ttsStyle || 'equipo',
      ttsRate: liveState.chatOverlay.ttsRate || 0.93,
      ttsPitch: liveState.chatOverlay.ttsPitch || 0.82,
      ttsVoiceName: liveState.chatOverlay.ttsVoiceName || '',
      timestamp: Date.now(),
      platform: 'youtube',
      source: 'youtube'
    };

    liveState.chatOverlay.isVisible = true;
    liveState.chatOverlay.lastMessage = payload;
    io.emit('state-update', liveState);
    io.emit('chat-announcement', payload);

    youtubeChatState.recentAnnouncements.unshift(payload);
    if (youtubeChatState.recentAnnouncements.length > 20) {
      youtubeChatState.recentAnnouncements.pop();
    }
    return;
  }

  // 2. Super Chat / Super Sticker / Membresía en YouTube -> Mensaje Destacado con logo de YouTube
  if (paidRenderer || stickerRenderer || memberRenderer) {
    const amount = String(
      paidRenderer?.purchaseAmountText?.simpleText ||
      stickerRenderer?.purchaseAmountText?.simpleText ||
      ''
    ).trim();

    let displayText = '';
    let badgePrefix = 'DESTACADO';
    let customTitle = 'MENSAJE DESTACADO';

    if (paidRenderer) {
      displayText = extractYouTubeRunsText(paidRenderer.message?.runs) || (amount ? `Envió un Super Chat de ${amount}` : 'Envió un Super Chat');
      badgePrefix = amount ? `SUPER CHAT ${amount}`.slice(0, 22) : 'SUPER CHAT';
      customTitle = 'SUPER CHAT';
    } else if (stickerRenderer) {
      displayText = amount ? `Envió un Super Sticker de ${amount}` : 'Envió un Super Sticker';
      badgePrefix = amount ? `STICKER ${amount}`.slice(0, 22) : 'SUPER STICKER';
      customTitle = 'SUPER STICKER';
    } else if (memberRenderer) {
      displayText =
        extractYouTubeRunsText(memberRenderer.message?.runs) ||
        extractYouTubeRunsText(memberRenderer.headerSubtext?.runs) ||
        'Se unió como miembro del canal';
      badgePrefix = 'MIEMBRO';
      customTitle = 'NUEVO MIEMBRO';
    }

    console.log(`[YouTube Chat] ⭐ ${customTitle} de ${normalizedUser}: "${displayText}"`);

    const payload = {
      user: normalizedUser,
      text: displayText,
      prefix: badgePrefix,
      customIcon: '⭐',
      customTitle,
      isHighlighted: true,
      tts: liveState.chatOverlay.ttsEnabled !== false,
      ttsStyle: liveState.chatOverlay.ttsStyle || 'equipo',
      ttsRate: liveState.chatOverlay.ttsRate || 0.93,
      ttsPitch: liveState.chatOverlay.ttsPitch || 0.82,
      ttsVoiceName: liveState.chatOverlay.ttsVoiceName || '',
      timestamp: Date.now(),
      platform: 'youtube',
      source: 'youtube'
    };

    liveState.chatOverlay.isVisible = true;
    liveState.chatOverlay.lastMessage = payload;
    io.emit('state-update', liveState);
    io.emit('chat-announcement', payload);

    youtubeChatState.recentAnnouncements.unshift(payload);
    if (youtubeChatState.recentAnnouncements.length > 20) {
      youtubeChatState.recentAnnouncements.pop();
    }
  }
}

function stopYouTubeChatListener() {
  youtubeChatSessionId++;
  if (youtubePollTimer) {
    clearTimeout(youtubePollTimer);
    youtubePollTimer = null;
  }
}

function scheduleYouTubeReconnect(sessionId, delayMs = 12000) {
  if (sessionId !== youtubeChatSessionId) return;
  if (youtubePollTimer) {
    clearTimeout(youtubePollTimer);
    youtubePollTimer = null;
  }
  youtubePollTimer = setTimeout(() => {
    youtubePollTimer = null;
    if (sessionId === youtubeChatSessionId) {
      initYouTubeChatListener(sessionId);
    }
  }, delayMs);
}

async function pollYouTubeLiveChat(sessionId, ctx, isInitialBatch = false) {
  if (sessionId !== youtubeChatSessionId) return;

  try {
    const res = await fetch(`https://www.youtube.com/youtubei/v1/live_chat/get_live_chat?key=${encodeURIComponent(ctx.apiKey)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Origin': 'https://www.youtube.com',
        'Referer': `https://www.youtube.com/live_chat?is_popout=1&v=${encodeURIComponent(ctx.videoId)}`
      },
      body: JSON.stringify({
        context: {
          client: {
            clientName: 'WEB',
            clientVersion: ctx.clientVersion || '2.20250101.00.00',
            hl: 'es',
            gl: 'AR'
          }
        },
        continuation: ctx.continuation
      })
    });

    if (sessionId !== youtubeChatSessionId) return;

    if (!res.ok) {
      throw new Error(`HTTP ${res.status} en get_live_chat`);
    }

    const data = await res.json();
    if (sessionId !== youtubeChatSessionId) return;

    const liveChatCont = data?.continuationContents?.liveChatContinuation;
    if (!liveChatCont) {
      youtubeChatState.connected = false;
      youtubeChatState.statusMessage = 'Stream offline o chat finalizado. Reintentando...';
      io.emit('youtube-chat-status', youtubeChatState);
      scheduleYouTubeReconnect(sessionId, 15000);
      return;
    }

    if (!youtubeChatState.connected) {
      youtubeChatState.connected = true;
      youtubeChatState.statusMessage = `Conectado en vivo (ID: ${ctx.videoId})`;
      console.log(`[YouTube Chat] ✅ CONECTADO AL CHAT EN VIVO DE YOUTUBE (v=${ctx.videoId})`);
      io.emit('youtube-chat-status', youtubeChatState);
    }
    youtubeChatState.lastPoll = Date.now();

    const actions = Array.isArray(liveChatCont.actions) ? liveChatCont.actions : [];
    for (const action of actions) {
      handleYouTubeChatAction(action, isInitialBatch);
    }

    const nextCont = extractYouTubeContinuation(data);
    if (!nextCont || !nextCont.continuation) {
      youtubeChatState.connected = false;
      youtubeChatState.statusMessage = 'Sin token de continuación. Reconectando...';
      io.emit('youtube-chat-status', youtubeChatState);
      scheduleYouTubeReconnect(sessionId, 12000);
      return;
    }

    ctx.continuation = nextCont.continuation;
    const waitMs = Math.max(2000, Math.min(6000, Number(nextCont.timeoutMs) || 3000));
    youtubePollTimer = setTimeout(() => {
      youtubePollTimer = null;
      pollYouTubeLiveChat(sessionId, ctx, false);
    }, waitMs);
  } catch (err) {
    if (sessionId !== youtubeChatSessionId) return;
    youtubeChatState.connected = false;
    youtubeChatState.statusMessage = `Reconectando YouTube Chat... (${err.message || 'error'})`;
    io.emit('youtube-chat-status', youtubeChatState);
    console.warn('[YouTube Chat] Error en polling:', err.message, 'Reintentando en 10s...');
    scheduleYouTubeReconnect(sessionId, 10000);
  }
}

async function initYouTubeChatListener(expectedSessionId = null) {
  const sessionId = expectedSessionId !== null ? expectedSessionId : youtubeChatSessionId;
  if (sessionId !== youtubeChatSessionId) return;

  const configuredUrl = (liveState.chatOverlay && liveState.chatOverlay.youtubeUrl) || DEFAULT_YOUTUBE_LIVE_URL;
  const configuredVideoId =
    extractYouTubeLiveVideoId(configuredUrl) ||
    (liveState.chatOverlay && liveState.chatOverlay.youtubeVideoId) ||
    DEFAULT_YOUTUBE_VIDEO_ID;

  youtubeChatState.videoId = configuredVideoId;
  youtubeChatState.url = configuredUrl;

  if (!configuredVideoId) {
    youtubeChatState.connected = false;
    youtubeChatState.statusMessage = 'Sin link de YouTube Live configurado';
    io.emit('youtube-chat-status', youtubeChatState);
    return;
  }

  try {
    console.log(`[YouTube Chat] Iniciando conexión en vivo para video "${configuredVideoId}"...`);
    youtubeChatState.statusMessage = `Conectando con YouTube Live (${configuredVideoId})...`;
    io.emit('youtube-chat-status', youtubeChatState);

    const boot = await bootstrapYouTubeLiveChat(configuredVideoId);
    if (sessionId !== youtubeChatSessionId) return;

    youtubeChatState.connected = true;
    youtubeChatState.statusMessage = `Conectado en vivo (ID: ${configuredVideoId})`;
    youtubeChatState.lastPoll = Date.now();
    console.log(`[YouTube Chat] ✅ SESIÓN INICIADA PARA YOUTUBE LIVE (v=${configuredVideoId})`);
    io.emit('youtube-chat-status', youtubeChatState);

    pollYouTubeLiveChat(sessionId, {
      videoId: configuredVideoId,
      apiKey: boot.apiKey,
      clientVersion: boot.clientVersion,
      continuation: boot.continuation
    }, true);
  } catch (err) {
    if (sessionId !== youtubeChatSessionId) return;
    youtubeChatState.connected = false;
    youtubeChatState.statusMessage = `Esperando directo activo en YouTube (${configuredVideoId})...`;
    io.emit('youtube-chat-status', youtubeChatState);
    console.warn(`[YouTube Chat] No disponible aún (${err.message}). Reintentando en 15s...`);
    scheduleYouTubeReconnect(sessionId, 15000);
  }
}

function restartYouTubeChatListener(videoId, url) {
  stopYouTubeChatListener();
  seenYoutubeMsgIds.clear();
  youtubeChatState.connected = false;
  youtubeChatState.videoId = videoId;
  youtubeChatState.url = url;
  youtubeChatState.statusMessage = `Conectando con YouTube Live (${videoId})...`;
  io.emit('youtube-chat-status', youtubeChatState);
  initYouTubeChatListener(youtubeChatSessionId);
}

server.listen(PORT, () => {
  console.log(`===============================================`);
  console.log(`🚀 Stream Overlay App corriendo en puerto ${PORT}`);
  console.log(`🎮 Panel de Host:      http://localhost:${PORT}/`);
  console.log(`🎥 Fuente OBS Overlay: http://localhost:${PORT}/overlay`);
  console.log(`📹 Fuente OBS Multicam: http://localhost:${PORT}/multicam`);
  console.log(`👥 Sala de Invitados:  http://localhost:${PORT}/guest`);
  console.log(`🚨 Botón Móvil Trivia: http://localhost:${PORT}/buzzer`);
  console.log(`💾 Persistencia:       ACTIVA`);
  console.log(`🟢 Kick Chat Bot:      @${KICK_CHANNEL_SLUG} (Canal ${KICK_CHANNEL_ID})`);
  console.log(`🔴 YouTube Chat Bot:   v=${liveState.chatOverlay.youtubeVideoId || DEFAULT_YOUTUBE_VIDEO_ID}`);
  console.log(`===============================================`);

  // Iniciar conexión automática con el chat en vivo de Kick y YouTube
  setTimeout(initKickChatListener, 1500);
  setTimeout(() => initYouTubeChatListener(youtubeChatSessionId), 2000);
});