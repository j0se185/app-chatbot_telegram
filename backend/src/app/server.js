// src/app/server.js
// servidor http para el bot de telegram (chatbot_t)

require('dotenv').config();

const path = require('path');
const express = require('express');
const helmet = require('helmet');

let logger;
try { logger = require('../shared/logger'); } catch { logger = console; }

const tg = require('../bot/index');
const { swaggerUi, swaggerSpec } = require('./swagger');
const httpRoutes = require('../routes/httpRoutes');
const { runNoContestoJob } = require('../jobs/noContestoJob');
const { startSyncCitasCache } = require('../jobs/syncCitasCache');
const auditLogger = require('../middlewares/auditLogger');
const { requireApiKey } = require('../middlewares/security');
const { requireAllowedIp } = require('../middlewares/ipFilter');
const testRendimientoRoutes = require('../routes/testRendimiento');


process.on('unhandledRejection', (reason) => {
  logger.error(reason, '[GLOBAL] unhandledRejection');
});

process.on('uncaughtException', (err) => {
  logger.error(err, '[GLOBAL] uncaughtException');
});

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', false);

app.use(helmet({
  contentSecurityPolicy: false
}));

app.use(express.json({ limit: '1mb' }));

app.use((err, req, res, next) => {
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ ok: false, error: 'JSON inválido' });
  }
  next(err);
});

setInterval(runNoContestoJob, Number(process.env.NO_RESPONSE_CHECK_MS || 60000));
startSyncCitasCache(logger);

// log de requests
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - start;
    logger.info(`[HTTP] ${req.method} ${req.originalUrl || req.url} -> ${res.statusCode} (${ms}ms)`);
  });
  next();
});

// auditoría en BD
app.use(auditLogger);

// estáticos
app.use('/public', express.static(path.join(process.cwd(), 'public')));

// swagger para desarrollo abierto
app.use('/api-docs', requireAllowedIp, swaggerUi.serve, swaggerUi.setup(swaggerSpec));
//para produccion
// swagger: app.use('/api-docs', requireAllowedIp, requireApiKey, swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.post(process.env.TELEGRAM_WEBHOOK_PATH || '/telegram/webhook', (req, res) => {
  try {
    const secret = process.env.TELEGRAM_WEBHOOK_SECRET;

    if (secret) {
      const headerSecret = req.get('x-telegram-bot-api-secret-token');
      if (headerSecret !== secret) {
        return res.sendStatus(403);
      }
    }

    const bot = tg.getClient()?.getBotInstance?.();
    if (!bot) {
      return res.status(503).json({ ok: false, error: 'bot no iniciado' });
    }

    bot.processUpdate(req.body);
    return res.sendStatus(200);
  } catch (err) {
    logger.error(err, '[TG] error procesando webhook');
    return res.sendStatus(500);
  }
});

app.use('/api/test', requireAllowedIp, requireApiKey, testRendimientoRoutes);

// rutas http protegidas por IP
app.use('/', requireAllowedIp, httpRoutes);

(() => {
  try {
    if (typeof tg.startBot === 'function') {
      tg.startBot().catch(err => logger.error(err, '[SERVER] Error en bot de Telegram'));
    } else {
      logger.error('[SERVER] No se encontró startBot en index');
    }
  } catch (e) {
    logger.error(e, '[SERVER] Error al iniciar bot de Telegram');
  }

  const PORT = Number(process.env.PORT || 3000);
  const server = app.listen(PORT, () => logger.info(`[SERVER] Escuchando en http://localhost:${PORT} (pid=${process.pid})`));

  server.keepAliveTimeout = 5000;
  server.headersTimeout = 6000;
})();