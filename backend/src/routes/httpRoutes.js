const express = require('express');
const path = require('path');
const fs = require('fs');

const tg = require('../bot/index');
const { requireApiKey, requireJson } = require('../middlewares/security');
const {
  validateEnviarMensaje,
  validateEnviarArchivo,
  validateEnviarRecordatorio,
  validateVincularDocumento
} = require('../middlewares/validators');
const { generalLimiter, adminLimiter } = require('../middlewares/rateLimiters');

let logger;
try { logger = require('../shared/logger'); } catch { logger = console; }

const router = express.Router();

function resolverRutaPermitida(filePath) {
  const baseDir = process.env.ALLOWED_FILE_BASE_DIR
    ? path.resolve(process.env.ALLOWED_FILE_BASE_DIR)
    : path.resolve(process.cwd(), 'public');

  const limpio = String(filePath || '').trim();

  // si mandan una ruta absoluta, se respeta solo para validarla contra baseDir
  const destino = path.isAbsolute(limpio)
    ? path.resolve(limpio)
    : path.resolve(baseDir, limpio);

  const relativo = path.relative(baseDir, destino);
  const intentaSalir =
    relativo.startsWith('..') ||
    path.isAbsolute(relativo);

  if (intentaSalir) {
    return { ok: false, error: 'Ruta de archivo no permitida' };
  }

  return { ok: true, baseDir, abs: destino };
}

/**
 * @swagger
 * /:
 *   get:
 *     summary: Identifica el proceso HTTP activo
 *     tags:
 *       - Salud
 *     responses:
 *       200:
 *         description: Proceso activo
 */
router.get('/', (_req, res) => {
  res.type('text/plain').send(`[chatbot_t] pid=${process.pid} cwd=${process.cwd()} time=${new Date().toISOString()}`);
});

/**
 * @swagger
 * /ping:
 *   get:
 *     summary: Healthcheck básico
 *     tags:
 *       - Salud
 *     responses:
 *       200:
 *         description: Servicio activo
 */
router.get('/ping', (_req, res) => res.json({ ok: true, time: new Date().toISOString() }));

/**
 * @swagger
 * /status:
 *   get:
 *     summary: Estado del bot de Telegram
 *     tags:
 *       - Salud
 *     security:
 *       - ApiKeyAuth: []
 *     responses:
 *       200:
 *         description: Estado actual del bot
 *       401:
 *         description: No autorizado
 */
router.get('/status', requireApiKey, (_req, res) => {
  try {
    const st = (typeof tg.getStatus === 'function') ? tg.getStatus() : { connected: false };
    res.json({ transport: 'telegram', ...st });
  } catch {
    res.json({ transport: 'telegram', connected: false });
  }
});

/**
 * @swagger
 * /enviarMensaje:
 *   post:
 *     summary: Envía un mensaje de texto a un chat de Telegram
 *     tags:
 *       - Mensajes
 *     security:
 *       - ApiKeyAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/EnviarMensajeRequest'
 *     responses:
 *       200:
 *         description: Mensaje encolado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/OkQueuedResponse'
 *       400:
 *         description: Datos inválidos
 *       401:
 *         description: No autorizado
 *       503:
 *         description: Bot no conectado
 */
router.post(
  '/enviarMensaje',
  generalLimiter,
  requireApiKey,
  requireJson,
  validateEnviarMensaje,
  (req, res) => {
    const { chat_id, mensaje } = req.body || {};
    const client = (typeof tg.getClient === 'function') ? tg.getClient() : null;

    if (!client) return res.status(503).json({ ok: false, error: 'Bot no conectado' });

    res.json({ ok: true, queued: true });

    const p = client.sendText(String(chat_id), String(mensaje));
    const watchdog = new Promise((_r, rej) => setTimeout(() => rej(new Error('timeout tg.sendText')), 10000));

    Promise.race([p, watchdog])
      .then(() => logger.info('[POST /enviarMensaje] enviado a', chat_id))
      .catch(err => logger.error(err, '[POST /enviarMensaje] fallo envío a', chat_id));
  }
);

/**
 * @swagger
 * /enviarArchivo:
 *   post:
 *     summary: Envía un archivo a un chat de Telegram
 *     tags:
 *       - Archivos
 *     security:
 *       - ApiKeyAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/EnviarArchivoRequest'
 *     responses:
 *       200:
 *         description: Archivo encolado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/OkQueuedResponse'
 *       400:
 *         description: Datos inválidos
 *       401:
 *         description: No autorizado
 *       403:
 *         description: Ruta de archivo no permitida
 *       404:
 *         description: Archivo no existe
 *       503:
 *         description: Bot no conectado
 */
router.post(
  '/enviarArchivo',
  generalLimiter,
  requireApiKey,
  requireJson,
  validateEnviarArchivo,
  (req, res) => {
    const { chat_id, file_path, file_name, caption } = req.body || {};
    const client = (typeof tg.getClient === 'function') ? tg.getClient() : null;

    if (!client) return res.status(503).json({ ok: false, error: 'Bot no conectado' });

    const ruta = resolverRutaPermitida(file_path);
    if (!ruta.ok) {
      return res.status(403).json({ ok: false, error: ruta.error });
    }

    if (!fs.existsSync(ruta.abs)) {
      return res.status(404).json({ ok: false, error: 'Archivo no existe' });
    }

    const stat = fs.statSync(ruta.abs);
    const maxBytes = 20 * 1024 * 1024; // 20 MB
    if (stat.size > maxBytes) {
      return res.status(400).json({ ok: false, error: 'Archivo demasiado grande' });
    }

    res.json({ ok: true, queued: true });

    const p = client.sendFile(
      String(chat_id),
      ruta.abs,
      file_name || path.basename(ruta.abs),
      caption || undefined
    );

    const watchdog = new Promise((_r, rej) => setTimeout(() => rej(new Error('timeout tg.sendFile')), 15000));

    Promise.race([p, watchdog])
      .then(() => logger.info('[POST /enviarArchivo] enviado a', chat_id))
      .catch(err => logger.error(err, '[POST /enviarArchivo] fallo envío a', chat_id));
  }
);

/**
 * @swagger
 * /enviarRecordatorio:
 *   post:
 *     summary: Envía recordatorio con botones de confirmación
 *     tags:
 *       - Recordatorios
 *     security:
 *       - ApiKeyAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/EnviarRecordatorioRequest'
 *     responses:
 *       200:
 *         description: Recordatorio encolado
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/OkQueuedResponse'
 *       400:
 *         description: Datos inválidos
 *       401:
 *         description: No autorizado
 *       503:
 *         description: Bot no conectado
 */
router.post(
  '/enviarRecordatorio',
  generalLimiter,
  requireApiKey,
  requireJson,
  validateEnviarRecordatorio,
  (req, res) => {
    const { chat_id, texto, nro_documento, cod_perso, coProgci, codEpicb } = req.body || {};
    const client = (typeof tg.getClient === 'function') ? tg.getClient() : null;

    if (!client) return res.status(503).json({ ok: false, error: 'Bot no conectado' });

    res.json({ ok: true, queued: true });

const codPersoSafe = String(cod_perso || '').trim() || '000000000000';
const coProgciSafe = String(coProgci || '').trim() || '1234567';
const codEpicbSafe = String(codEpicb || '').trim() || '0';

const rows = [[
  { text: '✅ Sí, asistiré', callback_data: `confirm:${codPersoSafe}:${coProgciSafe}:${codEpicbSafe}:0000:SI` },
  { text: '❌ No podré', callback_data: `confirm:${codPersoSafe}:${coProgciSafe}:${codEpicbSafe}:0000:NO` }
]];

    const p = client.sendButtons(String(chat_id), `${texto}\n\n<i>toca una opción:</i>`, rows);
    const watchdog = new Promise((_r, rej) => setTimeout(() => rej(new Error('timeout tg.sendButtons')), 10000));

    Promise.race([p, watchdog])
      .then(() => logger.info('[POST /enviarRecordatorio] enviado a', chat_id))
      .catch(err => logger.error(err, '[POST /enviarRecordatorio] fallo envío a', chat_id));
  }
);

/**
 * @swagger
 * /citas/recordatorio:
 *   post:
 *     summary: Endpoint de compatibilidad para recordatorios
 *     tags:
 *       - Recordatorios
 *     security:
 *       - ApiKeyAuth: []
 *     responses:
 *       200:
 *         description: Endpoint activo
 *       401:
 *         description: No autorizado
 *       503:
 *         description: Bot no conectado
 */
router.post(
  '/citas/recordatorio',
  generalLimiter,
  requireApiKey,
  requireJson,
  (_req, res) => {
    const client = (typeof tg.getClient === 'function') ? tg.getClient() : null;
    if (!client) return res.status(503).json({ ok: false, error: 'Bot no conectado' });

    return res.json({
      ok: true,
      info: 'Endpoint activo; el job envía recordatorios automáticamente a chats vinculados.'
    });
  }
);

/**
 * @swagger
 * /admin/vincularDocumento:
 *   post:
 *     summary: Vincula un documento con un chat_id de Telegram
 *     tags:
 *       - Administración
 *     security:
 *       - ApiKeyAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/VincularDocumentoRequest'
 *     responses:
 *       200:
 *         description: Vinculación exitosa
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/OkResponse'
 *       400:
 *         description: Datos inválidos
 *       401:
 *         description: No autorizado
 *       500:
 *         description: Error interno
 */
router.post(
  '/admin/vincularDocumento',
  adminLimiter,
  requireApiKey,
  requireJson,
  validateVincularDocumento,
  async (req, res) => {
    try {
      const { nro_documento, cod_perso, cod_tipod, chat_id, first_name } = req.body || {};
      const repo = require('../modules/notificacionesRepo');

      await repo.upsertPacienteTelegram({
        nro_documento: String(nro_documento).trim(),
        cod_perso: cod_perso ? String(cod_perso).trim() : null,
        cod_tipod: cod_tipod ? String(cod_tipod).trim() : null,
        chat_id: String(chat_id).trim().replace(/,/g, ''),
        first_name: first_name || null
      });

      res.json({ ok: true });
    } catch (e) {
      res.status(500).json({ ok: false, error: String(e?.message || e) });
    }
  }
);

module.exports = router;