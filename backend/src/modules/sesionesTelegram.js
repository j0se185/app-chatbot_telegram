const pool = require('./mysqlPool');
const SESSION_TTL_MINUTES = Number(process.env.SESSION_TTL_MINUTES || 10080);

async function obtenerSesionVigente(chatId) {
  const sesion = await obtenerSesion(chatId);

  if (!sesion) return null;

  // Si ya no está validado, NO debe seguir diciendo expirada
  if (Number(sesion.validado) !== 1) {
    return sesion;
  }

  if (!sesion.fecha_validacion) {
    await expirarSesion(chatId);

    return {
      ...sesion,
      expirada: true,
    };
  }

  const [rows] = await pool.query(
    `
    SELECT 
      TIMESTAMPDIFF(MINUTE, fecha_validacion, NOW()) AS minutos
    FROM sesiones_telegram
    WHERE chat_id = ?
    LIMIT 1
    `,
    [chatId]
  );

  const minutos = rows[0]?.minutos ?? 999999;

  if (minutos >= SESSION_TTL_MINUTES) {
    await expirarSesion(chatId);

    return {
      ...sesion,
      expirada: true,
    };
  }

  return sesion;
}

// buscar sesión válida
async function obtenerSesion(chatId) {
  const [rows] = await pool.query(
    'SELECT * FROM sesiones_telegram WHERE chat_id = ? LIMIT 1',
    [chatId]
  );
  return rows[0] || null;
}

// guardar teléfono temporal
async function guardarTelefono(chatId, telefono) {
  await pool.query(`
    INSERT INTO sesiones_telegram (chat_id, telefono, validado)
    VALUES (?, ?, 0)
    ON DUPLICATE KEY UPDATE telefono = VALUES(telefono)
  `, [chatId, telefono]);
}

// completar validación con documento/cod_perso
async function validarSesion(chatId, datos) {
  const nroDocumento =
    typeof datos === 'object'
      ? (datos.nro_documento || datos.NRO_DOCUMENTO || datos.DNI_PACIENTE)
      : datos;

  const codPerso =
    typeof datos === 'object'
      ? (datos.cod_perso || datos.CODPERSO)
      : null;

  const codTipod =
    typeof datos === 'object'
      ? (datos.cod_tipod || datos.CODTIPOD)
      : null;

  await pool.query(`
    UPDATE sesiones_telegram
    SET 
      nro_documento = ?,
      cod_perso = ?,
      cod_tipod = ?,
      validado = 1,
      fecha_validacion = NOW()
    WHERE chat_id = ?
  `, [
    nroDocumento,
    codPerso,
    codTipod,
    chatId
  ]);
}

// guardar documento temporal antes de validar contacto
async function guardarDocumento(chatId, documento) {
  await pool.query(`
    INSERT INTO sesiones_telegram (chat_id, nro_documento, validado)
    VALUES (?, ?, 0)
    ON DUPLICATE KEY UPDATE 
      nro_documento = VALUES(nro_documento),
      validado = 0
  `, [chatId, documento]);
}

async function limpiarDocumento(chatId) {
  await pool.query(
    'UPDATE sesiones_telegram SET nro_documento = NULL, validado = 0 WHERE chat_id = ?',
    [chatId]
  );
}

async function cerrarSesion(chatId) {
  await pool.query(
    'DELETE FROM sesiones_telegram WHERE chat_id = ?',
    [chatId]
  );
}

async function actualizarInteraccion(chatId) {
  await pool.query(
    'UPDATE sesiones_telegram SET ultima_interaccion = NOW() WHERE chat_id = ?',
    [chatId]
  );
}

async function obtenerPacientePorChatId(chatId) {
  const [rows] = await pool.query(
    `
    SELECT first_name, last_name, nro_documento, cod_perso, cod_tipod
    FROM pacientes
    WHERE chat_id = ?
      AND first_name IS NOT NULL
      AND first_name <> ''
    ORDER BY id DESC
    LIMIT 1
    `,
    [chatId]
  );

  return rows[0] || null;
}

async function expirarSesion(chatId) {
  await pool.query(`
    UPDATE sesiones_telegram
    SET 
      fecha_validacion = NULL,
      validado = 0,
      telefono = NULL,
      nro_documento = NULL,
      cod_perso = NULL,
      cod_tipod = NULL,
      ultima_interaccion = NOW()
    WHERE chat_id = ?
  `, [chatId]);
}

async function cerrarConversacion(chatId) {
  await pool.query(`
    UPDATE sesiones_telegram
    SET ultima_interaccion = NOW()
    WHERE chat_id = ?
  `, [chatId]);
}

function normalizarTelefono(t) {
  if (!t) return '';
  let x = String(t).replace(/\D+/g, '');

  if (x.startsWith('51')) x = x.slice(-9);
  if (x.length > 9) x = x.slice(-9);

  return x;
}

module.exports = {
  obtenerSesion,
  guardarTelefono,
  guardarDocumento,
  limpiarDocumento,
  validarSesion,
  cerrarSesion,
  cerrarConversacion,
  actualizarInteraccion,
  normalizarTelefono,
  obtenerPacientePorChatId,
  obtenerSesionVigente,
  expirarSesion,
};