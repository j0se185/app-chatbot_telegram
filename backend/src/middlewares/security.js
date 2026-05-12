let logger;
try { logger = require('../shared/logger'); } catch { logger = console; }

function requireApiKey(req, res, next) {
  const apiKey = req.headers['x-api-key'];
  const expected = process.env.API_KEY;

  if (!expected) {
    logger.error('[SECURITY] API_KEY no está configurada en .env');
    return res.status(500).json({ ok: false, error: 'API key no configurada en servidor' });
  }

  if (!apiKey || apiKey !== expected) {
    return res.status(401).json({ ok: false, error: 'No autorizado' });
  }

  next();
}

function requireJson(req, res, next) {
  if (req.method === 'GET' || req.method === 'HEAD') return next();

  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    return res.status(415).json({
      ok: false,
      error: 'Content-Type debe ser application/json'
    });
  }

  next();
}

module.exports = {
  requireApiKey,
  requireJson
};