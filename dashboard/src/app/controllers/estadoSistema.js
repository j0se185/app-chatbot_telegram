// Controlador de estado del sistema (ping)
// Verifica que el backend esté activo y prueba conexión básica a MySQL
//hacer http://localhost:3600/api/ping
const dayjs = require('dayjs');
const cfg = require('../../config');
const pkg = require('../../../package.json');
const { query } = require('../../db');

exports.ping = async (req, res) => {
  let db = 'ok';

  try {
    await query('SELECT 1 AS ok');
  } catch (err) {
    db = 'error';
  }

  res.json({
    ok: db === 'ok',
    name: cfg.appName,
    env: cfg.env,
    version: pkg.version || '1.0.0',
    db,
    uptime: process.uptime(),
    time: dayjs().toISOString(),
  });
};