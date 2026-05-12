// src/modules/confirmLog.js
// log de envíos de recordatorios

import { getMysql } from '../config/db.js';

export async function logEnvioCita({ dni, chat_id, mensaje, fecha_cita, hora_cita, servicio, estado_envio }) {
  const my = await getMysql();
  await my.execute(`
    CREATE TABLE IF NOT EXISTS citas_rt (
      id BIGINT AUTO_INCREMENT PRIMARY KEY,
      dni VARCHAR(20),
      chat_id BIGINT,
      fecha_cita DATE,
      hora_cita VARCHAR(10),
      servicio VARCHAR(150),
      mensaje TEXT,
      estado_envio VARCHAR(20),
      ts TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      KEY (dni), KEY (fecha_cita)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await my.execute(
    `INSERT INTO citas_rt (dni, chat_id, fecha_cita, hora_cita, servicio, mensaje, estado_envio)
     VALUES (?,?,?,?,?,?,?)`,
    [dni, chat_id, fecha_cita, hora_cita, servicio, mensaje, estado_envio]
  );
}
