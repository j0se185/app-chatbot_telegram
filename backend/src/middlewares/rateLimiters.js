const rateLimit = require('express-rate-limit');

const generalLimiter = rateLimit({
  windowMs: Number(process.env.HTTP_RATE_LIMIT_WINDOW_MS || 60000),
  max: Number(process.env.HTTP_RATE_LIMIT_MAX || 60),
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, error: 'Demasiadas solicitudes. Intente más tarde.' }
});

const adminLimiter = rateLimit({
  windowMs: Number(process.env.HTTP_ADMIN_RATE_LIMIT_WINDOW_MS || 60000),
  max: Number(process.env.HTTP_ADMIN_RATE_LIMIT_MAX || 15),
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, error: 'Demasiadas solicitudes administrativas. Intente más tarde.' }
});

module.exports = {
  generalLimiter,
  adminLimiter
};