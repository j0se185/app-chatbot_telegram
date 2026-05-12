// Middleware global de errores.
// Registra errores inesperados y devuelve una respuesta JSON estándar.

const logger = require('../../shared/logger');

module.exports = (err, req, res, _next) => {
  logger.error({ msg: 'Unhandled error', err: err.stack || err });
  res.status(500).json({
    ok: false,
    error: 'Internal Server Error'
  });
};
