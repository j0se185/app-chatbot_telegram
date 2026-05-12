// src/modules/citasMensajes.js
// Plantillas de mensajes para Telegram:
// - Recordatorio de cita
// - Pregunta de confirmación
// - Botones SI / NO

const { formatearFecha, formatearHora } = require('./citas');

function textoSeguro(valor, fallback = 'N/D') {
  const txt = String(valor ?? '').trim();
  return txt || fallback;
}

function buildConfirmData(codPerso, coProgci, codEpicb, nroPeriodo, resp) {
  return `confirm:${codPerso}:${coProgci}:${codEpicb}:${nroPeriodo}:${resp}`;
}

function obtenerIconoSeguro(seguro) {
  const s = String(seguro || '').trim().toUpperCase();

  if (s === 'SIS') return '🔵';
  if (s === 'PRIVADO') return '🟢';
  if (s === 'PAGANTE') return '🟡';
  if (s === 'TRABAJADOR') return '🟠';
  if (s === 'SOAT') return '🔴';
  if (s === 'SALUDPOL') return '🟣';
  if (s === 'SIS INDEPENDIENTE') return '🔷';
  if (s === 'SIS EMPRENDEDOR') return '🔹';
  if (s === 'SIS MICROEMPRESAS') return '🔸';

  return '⚪';
}

function construirMensajeConsulta(c) {
  const codigo = textoSeguro(c.coProgci);
  const historia = String(c.historia || '').trim();
  const paciente = textoSeguro(c.paciente, 'Paciente');
  const documento = textoSeguro(c.nro_documento);
  const especialidad = textoSeguro(c.servicio);
  const actividad = textoSeguro(c.actividad, 'CONSULTA EXTERNA');
  const medico = textoSeguro(c.medico);
  const seguro = String(c.seguro || '').trim();
  const fecha = formatearFecha(c.fecha_cita);
  const hora = formatearHora(c.hora_cita);

  return [
    `📅 <b>RECORDATORIO DE CITA MÉDICA</b> 📅`,
    ``,
    `<b>COD CITA:</b> ${codigo}`,
  historia ? `📋 <b>HISTORIA:</b> ${historia}` : null,
    `🧑 <b>PACIENTE:</b> ${paciente}`,
    `🪪 <b>DOC. IDENTIDAD:</b> ${documento}`,
    `---------`,
    `🩺 <b>ESPECIALIDAD:</b> ${especialidad}`,
    `🏷️ <b>ACTIVIDAD:</b> ${actividad}`,
    `👨‍⚕️ <b>MÉDICO:</b> ${medico}`,
   seguro ? `${obtenerIconoSeguro(seguro)} <b>SEGURO:</b> ${seguro}` : null,
    `--------`,
    `<b>CITA PROGRAMADA</b>`,
    `⏰ <b>HORA:</b> ${hora}     📅 <b>FECHA:</b> ${fecha}`,
    ``,
    `• Por favor, acudir 45 minutos antes a su cita.`,
  ].filter(Boolean).join('\n');
}

function construirMensajeTeleconsulta(c) {
  const codigo = textoSeguro(c.coProgci);
 const historia = String(c.historia || '').trim();
  const paciente = textoSeguro(c.paciente, 'Paciente');
  const documento = textoSeguro(c.nro_documento);
  const especialidad = textoSeguro(c.servicio);
  const actividad = textoSeguro(c.actividad, 'TELECONSULTA');
  const medico = textoSeguro(c.medico);
 const seguro = String(c.seguro || '').trim();
  const fecha = formatearFecha(c.fecha_cita);
  const hora = formatearHora(c.hora_cita);
  const turno = textoSeguro(c.turno, '—');

  return [
    `📅 <b>RECORDATORIO DE CITA MÉDICA</b> 📅`,
    ``,
    `<b>COD CITA:</b> ${codigo}`,
 historia ? `📋 <b>HISTORIA:</b> ${historia}` : null,
    `🧑 <b>PACIENTE:</b> ${paciente}`,
   `🪪 <b>DOC. IDENTIDAD:</b> ${documento}`,
    `---------`,
    `🩺 <b>ESPECIALIDAD:</b> ${especialidad}`,
    `🏷️ <b>ACTIVIDAD:</b> ${actividad}`,
    `👨‍⚕️ <b>MÉDICO:</b> ${medico}`,
   seguro ? `${obtenerIconoSeguro(seguro)} <b>SEGURO:</b> ${seguro}` : null,
    `--------`,
    `<b>CITA PROGRAMADA</b>`,
    `⏰ <b>HORA:</b> ${hora}     📅 <b>FECHA:</b> ${fecha}`,
    `⏰ <b>TURNO:</b> ${turno}`,
    ``,
    `• La hora de la cita es referencial.`,
    `• Por favor, estar al pendiente de la llamada telefónica.`,
  ].join('\n');
}

function construirMensajeRecordatorio(c) {
  const codActiv = String(c?.codActiv || '').trim().padStart(6, '0');

  if (codActiv === '000055') {
    return construirMensajeTeleconsulta(c);
  }

  return construirMensajeConsulta(c);
}

function construirMensajeConfirmacion(c) {
  const codigo = textoSeguro(c.coProgci);
  const especialidad = textoSeguro(c.servicio);
  const fecha = formatearFecha(c.fecha_cita);
  const hora = formatearHora(c.hora_cita);

  return [
    `<b>Código de Cita: ${codigo}</b>`,
    ``,
    `¿Podría confirmar su asistencia para la cita de <b>${especialidad}</b>`,
    `el <b>${fecha}</b> a las <b>${hora}</b>?`,
 ].filter(Boolean).join('\n');
}

function construirBotonesConfirmacion(c) {
  return [[
    {
      text: '✅ Confirmar asistencia',
    callback_data: buildConfirmData(c.cod_perso, c.coProgci, c.codEpicb, c.nroPeriodo, 'SI'),
    },
    {
      text: '❌ No asistiré',
     callback_data: buildConfirmData(c.cod_perso, c.coProgci, c.codEpicb, c.nroPeriodo, 'NO'),
    },
  ]];
}

module.exports = {
  construirMensajeRecordatorio,
  construirMensajeConfirmacion,
  construirBotonesConfirmacion,
};