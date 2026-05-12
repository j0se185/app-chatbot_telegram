// src/bot/flujos.js
// Maneja los flujos principales del menú:
// 1) citas
// 2) referencias
// 3) resultados de laboratorio

const path = require('path');
const valid = require('../validaciones');
const interaccion = require('../../modules/interaccionPaciente');
const sesiones = require('../../modules/sesionesTelegram');
const { consultarCitasFuturas } = require('../../modules/consultas');
const { consultarReferencias } = require('../../modules/referencias');

const {
  obtenerResultadosDetalladosLab,
  generarPdfResultadosLab,
  obtenerEstadoOrdenesLabPorDNI,
  obtenerResumenExamenesPorOrden
} = require('../../modules/labConsultas');

async function resolverDocumento(chatId) {
  const sesion = await sesiones.obtenerSesion(chatId);

  if (sesion?.validado === 1 && sesion?.nro_documento) {
    return String(sesion.nro_documento);
  }

  return null;
}

async function flowCitas(tg, chatId) {
  const sesionActual = await sesiones.obtenerSesion(chatId);

  if (!sesionActual || sesionActual.validado !== 1) {
    await tg.sendText(chatId, 'Por favor, envíe su documento de identidad.');

    valid.estadosConversacion[chatId] = {
      ...(valid.estadosConversacion[chatId] || {}),
      estado: valid.ESTADOS.ESPERANDO_DNI,
      timestamp: Date.now(),
      opcionesUsadas: valid.estadosConversacion[chatId]?.opcionesUsadas || [],
      agradecimientoRespondido: false,
      intentosDniInvalidos: 0,
    };

    return;
  }

  await tg.sendText(chatId, '⏳ Consultando sus citas...');

  const out = await consultarCitasFuturas({
    cod_perso: sesionActual.cod_perso,
    nro_documento: sesionActual.nro_documento,
  });

  if (Array.isArray(out)) {
    for (const parte of out) {
      await tg.sendText(chatId, parte);
    }
  } else {
    await tg.sendText(chatId, out);
  }

  valid.marcarOpcionUsada(chatId, 'citas_pendientes');

  valid.estadosConversacion[chatId] = {
    ...(valid.estadosConversacion[chatId] || {}),
    estado: valid.ESTADOS.POST_OPCION,
    timestamp: Date.now(),
  };

  await interaccion.preguntarSiNecesitaAlgoMas(tg, chatId);
}

async function flowReferencias(tg, chatId) {
  const documento = await resolverDocumento(chatId);

  if (!documento) {
    await tg.sendText(chatId, 'Por favor, envíe su documento de identidad para continuar.');

    valid.estadosConversacion[chatId] = {
      ...(valid.estadosConversacion[chatId] || {}),
      estado: valid.ESTADOS.ESPERANDO_DNI,
      timestamp: Date.now(),
      opcionesUsadas: valid.estadosConversacion[chatId]?.opcionesUsadas || [],
      agradecimientoRespondido: false,
      intentosDniInvalidos: 0,
    };

    return;
  }

  await tg.sendText(chatId, '⏳ Consultando referencias...');

  const out = await consultarReferencias(documento);
  await tg.sendText(chatId, out);

  valid.marcarOpcionUsada(chatId, 'estado_referencias');

  valid.estadosConversacion[chatId] = {
    ...(valid.estadosConversacion[chatId] || {}),
    estado: valid.ESTADOS.POST_OPCION,
    timestamp: Date.now(),
  };

  await interaccion.preguntarSiNecesitaAlgoMas(tg, chatId);
}

function formatearFechaOrden(fecha) {
  try {
    const d = new Date(fecha);
    if (Number.isNaN(d.getTime())) return String(fecha || '');

    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();

    return `${dd}/${mm}/${yyyy}`;
  } catch {
    return String(fecha || '');
  }
}

// reservado: flujo anterior para enviar PDF de resultados.
// no borrar. si a futuro se desea volver a entregar PDF,
// flowLaboratorio puede volver a llamar a enviarPdfLaboratorio().

async function enviarPdfLaboratorio(tg, chatId, orden, logger = console) {
  const documento = await resolverDocumento(chatId);
  const sesion = valid.estadosConversacion[chatId] || {};
  const nombre = sesion.nombre || 'Paciente';

  const codOrden = String(orden?.o_numero || '').trim();

  if (!documento || !codOrden) {
    await tg.sendText(chatId, 'No se pudo identificar la orden seleccionada.');
    return;
  }

  await tg.sendText(chatId, `⏳ Generando reporte de la orden ${codOrden}...`);

  try {
    const resultados = await obtenerResultadosDetalladosLab(documento, codOrden);

    if (!Array.isArray(resultados) || resultados.length === 0) {
      await tg.sendText(chatId, '🚫 No se encontraron resultados para esa orden.');

      valid.estadosConversacion[chatId] = {
        ...(valid.estadosConversacion[chatId] || {}),
        estado: valid.ESTADOS.POST_OPCION,
        timestamp: Date.now(),
      };

      await interaccion.preguntarSiNecesitaAlgoMas(tg, chatId);
      return;
    }

    const infoPaciente = {
      nombreCompleto: nombre,
      dni: documento,
      historia: sesion.historia || 'N/A',
      nroSigeho: orden.o_num_comprobante || 'N/A',
      sexo: resultados[0].SEXO || 'N/A',
      edad: resultados[0].EDAD || 'N/A',
      medico: resultados[0].MEDICO || 'N/A',
      especialidad: resultados[0].ESPECIALIDAD || 'N/A',
      servicio: resultados[0].SERVICIO || 'N/A',
    };

    const pdfPath = await generarPdfResultadosLab(resultados, infoPaciente);

    await tg.sendFile(
      chatId,
      pdfPath,
      path.basename(pdfPath),
      `📄 Resultados de laboratorio\nOrden: ${codOrden}`
    );

    valid.marcarOpcionUsada(chatId, 'resultados_laboratorio');

    delete valid.estadosConversacion[chatId]?.pendingOrderSelection;

    valid.estadosConversacion[chatId] = {
      ...(valid.estadosConversacion[chatId] || {}),
      estado: valid.ESTADOS.POST_OPCION,
      timestamp: Date.now(),
    };

    await interaccion.preguntarSiNecesitaAlgoMas(tg, chatId);
  } catch (e) {
    logger.error('[TG][lab] error generando pdf:', e?.message || e);

    await tg.sendText(chatId, '❌ Ocurrió un error al generar sus resultados de laboratorio.');

    delete valid.estadosConversacion[chatId]?.pendingOrderSelection;

    valid.estadosConversacion[chatId] = {
      ...(valid.estadosConversacion[chatId] || {}),
      estado: valid.ESTADOS.POST_OPCION,
      timestamp: Date.now(),
    };

    await interaccion.preguntarSiNecesitaAlgoMas(tg, chatId);
  }
}

async function flowLaboratorio(tg, chatId, logger = console) {
  const documento = await resolverDocumento(chatId);

  if (!documento) {
    await tg.sendText(chatId, 'Por favor, envíe documento de identidad para continuar.');

    valid.estadosConversacion[chatId] = {
      ...(valid.estadosConversacion[chatId] || {}),
      estado: valid.ESTADOS.ESPERANDO_DNI,
      timestamp: Date.now(),
      opcionesUsadas: valid.estadosConversacion[chatId]?.opcionesUsadas || [],
      agradecimientoRespondido: false,
      intentosDniInvalidos: 0,
    };

    return;
  }

  await tg.sendText(chatId, '⏳ Consultando estado de resultados de laboratorio...');

  try {
    const ordenes = await obtenerEstadoOrdenesLabPorDNI(documento);

    if (!Array.isArray(ordenes) || ordenes.length === 0) {
      await tg.sendText(
        chatId,
        '🚫 Usted no cuenta con órdenes de laboratorio registradas en el sistema.'
      );

      valid.estadosConversacion[chatId] = {
        ...(valid.estadosConversacion[chatId] || {}),
        estado: valid.ESTADOS.POST_OPCION,
        timestamp: Date.now(),
      };

      await interaccion.preguntarSiNecesitaAlgoMas(tg, chatId);
      return;
    }

 const tieneResultados = Number(ordenes[0]?.orden_completa) === 1;

const orden = ordenes[0] || {};

const numeroOrden = String(orden.o_numero || '').trim() || 'N/A';
const historia = String(orden.historia || '').trim() || 'N/A';
const especialidad = String(orden.especialidad || '').trim() || 'N/A';
const servicio = String(orden.servicio || '').trim() || 'N/A';
const fechaGeneracion = formatearFechaOrden(orden.o_fecha) || 'N/A';
const estadoLab = tieneResultados ? 'TERMINADO' : 'EN PROCESO';

let examenes = [];
let terminados = [];
let pendientes = [];

if (!tieneResultados) {
  examenes = await obtenerResumenExamenesPorOrden(documento, numeroOrden);
  terminados = examenes.filter(e => Number(e.terminado) === 1);
  pendientes = examenes.filter(e => Number(e.terminado) !== 1);
}

let msg = '';

if (tieneResultados) {
  msg =
    `✅ <b>Usted cuenta con resultados de laboratorio.</b>\n\n` +
    `Estado: <b>${estadoLab}</b>\n` +
    `N° Orden: <b>${numeroOrden}</b>\n` +
    `Historia: <b>${historia}</b>\n` +
    `Especialidad: <b>${especialidad}</b>\n` +
    `Servicio: <b>${servicio}</b>\n` +
    `Fecha de generación: <b>${fechaGeneracion}</b>\n\n` +
    `Por favor, acérquese a laboratorio/desglose para solicitar su resultado.`;
} else {
  const total = examenes.length;
  const totalTerminados = terminados.length;
  const totalPendientes = pendientes.length;
  const porcentaje = total > 0 ? Math.round((totalTerminados / total) * 100) : 0;

  msg =
    `⏳ <b>Usted aún no cuenta con todos sus resultados de laboratorio.</b>\n\n` +
    `Estado: <b>${estadoLab}</b>\n` +
    `N° Orden: <b>${numeroOrden}</b>\n` +
    `Historia: <b>${historia}</b>\n` +
    `Especialidad: <b>${especialidad}</b>\n` +
    `Servicio: <b>${servicio}</b>\n` +
    `Fecha de generación: <b>${fechaGeneracion}</b>\n\n`;

  if (total > 0) {
    msg +=
      `<b>Progreso de resultados:</b>\n` +
      `- ${totalTerminados} de ${total} exámenes completados (${porcentaje}%)\n` +
      `- ${totalPendientes} exámenes pendientes\n`;

    if (totalPendientes > 0 && totalPendientes <= 3) {
      msg += `\n<b>Exámenes pendientes:</b>\n`;
      pendientes.forEach(e => {
        msg += `- ${e.examen} (${e.estado})\n`;
      });
    } else if (totalTerminados > 0 && totalTerminados <= 3) {
      msg += `\n<b>Resultados listos:</b>\n`;
      terminados.forEach(e => {
        msg += `- ${e.examen}\n`;
      });
    } else {
      msg += `\nAún hay varios exámenes en proceso.\n`;
    }

    msg += `\nAlgunos exámenes pueden demorar por disponibilidad de reactivos.`;
  }
}

    await tg.sendText(chatId, msg);

    valid.marcarOpcionUsada(chatId, 'resultados_laboratorio');

    delete valid.estadosConversacion[chatId]?.pendingOrderSelection;

    valid.estadosConversacion[chatId] = {
      ...(valid.estadosConversacion[chatId] || {}),
      estado: valid.ESTADOS.POST_OPCION,
      timestamp: Date.now(),
    };

    await interaccion.preguntarSiNecesitaAlgoMas(tg, chatId);
  } catch (e) {
    logger.error('[TG][lab] error consultando estado de laboratorio:', e?.message || e);

    await tg.sendText(chatId, '❌ Ocurrió un error al consultar sus resultados de laboratorio.');

    valid.estadosConversacion[chatId] = {
      ...(valid.estadosConversacion[chatId] || {}),
      estado: valid.ESTADOS.POST_OPCION,
      timestamp: Date.now(),
    };

    await interaccion.preguntarSiNecesitaAlgoMas(tg, chatId);
  }
}

module.exports = {
  resolverDocumento,
  flowCitas,
  flowReferencias,
  flowLaboratorio,
  enviarPdfLaboratorio,
};