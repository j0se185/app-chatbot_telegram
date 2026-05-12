// src/app/server.js
require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const path = require('path');

const cfg = require('../config');

const http = require('http'); 
const { Server } = require('socket.io');
const logger = require('../shared/logger');

// Routers
const baseRouter    = require('./routes/index');     // /api (solo /ping)
const kpisRouter    = require('./routes/kpis');      // /api/kpis/*
const reportesRouter = require('./routes/reportes');  

const errorHandler = require('./middlewares/error.middleware');

const app = express();

const { swaggerUi, swaggerSpec } = require('./swagger');

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*" }
});

// Esto permite que el dashboard use los sockets
global.io = io; 

/*io.on('connection', (socket) => {
  console.log('📊 Dashboard conectado vía Socket.io');
});*/

// ---------- Middlewares base ----------
app.use(express.json({ limit: '1mb' }));
app.use(cors());

// Relajar headers para evitar bloqueos en LAN
const helmetOpts = {
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  xContentTypeOptions: false,
};
app.use(helmet(helmetOpts));

app.use(compression());
if (process.env.LOG_HTTP === 'true') {
  app.use(morgan('dev'));
}

// --- RUTA INTERNA PARA RECIBIR DATOS DEL BOT (Backend) ---
app.post('/api/internal/nueva-cita', (req, res) => {
  const cita = req.body;
  if (global.io) {
    // El servidor recibe la cita del Bot y se la "grita" al Dashboard
    global.io.emit('nueva_cita', cita);
    return res.status(200).json({ ok: true });
  }
  res.status(500).json({ error: 'Servidor de Sockets no disponible' });
});

/**
 * Estructura de carpetas
 */
const ROOT_DIR   = path.join(__dirname, '..', '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const DASHBOARD_DIR = path.join(PUBLIC_DIR, 'dashboard');
const DOCS_DIR   = path.join(ROOT_DIR, 'docs');

function setStaticHeaders(res, filePath) {
  if (filePath.endsWith('.css')) {
    res.setHeader('Content-Type', 'text/css; charset=utf-8');
  } else if (filePath.endsWith('.js')) {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  }
}

app.use('/public', express.static(PUBLIC_DIR, { setHeaders: setStaticHeaders }));

app.use('/dashboard', express.static(DASHBOARD_DIR, {
  setHeaders: setStaticHeaders,
}));

app.use('/vendor/chart.js',
  express.static(path.join(ROOT_DIR, 'node_modules', 'chart.js', 'dist'), { setHeaders: setStaticHeaders }));
app.use('/vendor/dayjs',
  express.static(path.join(ROOT_DIR, 'node_modules', 'dayjs'), { setHeaders: setStaticHeaders }));
app.use('/vendor/bootstrap',
  express.static(path.join(ROOT_DIR, 'node_modules', 'bootstrap', 'dist'), { setHeaders: setStaticHeaders }));


app.use('/api/kpis', kpisRouter);
app.use('/api/reportes', reportesRouter);
app.use('/api', baseRouter);

app.get('/', (_req, res) => {
  res.redirect('/dashboard/');
});

app.get('/__test_static', (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'dashboard', 'index.html'));
});

app.use(errorHandler);

// === Escuchar en todas las interfaces (LAN) ===
const HOST = process.env.HOST || '0.0.0.0';

server.listen(cfg.port, HOST, () => {
  const hostInfo = HOST === '0.0.0.0' ? '0.0.0.0 (todas las interfaces)' : HOST;
  console.log(`[SERVER] ${cfg.appName} escuchando en http://${hostInfo}:${cfg.port} (${cfg.env})`);
  //console.log('📡 Puente HTTP para tiempo real activado en /api/internal/nueva-cita');
});