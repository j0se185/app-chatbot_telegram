const { getMysql } = require('../../config/db');

async function existePendienteActivo(chatId) {
  try {
    const my = await getMysql();

    const [rows] = await my.execute(`
      SELECT 1
      FROM pendientes
      WHERE chat_id = ?
        AND estado = 'P'
      LIMIT 1
    `, [String(chatId)]);

    return rows.length > 0;
  } catch (e) {
    console.error('[PENDIENTES] error validando pendiente activa:', e.message);
    return false;
  }
}

async function crearPendiente({
  codCita,
  chatId,
  nro_documento = null,
  cod_perso = null,
  cod_tipod = null,
  fecha_cita,
  hora_cita,
  servicio,
  codEpicb,
  medico = null,
  especialidad = null,
  nro_cel = null,
  actividad = null
}) {
  try {
    const my = await getMysql();

    const [sesionRows] = await my.execute(
      `SELECT cod_perso, cod_tipod, nro_documento
       FROM sesiones_telegram
       WHERE chat_id = ?
       LIMIT 1`,
      [String(chatId)]
    );

    const sesion = sesionRows?.[0] || null;

    const docFinal = nro_documento || sesion?.nro_documento || null;
    const codPersoFinal = cod_perso || sesion?.cod_perso || null;
    const codTipodFinal = cod_tipod || sesion?.cod_tipod || null;

    await my.execute(`
      INSERT INTO pendientes (
        cod_cita,
        chat_id,
        nro_documento,
        cod_perso,
        cod_tipod,
        fecha_cita,
        hora_cita,
        servicio,
        codEpicb,
        medico,
        especialidad,
        nro_cel,
        actividad,
        estado,
        fecha_envio
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'P', NOW())
    `, [
      codCita,
      chatId,
      docFinal,
      codPersoFinal,
      codTipodFinal,
      fecha_cita,
      hora_cita,
      servicio,
      codEpicb,
      medico,
      especialidad,
      nro_cel,
      actividad
    ]);

  } catch (e) {
    console.error('[PENDIENTES] error creando:', e.message);
  }
}

async function crearPendienteError({
  codCita,
  chatId,
  nro_documento = null,
  cod_perso = null,
  cod_tipod = null,
  fecha_cita,
  hora_cita,
  servicio,
  codEpicb,
  medico = null,
  especialidad = null,
  nro_cel = null,
  actividad = null,
  error_detalle = null
}) {
  const my = await getMysql();

  const [sesionRows] = await my.execute(
    `SELECT cod_perso, cod_tipod, nro_documento
     FROM sesiones_telegram
     WHERE chat_id = ?
     LIMIT 1`,
    [String(chatId)]
  );

  const sesion = sesionRows?.[0] || null;

  const docFinal = nro_documento || sesion?.nro_documento || null;
  const codPersoFinal = cod_perso || sesion?.cod_perso || null;
  const codTipodFinal = cod_tipod || sesion?.cod_tipod || null;

  const [result] = await my.execute(`
    INSERT INTO pendientes (
      cod_cita,
      chat_id,
      nro_documento,
      cod_perso,
      cod_tipod,
      fecha_cita,
      hora_cita,
      servicio,
      codEpicb,
      medico,
      especialidad,
      nro_cel,
      actividad,
      estado,
      respuesta,
      fecha_envio,
      fecha_cierre,
      error_detalle
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'E', NULL, NOW(), NOW(), ?)
  `, [
    String(codCita),
    String(chatId),
    docFinal,
    codPersoFinal,
    codTipodFinal,
    fecha_cita || null,
    hora_cita || null,
    servicio || null,
    codEpicb || null,
    medico,
    especialidad,
    nro_cel,
    actividad,
    error_detalle
  ]);

  console.log('[PENDIENTES] crearPendienteError result:', result);

  return result;
}

async function cerrarPendienteNoContesto(codCita) {
  const my = await getMysql();

  await my.execute(`
    UPDATE pendientes
    SET estado = 'C',
        respuesta = NULL,
        fecha_cierre = NOW()
    WHERE cod_cita = ?
      AND estado = 'P'
  `, [codCita]);
}

async function obtenerPendientesVencidos(timeoutMs) {
  const my = await getMysql();

  const timeoutSec = Math.floor(Number(timeoutMs) / 1000);

  const [rows] = await my.execute(`
    SELECT *
    FROM pendientes
    WHERE estado = 'P'
      AND TIMESTAMPDIFF(SECOND, fecha_envio, NOW()) >= ?
  `, [timeoutSec]);

  return rows;
}

async function obtenerPendientePorCodCita(codCita, chatId = null) {
  const my = await getMysql();

  let sqlText = `
    SELECT *
    FROM pendientes
    WHERE cod_cita = ?
      AND estado = 'P'
  `;
  const params = [String(codCita)];

  if (chatId != null) {
    sqlText += ` AND chat_id = ?`;
    params.push(String(chatId));
  }

  sqlText += `
    ORDER BY id DESC
    LIMIT 1
  `;

  const [rows] = await my.execute(sqlText, params);
  return rows?.[0] || null;
}

async function cerrarPendienteRespuesta({ codCita, chatId, respuesta }) {
  try {
    const my = await getMysql();

    await my.execute(`
      UPDATE pendientes
      SET estado = 'C',
          respuesta = ?,
          fecha_cierre = NOW()
      WHERE cod_cita = ?
        AND chat_id = ?
        AND estado = 'P'
    `, [
      respuesta === 'SI' ? 'SI' : 'NO',
      String(codCita),
      String(chatId)
    ]);

  } catch (e) {
    console.error('[PENDIENTES] error cerrando respuesta:', e.message);
  }
}

module.exports = {
  existePendienteActivo,
  crearPendiente,
  crearPendienteError,
  cerrarPendienteNoContesto,
  obtenerPendientesVencidos,
  obtenerPendientePorCodCita,
  cerrarPendienteRespuesta,
};