// src/bot/autenticacion.js
// Maneja documento, contacto, validación de identidad y vínculo del paciente.

const valid = require('../validaciones');
const interaccion = require('../../modules/interaccionPaciente');
const flujos = require('./menu');
const sesiones = require('../../modules/sesionesTelegram');
const { obtenerPacientePorDocumento, contarPersonasActivasPorCelular } = require('../../modules/citas');

function crearAutenticacion(deps) {
  const { tg, notificacionesRepo, logger = console } = deps;

  async function safe(fn, ...args) {
    try {
      if (notificacionesRepo && typeof fn === 'function') {
        await fn(...args);
      }
    } catch (e) {
      logger.warn('[TG][repo] no crítico:', e?.message || e);
    }
  }

  async function obtenerMapa(chatId) {
    try {
      if (typeof notificacionesRepo?.getChatMapByChatId === 'function') {
        return await notificacionesRepo.getChatMapByChatId(String(chatId));
      }
    } catch (e) {
      logger.warn('[TG][mapa] error:', e?.message || e);
    }
    return null;
  }

  async function guardarVinculo(chatId, msg, nro_documento = null) {
    await safe(notificacionesRepo?.upsertPacienteTelegram, {
      chat_id: String(chatId),
      username: msg.from?.username || '',
      first_name: nro_documento ? null : (msg.from?.first_name || ''),
      last_name: nro_documento ? null : (msg.from?.last_name || ''),
      nro_documento: nro_documento || undefined,
    });
  }

  async function registrarTexto(chatId, msg, texto) {
    await safe(notificacionesRepo?.registrarEntrante, {
      canal: 'TG',
      chat_id: String(chatId),
      texto,
      username: msg.from?.username || ''
    });
  }

  function dejarEsperandoNuevoDni(chatId) {
    valid.estadosConversacion[chatId] = {
      ...(valid.estadosConversacion[chatId] || {}),
      estado: valid.ESTADOS.ESPERANDO_DNI,
      timestamp: Date.now(),
      opcionesUsadas: [],
      agradecimientoRespondido: false,
      intentosDniInvalidos: 0,
      menuInvalidoAvisado: false,
    };
  }

  async function validarAccesoConDocumento(chatId, msg, documento) {
    try {
      await sesiones.guardarDocumento(chatId, documento);
      await guardarVinculo(chatId, msg, documento);

      const sesion = await sesiones.obtenerSesion(chatId);

      if (sesion?.telefono) {
        return await completarValidacionConContacto(chatId, msg);
      }

      const estadoTmp = valid.estadosConversacion[chatId] || {};
      const avisosValidarIdentidad = estadoTmp.avisosValidarIdentidad || 0;

      if (avisosValidarIdentidad < 2) {
        valid.estadosConversacion[chatId] = {
          ...estadoTmp,
          avisosValidarIdentidad: avisosValidarIdentidad + 1,
          timestamp: Date.now(),
        };

        await tg.sendText(
          chatId,
          '✅ Documento recibido.\n\n👇 Para continuar, presione el botón grande:\n\n📲 VALIDAR IDENTIDAD\n\nEstá ubicado debajo del campo donde escribe el mensaje.',
          {
            reply_markup: {
              keyboard: [[{ text: '📲 VALIDAR IDENTIDAD', request_contact: true }]],
              resize_keyboard: true,
              one_time_keyboard: true,
            },
          }
        );
      }

      return true;
    } catch (e) {
      logger.error('[TG][guardarDniTemporal] error:', e?.message || e);

      try {
        await tg.sendText(chatId, '❌ Ocurrió un problema al registrar su documento de identidad. Intente nuevamente.');
      } catch (errSend) {
        logger.error('[TG][guardarDniTemporal][sendText] error:', errSend?.message || errSend);
      }

      return false;
    }
  }

  async function completarValidacionConContacto(chatId, msg) {
    try {
      const sesion = await sesiones.obtenerSesion(chatId);

      if (!sesion?.nro_documento) {
        await tg.sendText(chatId, '🪪 Primero escriba su documento de identidad.');
        return false;
      }

      if (!sesion?.telefono) {
        await tg.sendText(chatId, '📱 Primero toque el botón "VALIDAR IDENTIDAD".');
        return false;
      }

      const t0 = Date.now();
      const paciente = await obtenerPacientePorDocumento(sesion.nro_documento);
      logger.info(`⏱️ [TG] consulta paciente: ${Date.now() - t0} ms`);

      if (!paciente) {
        await tg.sendText(
          chatId,
          '❌ No existe registro de este documento en los sistemas del hospital.\n\nAcérquese a admisión central para verificar o actualizar sus datos.\n\n🔒 La conversación se ha cerrado.',
          {
            reply_markup: {
              remove_keyboard: true,
            },
          }
        );

        await sesiones.cerrarSesion(chatId);

        valid.estadosConversacion[chatId] = {
          estado: 'BLOQUEADO_DOCUMENTO_NO_EXISTE',
          timestamp: Date.now(),
        };

        return false;
      }

      const telBot = sesiones.normalizarTelefono(sesion.telefono);
      const telHis = sesiones.normalizarTelefono(paciente.nro_cel);
      const dni = sesion.nro_documento;

      if (!telHis) {
        const estadoTmp = valid.estadosConversacion[chatId] || {};
        const intentosSinCelular = estadoTmp.intentosSinCelular || 0;

        // 👉 SEGUNDO INTENTO → cerrar todo
        if (intentosSinCelular >= 1) {
          await tg.sendText(
            chatId,
            `❌ El nro. de documento ${dni} no tiene un celular registrado en el sistema.\n\nAcérquese a admisión central para actualizar sus datos.\n\n🔒 La conversación se ha cerrado.`,
            {
              reply_markup: {
                remove_keyboard: true,
              },
            }
          );

          await sesiones.cerrarSesion(chatId);

          valid.estadosConversacion[chatId] = {
            estado: 'BLOQUEADO_SIN_CELULAR',
            timestamp: Date.now(),
          };

          return false;
        }

        // 👉 PRIMER INTENTO
        valid.estadosConversacion[chatId] = {
          estado: valid.ESTADOS.ESPERANDO_DNI,
          intentosSinCelular: 1,
          timestamp: Date.now(),
        };

        await tg.sendText(
          chatId,
          `❌ El nro. de documento ${dni} no tiene un celular registrado en el sistema.\n\nAcérquese a admisión central para actualizar sus datos.\n\nSi desea intentar con otro documento, escríbalo nuevamente.`,
          {
            reply_markup: {
              remove_keyboard: true,
            },
          }
        );

        return false;
      }

      if (telBot !== telHis) {
        await sesiones.cerrarSesion(chatId);
        dejarEsperandoNuevoDni(chatId);

        await tg.sendText(
          chatId,
          '❌ El DNI ingresado no coincide con el número desde el que está escribiendo.\n\nPor favor, escriba nuevamente su número de documento.'
        );
        return false;
      }

      await sesiones.validarSesion(chatId, {
        nro_documento: paciente.nro_documento || paciente.NRO_DOCUMENTO || sesion.nro_documento,
        cod_perso: paciente.cod_perso || paciente.CODPERSO,
        cod_tipod: paciente.cod_tipod || paciente.CODTIPOD
      });

      const total = await contarPersonasActivasPorCelular(paciente.nro_cel);

      if (total > 1) {
        valid.estadosConversacion[chatId] = {
          ...(valid.estadosConversacion[chatId] || {}),
          estado: valid.ESTADOS.ESPERANDO_ANIO_NACIMIENTO,
          pacientePendienteValidacion: paciente,
          timestamp: Date.now(),
        };

        await tg.sendText(
          chatId,
          '🔐 Este número está asociado a más de un paciente.\n\nPor seguridad, escriba el año de nacimiento del paciente. Ejemplo: 2022',
          {
            reply_markup: {
              remove_keyboard: true,
            },
          }
        );

        return false;
      }

      const nombresReales = [paciente.prinombr, paciente.segnombr].filter(Boolean).join(' ').trim();
      const apellidosReales = [paciente.apepater, paciente.apemater].filter(Boolean).join(' ').trim();

      await notificacionesRepo.upsertPacienteTelegram({
        chat_id: String(chatId),
        username: msg.from?.username || '',
        nro_documento: paciente.nro_documento || paciente.NRO_DOCUMENTO || sesion.nro_documento,
        cod_perso: paciente.cod_perso,
        cod_tipod: paciente.cod_tipod,
        first_name: nombresReales,
        last_name: apellidosReales
      });

     await tg.sendText(
  chatId,
  '✅ Identidad verificada correctamente.',
  { reply_markup: { remove_keyboard: true } }
);

const estadoTmp = valid.estadosConversacion[chatId] || {};
const intencion = estadoTmp.intencionPendiente;

if (intencion === 'citas') {
  delete valid.estadosConversacion[chatId]?.intencionPendiente;
  await flujos.flowCitas(tg, chatId);
  return true;
}

if (intencion === 'laboratorio') {
  delete valid.estadosConversacion[chatId]?.intencionPendiente;
  await flujos.flowLaboratorio(tg, chatId, logger);
  return true;
}

if (intencion === 'referencias') {
  delete valid.estadosConversacion[chatId]?.intencionPendiente;
  await flujos.flowReferencias(tg, chatId);
  return true;
}

await interaccion.manejarDNI(tg, chatId, sesion.nro_documento);

return true;
    } catch (e) {
      logger.error('[TG][completarValidacion] error:', e?.message || e);

      try {
        await tg.sendText(chatId, '❌ Ocurrió un problema al validar su identidad. Intente nuevamente.');
      } catch (errSend) {
        logger.error('[TG][completarValidacion][catch sendText] error:', errSend?.message || errSend);
      }

      return false;
    }
  }

  async function resolverDocumento(chatId) {
    const sesion = await sesiones.obtenerSesion(chatId);

    if (sesion?.validado === 1 && sesion?.nro_documento) {
      return String(sesion.nro_documento);
    }

    return null;
  }

  return {
    safe,
    obtenerMapa,
    guardarVinculo,
    registrarTexto,
    dejarEsperandoNuevoDni,
    validarAccesoConDocumento,
    completarValidacionConContacto,
    resolverDocumento,
  };
}

module.exports = crearAutenticacion;