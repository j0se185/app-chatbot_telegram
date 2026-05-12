const { getMysql } = require('../../config/db');
const { ensureTables, TB_ENVIO } = require('./tablasRepo');

async function registrarEnvioCita({
  canal = 'TG',
  chat_id,
  nro_documento = null,
  cod_perso = null,
  cod_tipod = null,
  coProgci,
  codEpicb,
  fecha_cita,
  hora_cita,
  servicio,
  mensaje,
  estado_envio
}) {
  try {
    await ensureTables();
    const my = await getMysql();

    const [sesionRows] = await my.execute(
      `SELECT cod_perso, cod_tipod, nro_documento
       FROM sesiones_telegram
       WHERE chat_id = ?
       LIMIT 1`,
      [String(chat_id)]
    );

    const sesion = sesionRows?.[0] || null;

    const docFinal = nro_documento || sesion?.nro_documento || null;
    const codPersoFinal = cod_perso || sesion?.cod_perso || null;
    const codTipodFinal = cod_tipod || sesion?.cod_tipod || null;

    await my.execute(
      `INSERT INTO \`${TB_ENVIO}\` (
        chat_id,
        nro_documento,
        cod_perso,
        cod_tipod,
        coProgci,
        codEpicb,
        fecha_cita,
        hora_cita,
        servicio,
        mensaje,
        estado_envio
      )
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [
        String(chat_id),
        docFinal ? String(docFinal) : null,
        codPersoFinal ? String(codPersoFinal) : null,
        codTipodFinal ? String(codTipodFinal) : null,
        coProgci || 0,
        codEpicb || 0,
        fecha_cita,
        hora_cita || null,
        servicio || null,
        mensaje || null,
        estado_envio || 'ENVIADO'
      ]
    );

    return 'OK';
  } catch (e) {
    const msg = String(e?.message || '');

    if (msg.includes('duplicate') || msg.includes('Duplicate entry') || msg.includes('ux_envio')) {
      return 'DUPLICADO';
    }

    console.error('[NOTIFICACIONES] error registrando envío:', e.message);
    return 'ERROR';
  }
}

async function wasReminderSent(coProgci) {
  await ensureTables();
  const my = await getMysql();

  const [rows] = await my.execute(
    `SELECT id
     FROM \`${TB_ENVIO}\`
     WHERE coProgci = ?
       AND estado_envio IN ('ENVIADO', 'ENTREGADO')
     LIMIT 1`,
    [Number(coProgci)]
  );

  return rows.length > 0;
}

async function markReminderSent({
  chat_id,
  nro_documento = null,
  cod_perso = null,
  cod_tipod = null,
  coProgci,
  codEpicb,
  fecha_cita,
  hora_cita,
  servicio,
  mensaje
}) {
  return registrarEnvioCita({
    canal: 'TG',
    chat_id,
    nro_documento,
    cod_perso,
    cod_tipod,
    coProgci,
    codEpicb,
    fecha_cita,
    hora_cita,
    servicio,
    mensaje,
    estado_envio: 'ENVIADO'
  });
}

module.exports = {
  registrarEnvioCita,
  wasReminderSent,
  markReminderSent,
};