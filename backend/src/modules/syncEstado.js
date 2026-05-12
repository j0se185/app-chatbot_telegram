const { getMysql } = require('../config/db');

async function obtenerUltimaSync(nombre) {
  const db = await getMysql();

  const [rows] = await db.execute(
    `SELECT ultima_sync FROM sync_estado WHERE nombre = ? LIMIT 1`,
    [nombre]
  );

  return rows?.[0]?.ultima_sync || null;
}

async function guardarUltimaSync(nombre, fecha) {
  const db = await getMysql();

  await db.execute(
    `
    INSERT INTO sync_estado (nombre, ultima_sync)
    VALUES (?, ?)
    ON DUPLICATE KEY UPDATE
      ultima_sync = VALUES(ultima_sync),
      updated_at = CURRENT_TIMESTAMP
    `,
    [nombre, fecha]
  );
}

module.exports = {
  obtenerUltimaSync,
  guardarUltimaSync,
};