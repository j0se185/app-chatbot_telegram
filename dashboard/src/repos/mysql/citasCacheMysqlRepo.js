// Repositorio MySQL para consultar citas_cache desde el dashboard.
// Fuente cacheada de citas sincronizadas desde SIGEHOV2.

const { query: mysqlQuery } = require('../../db');

async function obtenerCitasSinNotificarDesdeCache({ desde, hasta, soloVigentes = true }) {
  const d1 = desde.format('YYYY-MM-DD');
  const d2 = hasta.format('YYYY-MM-DD');

  const filtroVigentes = soloVigentes
    ? "AND cc.activo = 1 AND cc.fecha_cita >= CURDATE()"
    : "";

  const sql = `
    SELECT
      cc.cod_cita,
      DATE_FORMAT(cc.fecha_cita, '%Y-%m-%d') AS fecha_cita,
      cc.hora_cita AS hora,
      cc.especialidad,
      cc.actividad,
      cc.medico,
      cc.paciente,
      cc.nro_documento,
      cc.telefono AS nro_cel
    FROM citas_cache cc
    LEFT JOIN pendientes p
      ON p.cod_cita = cc.cod_cita
    WHERE cc.fecha_cita BETWEEN ? AND ?
      ${filtroVigentes}
      AND p.cod_cita IS NULL
    ORDER BY cc.fecha_cita ASC, cc.hora_cita ASC, cc.cod_cita ASC
  `;

  return mysqlQuery(sql, [d1, d2]);
}

async function obtenerCitasDetalleDesdeCache({ desde, hasta, soloVigentes = true }) {
  const d1 = desde.format('YYYY-MM-DD');
  const d2 = hasta.format('YYYY-MM-DD');

  const filtroVigentes = soloVigentes
    ? "AND cc.activo = 1 AND cc.fecha_cita >= CURDATE()"
    : "";

  const sql = `
    SELECT
      cc.cod_cita,
      DATE_FORMAT(cc.fecha_cita, '%Y-%m-%d') AS fecha_cita,
      cc.hora_cita AS hora,
      cc.actividad,
      cc.especialidad,
      cc.medico,
      cc.hc,
      cc.paciente,
      cc.nro_documento,
      cc.telefono AS nro_cel,
      COALESCE(p.respuesta, 'NO CONTESTÓ') AS respuesta
    FROM citas_cache cc
    LEFT JOIN pendientes p
      ON p.cod_cita = cc.cod_cita
    WHERE cc.fecha_cita BETWEEN ? AND ?
      ${filtroVigentes}
    ORDER BY cc.fecha_cita DESC, cc.hora_cita DESC, cc.cod_cita DESC
  `;

  return mysqlQuery(sql, [d1, d2]);
}

module.exports = {
  obtenerCitasSinNotificarDesdeCache,
  obtenerCitasDetalleDesdeCache,
};