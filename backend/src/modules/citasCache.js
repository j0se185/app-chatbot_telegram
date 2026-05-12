// src/modules/citasCache.js
const { getMysql } = require('../config/db');

async function upsertCitaCache(cita) {
  const db = await getMysql();

  const sql = `
    INSERT INTO citas_cache (
      cod_perso,
      cod_tipod,
     nro_documento,
cod_cita,
      co_progci,
      cod_epicb,
      nrp_epicb,
      paciente,
      historia,
      telefono,
      especialidad,
      actividad,
      medico,
      seguro,
      fecha_cita,
      hora_cita,
      estado_cita,
      origen,
      activo
) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SIGEHOV2', ?)
    ON DUPLICATE KEY UPDATE
      cod_perso = VALUES(cod_perso),
      cod_tipod = VALUES(cod_tipod),
      nro_documento = VALUES(nro_documento),
      
      paciente = VALUES(paciente),
      historia = VALUES(historia),
      telefono = VALUES(telefono),
      especialidad = VALUES(especialidad),
      actividad = VALUES(actividad),
      medico = VALUES(medico),
      seguro = VALUES(seguro),
      fecha_cita = VALUES(fecha_cita),
      hora_cita = VALUES(hora_cita),
      estado_cita = VALUES(estado_cita),
      activo = 1,
      updated_at = CURRENT_TIMESTAMP
  `;

  const coProgci = String(cita.coProgci || '').trim();
  const codEpicb = String(cita.codEpicb || '').trim();
  const nroPeriodo = String(cita.nroPeriodo || '').trim();

  const values = [
    cita.cod_perso || null,
    cita.cod_tipod || null,
    cita.nro_documento || null,
   

    coProgci,
    coProgci,
    codEpicb,
    nroPeriodo,

    cita.paciente || null,
    cita.historia || null,
    cita.nro_cel || null,
    cita.servicio || null,
    cita.actividad || null,
    cita.medico || null,
    cita.seguro || null,

    cita.fecha_cita,
    cita.hora_cita || null,
    cita.estado_cita || 'VIGENTE',
    cita.activo === 0 ? 0 : 1
  ];

  return db.execute(sql, values);
}

async function obtenerCitasCacheProximas({ horas = 24 } = {}) {
  const db = await getMysql();

  const [rows] = await db.execute(
    `
    SELECT
      cod_perso,
      cod_tipod,
    nro_documento,
cod_cita AS coProgci,
      co_progci,
      cod_epicb AS codEpicb,
      nrp_epicb AS nroPeriodo,
      paciente,
      historia,
      telefono AS nro_cel,
      especialidad AS servicio,
      actividad,
      medico,
      seguro,
      DATE_FORMAT(fecha_cita, '%Y-%m-%d') AS fecha_cita,
      hora_cita,
      estado_cita
    FROM citas_cache
    WHERE activo = 1
      AND TIMESTAMP(fecha_cita, IFNULL(hora_cita, '00:00')) BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL ? HOUR)
    ORDER BY fecha_cita ASC, hora_cita ASC, co_progci ASC
    `,
    [horas]
  );

  return rows;
}

async function desactivarCitasCacheNoEncontradas(claves = [], { horas = 240 } = {}) {
  const db = await getMysql();

  if (!Array.isArray(claves) || claves.length === 0) {
    return { affectedRows: 0 };
  }

  const placeholders = claves.map(() => '?').join(',');

  const [result] = await db.execute(
    `
    UPDATE citas_cache
    SET activo = 0,
        estado_cita = 'NO_ENCONTRADA_SYNC',
        updated_at = CURRENT_TIMESTAMP
    WHERE activo = 1
      AND TIMESTAMP(fecha_cita, IFNULL(hora_cita, '00:00')) BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL ? HOUR)
      AND CONCAT(
        IFNULL(cod_cita, ''), '|',
        IFNULL(co_progci, ''), '|',
        IFNULL(cod_epicb, ''), '|',
        IFNULL(nrp_epicb, '')
      ) NOT IN (${placeholders})
    `,
    [horas, ...claves]
  );

  return result;
}

async function obtenerCitasCachePorCodPerso(codPerso) {
  const db = await getMysql();

  const [rows] = await db.execute(
    `
    SELECT
      cod_perso,
      cod_tipod,
     nro_documento,
cod_cita AS coProgci,
      co_progci,
      cod_epicb AS codEpicb,
      nrp_epicb AS nroPeriodo,
      paciente,
      historia,
      telefono AS nro_cel,
      especialidad AS servicio,
      actividad,
      medico,
      seguro,
      DATE_FORMAT(fecha_cita, '%Y-%m-%d') AS fecha_cita,
      hora_cita,
      estado_cita
    FROM citas_cache
    WHERE activo = 1
      AND cod_perso = ?
      AND TIMESTAMP(fecha_cita, IFNULL(hora_cita, '00:00')) >= NOW()
    ORDER BY fecha_cita ASC, hora_cita ASC
    `,
    [codPerso]
  );

  return rows;
}

module.exports = {
  upsertCitaCache,
  obtenerCitasCacheProximas,
  obtenerCitasCachePorCodPerso,
  desactivarCitasCacheNoEncontradas,
};