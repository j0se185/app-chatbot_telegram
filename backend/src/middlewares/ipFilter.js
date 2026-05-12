const net = require('net');

function normalizarIp(ip) {
  if (!ip) return '';
  if (ip.startsWith('::ffff:')) return ip.replace('::ffff:', '');
  return ip;
}

function esIpPrivada(ip) {
  const normalizada = normalizarIp(ip);

  if (!net.isIP(normalizada)) return false;

  if (normalizada === '127.0.0.1' || normalizada === '::1') return true;
  if (normalizada.startsWith('10.')) return true;
  if (normalizada.startsWith('192.168.')) return true;

  const m = normalizada.match(/^172\.(\d{1,3})\./);
  if (m) {
    const segundo = Number(m[1]);
    if (segundo >= 16 && segundo <= 31) return true;
  }

  return false;
}

function buildAllowedIps() {
  return String(process.env.ALLOWED_IPS || '')
    .split(',')
    .map(x => normalizarIp(x.trim()))
    .filter(Boolean);
}

function requireAllowedIp(req, res, next) {
  const ip = normalizarIp(req.ip || req.connection?.remoteAddress || '');
  const allowedIps = buildAllowedIps();
  const allowPrivateNetworks = String(process.env.ALLOW_PRIVATE_NETWORKS || 'true').toLowerCase() === 'true';

  if (allowedIps.includes(ip)) return next();
  if (allowPrivateNetworks && esIpPrivada(ip)) return next();

  return res.status(403).json({
    ok: false,
    error: 'IP no permitida'
  });
}

module.exports = {
  requireAllowedIp
};