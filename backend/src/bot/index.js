// src/bot/index.js
// bootstrap del bot de telegram utilizando tu adapter y tu messageHandler existentes
// arranca el job de recordatorios y asegura tablas mysql

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

let logger;
try { logger = require('../shared/logger'); } catch { logger = console; }

const { createTelegramAdapter } = require('./adaptador');
const notificacionesRepo = (() => { try { return require('../modules/notificacionesRepo'); } catch { return null; } })();
const consultas = (() => { try { return require('../modules/consultas'); } catch { return null; } })();

const { startAutoRecordatorios } = require('../jobs/autoRecordatorios');

let _adapter = null;
let _bot = null;
let _status = { connected: false, started_at: null, last_error: null };

const _clientFacade = {
  sendText: async (chatId, texto, extra) => {
    if (!_adapter) throw new Error('telegram no iniciado');
    return _adapter.sendText(chatId, texto, extra);
  },
  sendFile: async (chatId, absPath, fileName, caption) => {
    if (!_adapter) throw new Error('telegram no iniciado');
    return _adapter.sendFile(chatId, absPath, fileName, caption);
  },
  sendButtons: async (chatId, texto, rows) => {
    if (!_adapter) throw new Error('telegram no iniciado');
    return _adapter.sendButtons(chatId, texto, rows);
  },
  getBotInstance: () => _adapter?.getBotInstance?.()
};

function getClient() { return _adapter ? _clientFacade : null; }
function getStatus() { return { ..._status }; }

async function startBot() {
  if (_adapter) {
    (logger || console).info('[TG] startBot llamado, pero ya estaba iniciado.');
    return _clientFacade;
  }

  // cargar handler
  let handler;
  try {
    handler = require('./mensajes');
    if (!handler || typeof handler.attach !== 'function') {
      throw new Error('mensajes.js no exporta attach');
    }
  } catch (e) {
    (logger || console).error(e, '[TG] no se pudo cargar ./mensajes');
    throw e;
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const mode = String(process.env.TG_MODE || 'polling').toLowerCase();

  _adapter = createTelegramAdapter({ token, polling: mode === 'polling', logger });
  _bot = _adapter.getBotInstance();

  _status.started_at = new Date().toISOString();
  _status.connected = true;
  _status.last_error = null;

  _bot.on('polling_error', (err) => {
    _status.last_error = err?.message || String(err);
    (logger || console).error('[TG] polling_error:', _status.last_error);
  });
  _bot.on('webhook_error', (err) => {
    _status.last_error = err?.message || String(err);
    (logger || console).error('[TG] webhook_error:', _status.last_error);
  });

  // asegurar tablas MySQL (no crítico si falla)
  try { await notificacionesRepo?.ensureTables?.(); } catch (e) { (logger || console).warn('[TG] ensureTables warning:', e?.message || e); }

  // conecta handler real
  handler.attach({ tg: _adapter, consultas, notificacionesRepo, logger });
  (logger || console).info('[TG] handler adjuntado. modo=' + mode);

  if (mode === 'webhook') {
  const publicBaseUrl = String(process.env.PUBLIC_BASE_URL || '').replace(/\/+$/, '');
  const webhookPath = process.env.TELEGRAM_WEBHOOK_PATH || '/telegram/webhook';

  if (!publicBaseUrl) {
    throw new Error('PUBLIC_BASE_URL no definido para modo webhook');
  }

  await _bot.deleteWebHook();
  await _bot.setWebHook(`${publicBaseUrl}${webhookPath}`, {
    secret_token: process.env.TELEGRAM_WEBHOOK_SECRET || undefined,
  });

  (logger || console).info(`[TG] webhook configurado en ${publicBaseUrl}${webhookPath}`);
}

  // arranca job de recordatorios (cada SCAN_INTERVAL_MS, horizonte RECORDATORIO_HOURS)
  try {
    startAutoRecordatorios(() => _clientFacade, logger);
  } catch (e) {
    (logger || console).error('[TG] no se pudo iniciar autoRecordatorios:', e?.message || e);
  }

  return _clientFacade;
}

module.exports = { startBot, getClient, getStatus };
