// Servicio de reportes del dashboard.
// Consulta la tabla pendientes en MySQL, aplica filtros dinámicos,
// construye listados paginados de citas y genera métricas por especialidad.
// Integra datos de pacientes, sesiones y cache para enriquecer resultados.

// src/services/reportes.service.js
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

const VALID_RESP = new Set(['SI', 'NO', 'PENDIENTE', 'NO CONTESTÓ']);
const VALID_ESTADO = new Set(['ENVIADO', 'RESPONDIÓ', 'CERRADO', 'ERROR']);

function buildWhere(params) {
  const sql = [];
  const args = [];

  if (params.desde) {
    sql.push('p.fecha_cita >= ?');
    args.push(params.desde);
  }

  if (params.hasta) {
    sql.push('p.fecha_cita <= ?');
    args.push(params.hasta);
  }

  if (params.vigentes === 'true') {
    sql.push('p.fecha_cita >= CURDATE()');
  }

  if (params.especialidad) {
    sql.push('COALESCE(p.servicio, "") LIKE ?');
    args.push(`%${params.especialidad}%`);
  }

  if (params.medico) {
    sql.push('COALESCE(p.medico, "") LIKE ?');
    args.push(`%${params.medico}%`);
  }

if (params.respuesta) {
  const up = String(params.respuesta).toUpperCase();

  if (VALID_RESP.has(up)) {
    if (up === 'PENDIENTE') {
      sql.push("p.estado = 'P' AND p.respuesta IS NULL");
    } else if (up === 'NO CONTESTÓ') {
      sql.push("p.estado = 'C' AND p.respuesta IS NULL");
    } else {
      sql.push('p.respuesta = ?');
      args.push(up);
    }
  }
}

if (params.estado_entrega) {
  const up = String(params.estado_entrega).toUpperCase();

  if (VALID_ESTADO.has(up)) {

    if (up === 'ENVIADO') {
      sql.push("p.estado = 'P' AND p.respuesta IS NULL");
    }

    else if (up === 'RESPONDIÓ') {
      sql.push("p.respuesta IN ('SI','NO')");
    }

else if (up === 'CERRADO') {
  sql.push("p.estado = 'C' AND p.respuesta IS NULL");
}

    else if (up === 'ERROR') {
      sql.push("p.estado = 'E'"); // 👈 este depende si manejas error real
    }
  }
}

if (params.search) {
  const term = `%${params.search}%`;

  sql.push(`
    (
      p.cod_cita LIKE ?
      OR CAST(p.chat_id AS CHAR) LIKE ?
      OR COALESCE(p.nro_documento, '') LIKE ?
      OR COALESCE(p.nro_cel, '') LIKE ?
      OR COALESCE(p.servicio, '') LIKE ?
      OR COALESCE(p.medico, '') LIKE ?
      OR COALESCE(p.actividad, '') LIKE ?
    )
  `);

  args.push(term, term, term, term, term, term, term);
}

  const where = sql.length ? `WHERE ${sql.join(' AND ')}` : '';
  return { where, args };
}

const BASE_SELECT = `
  SELECT
    p.id,
    p.cod_cita,
    LPAD(COALESCE(p.codEpicb, ''), 7, '0') AS codEpicb,
    p.chat_id,
    COALESCE(
      NULLIF(TRIM(CONCAT(COALESCE(pa.first_name,''), ' ', COALESCE(pa.last_name,''))), ''),
      NULLIF(cc.paciente, ''),
      NULLIF(pa.username, ''),
      NULL
    ) AS paciente,
   p.nro_documento AS nro_documento,
p.cod_perso,
p.cod_tipod,
p.cod_perso,
p.cod_tipod,
    p.servicio AS especialidad,
    p.medico,
    p.actividad,
    COALESCE(p.nro_cel, '-') AS nro_cel,
    p.fecha_cita,
    p.hora_cita,
    p.fecha_envio,
    p.fecha_cierre,
    p.fecha_registro,
CASE
  WHEN p.estado = 'E' THEN 'ERROR'
  WHEN p.respuesta IN ('SI','NO') THEN 'RESPONDIÓ'
  WHEN p.estado = 'C' AND p.respuesta IS NULL THEN 'CERRADO'
  WHEN p.estado = 'P' THEN 'ENVIADO'
  ELSE 'ENVIADO'
END AS detalle_entrega,
 CASE
  WHEN p.respuesta = 'SI' THEN 'SI'
  WHEN p.respuesta = 'NO' THEN 'NO'
  WHEN p.estado = 'P' AND p.respuesta IS NULL THEN 'PENDIENTE'
  WHEN p.estado = 'C' AND p.respuesta IS NULL THEN 'NO CONTESTÓ'
  ELSE 'PENDIENTE'
END AS respuesta,
  CASE
  WHEN p.respuesta = 'SI' THEN 'SI'
  WHEN p.respuesta = 'NO' THEN 'NO'
  WHEN p.estado = 'P' AND p.respuesta IS NULL THEN 'PENDIENTE'
  WHEN p.estado = 'C' AND p.respuesta IS NULL THEN 'NO CONTESTÓ'
  ELSE 'PENDIENTE'
END AS respuesta_final
  FROM pendientes p
LEFT JOIN (
SELECT 
  chat_id,
  nro_documento,
  MAX(first_name) AS first_name,
  MAX(last_name) AS last_name,
  MAX(username) AS username
FROM pacientes
GROUP BY chat_id, nro_documento
) pa
  ON pa.chat_id = p.chat_id
 AND pa.nro_documento = p.nro_documento

LEFT JOIN citas_cache cc
  ON cc.cod_cita = p.cod_cita

LEFT JOIN sesiones_telegram st 
  ON st.chat_id = p.chat_id
 AND COALESCE(st.cod_perso, '') = COALESCE(p.cod_perso, '')
 AND st.validado = 1
`;

async function getCitasDetalle(
  params,
  { limit = 100, offset = 0, order = 'p.fecha_cita DESC, p.hora_cita DESC, p.cod_cita DESC' } = {}
) {
  const { where, args } = buildWhere(params);
  const sql = `${BASE_SELECT} ${where} ORDER BY ${order} LIMIT ? OFFSET ?`;
  const countSql = `SELECT COUNT(*) AS total FROM pendientes p ${where}`;

  const conn = await pool.getConnection();
  try {
    const [rows] = await conn.query(sql, [...args, +limit, +offset]);
    const [countRows] = await conn.query(countSql, args);
    return { rows, total: countRows[0]?.total || 0 };
  } finally {
    conn.release();
  }
}

/**
 * NUEVA FUNCIÓN: Obtiene el conteo por especialidad para los combos y KPIs del dashboard
 */
async function getCitasPorEspecialidad(params) {
  const { where, args } = buildWhere(params);

  const sql = `
    SELECT 
      p.servicio AS especialidad,
      COUNT(*) AS total
    FROM pendientes p
    ${where}
    GROUP BY p.servicio
    ORDER BY total DESC
  `;

  const conn = await pool.getConnection();
  try {
    const [rows] = await conn.query(sql, args);
    return { rows };
  } finally {
    conn.release();
  }
}

module.exports = { 
  getCitasDetalle,
  getCitasPorEspecialidad // No olvides exportarla aquí
};