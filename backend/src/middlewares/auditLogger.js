// src/middlewares/auditLogger.js
const pool = require('../modules/mysqlPool');

function normalizarIp(ip) {
  if (!ip) return null;
  if (ip.startsWith('::ffff:')) return ip.replace('::ffff:', '');
  return ip;
}

function obtenerErrorSegunEstado(req, res) {
  const status = res.statusCode;

  if (status < 400) return null;

  if (status === 401) return 'No autorizado';
  if (status === 415) return 'Content-Type debe ser application/json';
  if (status === 429) return 'Demasiadas solicitudes';
  if (status === 400) return 'Solicitud inválida';
  if (status === 404) return 'Recurso no encontrado';
  if (status === 500) return 'Error interno';
  if (status === 503) return 'Bot no conectado';

  return `HTTP ${status}`;
}

function auditLogger(req, res, next) {
  const inicio = Date.now();

  res.on('finish', async () => {
    try {
      const route = req.originalUrl || req.url || '';

      // evita ruido innecesario en auditoría
      if (
        route.startsWith('/api-docs') ||
        route.startsWith('/public') ||
        route === '/favicon.ico'
      ) {
        return;
      }

      const duracionMs = Date.now() - inicio;
      const ip = normalizarIp(req.ip || req.connection?.remoteAddress || null);
      const userAgent = req.headers['user-agent'] || null;
      const apiKey = req.headers['x-api-key'] ? 1 : 0;
      const error = obtenerErrorSegunEstado(req, res);

      const sql = `
        INSERT INTO api_audit_log
        (
          metodo,
          route,
          estado,
          duracion_ms,
          ip,
          user_agent,
          api_key,
          error
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `;

      await pool.query(sql, [
        req.method,
        route,
        res.statusCode,
        duracionMs,
        ip,
        userAgent,
        apiKey,
        error
      ]);
    } catch (e) {
      console.error('[AUDIT] error guardando api_audit_log:', e?.message || e);
    }
  });

  next();
}

module.exports = auditLogger;