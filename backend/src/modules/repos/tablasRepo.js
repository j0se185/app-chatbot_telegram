const { getMysql } = require('../../config/db');

const TB_ENVIO = process.env.MYSQL_TB_ENVIO_RT || 'notificaciones';
const TB_ENTR  = process.env.MYSQL_TB_ENTRANTES_RT || 'entrantes';
const TB_PAC   = process.env.MYSQL_TB_PACIENTES_TG || 'pacientes';

async function ensureTables() {
  const my = await getMysql();

  await my.execute(`
    CREATE TABLE IF NOT EXISTS \`${TB_PAC}\` (
      id BIGINT AUTO_INCREMENT PRIMARY KEY,
      chat_id BIGINT NOT NULL,
      username VARCHAR(120) DEFAULT NULL,
      first_name VARCHAR(120) DEFAULT NULL,
      last_name VARCHAR(120) DEFAULT NULL,
      nro_documento VARCHAR(20) DEFAULT NULL,
      cod_perso VARCHAR(20) DEFAULT NULL,
      cod_tipod VARCHAR(10) DEFAULT NULL,
      phone VARCHAR(30) DEFAULT NULL,
      consent TINYINT DEFAULT 1,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      KEY idx_chat_id (chat_id),
      KEY idx_nro_documento (nro_documento),
      KEY idx_cod_perso (cod_perso)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  try {
    await my.execute(`
      CREATE TABLE IF NOT EXISTS \`${TB_ENTR}\` (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        canal VARCHAR(10),
        chat_id BIGINT,
        nro_documento VARCHAR(20) DEFAULT NULL,
        cod_perso VARCHAR(20) DEFAULT NULL,
        cod_tipod VARCHAR(10) DEFAULT NULL,
        texto TEXT,
        username VARCHAR(120),
        ts TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
  } catch {}

  try {
    await my.execute(`
      CREATE TABLE IF NOT EXISTS \`${TB_ENVIO}\` (
        id BIGINT AUTO_INCREMENT PRIMARY KEY,
        chat_id BIGINT,
        nro_documento VARCHAR(20) DEFAULT NULL,
        cod_perso VARCHAR(20) DEFAULT NULL,
        cod_tipod VARCHAR(10) DEFAULT NULL,
        coProgci BIGINT,
        codEpicb BIGINT,
        fecha_cita DATE,
        hora_cita VARCHAR(10),
        servicio VARCHAR(150),
        mensaje TEXT,
        estado_envio VARCHAR(20),
        ts TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        KEY idx_fecha_cita (fecha_cita),
        KEY idx_coProgci (coProgci),
        KEY idx_cod_perso (cod_perso)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
  } catch {}
}

module.exports = {
  ensureTables,
  TB_ENVIO,
  TB_ENTR,
  TB_PAC,
};