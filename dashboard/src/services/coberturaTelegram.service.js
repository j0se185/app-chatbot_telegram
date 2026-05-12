const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: +(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || '',
  database: process.env.DB_NAME || 'chatbot_hnch',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  timezone: process.env.DB_TZ || 'Z',
});

function buildWhere(params = {}) {
  const sql = ['cc.activo = 1'];
  const args = [];

  if (params.desde) {
    sql.push('cc.fecha_cita >= ?');
    args.push(params.desde);
  }

  if (params.hasta) {
    sql.push('cc.fecha_cita <= ?');
    args.push(params.hasta);
  }

  if (params.vigentes === 'true') {
    sql.push('cc.fecha_cita >= CURDATE()');
  }

  if (params.especialidad) {
    sql.push('COALESCE(cc.especialidad, "") LIKE ?');
    args.push(`%${params.especialidad}%`);
  }

  if (params.medico) {
    sql.push('COALESCE(cc.medico, "") LIKE ?');
    args.push(`%${params.medico}%`);
  }

  if (params.search) {
    const term = `%${params.search}%`;
    sql.push(`
      (
        cc.cod_cita LIKE ?
        OR COALESCE(cc.paciente, '') LIKE ?
        OR COALESCE(cc.nro_documento, '') LIKE ?
        OR COALESCE(cc.telefono, '') LIKE ?
        OR COALESCE(cc.especialidad, '') LIKE ?
        OR COALESCE(cc.medico, '') LIKE ?
      )
    `);
    args.push(term, term, term, term, term, term);
  }

  return {
    where: `WHERE ${sql.join(' AND ')}`,
    args,
  };
}

async function getCoberturaTelegram(params = {}, { limit = 100, offset = 0 } = {}) {
  const { where, args } = buildWhere(params);

  const baseJoin = `
    FROM citas_cache cc
    LEFT JOIN sesiones_telegram st
      ON st.cod_perso = cc.cod_perso
     AND st.validado = 1
  `;

  const kpiSql = `
    SELECT
      COUNT(*) AS total_citas,
      SUM(CASE WHEN st.chat_id IS NOT NULL THEN 1 ELSE 0 END) AS contactables,
      SUM(CASE WHEN st.chat_id IS NULL THEN 1 ELSE 0 END) AS no_contactables
    ${baseJoin}
    ${where}
  `;

  const rowsSql = `
    SELECT
      cc.cod_cita,
      cc.fecha_cita,
      cc.hora_cita,
      cc.especialidad,
      cc.actividad,
      cc.medico,
      cc.paciente,
      cc.cod_perso,
      cc.cod_tipod,
      cc.nro_documento,
      cc.telefono AS nro_cel,
      'NO CONTACTABLE' AS canal_telegram,
      'Sin chat_id validado' AS motivo
    ${baseJoin}
    ${where}
      AND st.chat_id IS NULL
    ORDER BY cc.fecha_cita ASC, cc.hora_cita ASC, cc.cod_cita ASC
    LIMIT ? OFFSET ?
  `;

  const countNoContactablesSql = `
    SELECT COUNT(*) AS total
    ${baseJoin}
    ${where}
      AND st.chat_id IS NULL
  `;

  const conn = await pool.getConnection();

  try {
    const [kpiRows] = await conn.query(kpiSql, args);
    const [rows] = await conn.query(rowsSql, [...args, +limit, +offset]);
    const [countRows] = await conn.query(countNoContactablesSql, args);

    const totalCitas = Number(kpiRows[0]?.total_citas || 0);
    const contactables = Number(kpiRows[0]?.contactables || 0);
    const noContactables = Number(kpiRows[0]?.no_contactables || 0);

    const coberturaPct = totalCitas > 0
      ? Number(((contactables / totalCitas) * 100).toFixed(2))
      : 0;

    return {
      kpis: {
        total_citas: totalCitas,
        contactables,
        no_contactables: noContactables,
        cobertura_pct: coberturaPct,
      },
      total: Number(countRows[0]?.total || 0),
      rows,
    };
  } finally {
    conn.release();
  }
}

module.exports = {
  getCoberturaTelegram,
};