// Repositorio MySQL para KPIs de confirmación.
// Consulta las notificaciones realmente enviadas y cruza con citas
// y confirmaciones para obtener totales por estado.

const { query: mysqlQuery } = require('../../db');

async function runKpiConfirmacionMySQL({ desde, hasta }) {
  const d1 = desde.format('YYYY-MM-DD');
  const d2 = hasta.format('YYYY-MM-DD');

  const sql = `
    /* KPI confirmación (fuente MySQL - notificaciones reales enviadas) */
    WITH notif AS (
      SELECT DISTINCT cod_cita
      FROM wanotificaciones_rt
      WHERE DATE(sent_at) BETWEEN ? AND ?
    ),
    base AS (
      SELECT
        c.cod_cita,
        DATE(c.fecha_cita) AS fecha_cita,
        cf.situac_confirm
      FROM citas_rt c
      INNER JOIN notif n ON n.cod_cita = c.cod_cita
      LEFT JOIN citaconfirmaciones_rt cf ON cf.cod_cita = c.cod_cita
      WHERE DATE(c.fecha_cita) BETWEEN ? AND ?
    )
    SELECT
      CASE
        WHEN situac_confirm = '000001' THEN 'CONFIRMÓ ASISTENCIA'
        WHEN situac_confirm = '000002' THEN 'NO ASISTIRÁ'
        WHEN situac_confirm = '000003' OR situac_confirm IS NULL THEN 'NO CONTESTÓ'
        ELSE 'NO CONTESTÓ'
      END AS estado_confirmacion,
      COUNT(*) AS total
    FROM base
    GROUP BY
      CASE
        WHEN situac_confirm = '000001' THEN 'CONFIRMÓ ASISTENCIA'
        WHEN situac_confirm = '000002' THEN 'NO ASISTIRÁ'
        WHEN situac_confirm = '000003' OR situac_confirm IS NULL THEN 'NO CONTESTÓ'
        ELSE 'NO CONTESTÓ'
      END
    ORDER BY estado_confirmacion;
  `;

  return await mysqlQuery(sql, [d1, d2, d1, d2]);
}

module.exports = {
  runKpiConfirmacionMySQL,
};