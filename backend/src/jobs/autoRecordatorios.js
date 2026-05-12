// src/jobs/autoRecordatorios.js
require('dotenv').config();

const { obtenerCitasCacheProximas } = require('../modules/citasCache');
const {
  construirMensajeRecordatorio,
  construirMensajeConfirmacion,
  construirBotonesConfirmacion,
} = require('../modules/citasMensajes');
const repo = require('../modules/notificacionesRepo');
const valid = require('../bot/validaciones');

const INTERVAL_MS = Number(process.env.SCAN_INTERVAL_MS || 120000);
const HORIZON_HOURS = Number(process.env.RECORDATORIO_HOURS || 24);
const MIN_HOURS = Number(process.env.RECORDATORIO_MIN_HOURS ?? 47);
const MAX_HOURS = Number(process.env.RECORDATORIO_MAX_HOURS ?? 49);
const CONFIRM_DELAY_MS = Number(process.env.TG_CONFIRM_DELAY_MS || 60000);
const BLOQUEO_POST_VALIDACION_SEG = Number(process.env.TG_BLOQUEO_POST_VALIDACION_SEG || 180);

const sentCodes = new Set();

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function tick(tgAdapter, logger = console) {
  try {
    const citas = await obtenerCitasCacheProximas({ horas: HORIZON_HOURS });

    if (!Array.isArray(citas)) {
      logger.warn('[AUTO-RECORDATORIOS] obtenerCitasCacheProximas no devolvió un arreglo.');
      return;
    }

    if (citas.length > 0 && process.env.DEBUG_AUTO === 'true') {
      logger.info(`[CITAS] próximas (${HORIZON_HOURS}h): ${citas.length}`);
    }

    if (!citas.length) return;

    const chatsProcesadosEnEsteCiclo = new Set();

    for (const c of citas) {
  let chatMap = null;

  // PRODUCCIÓN:
  // Calcula cuántas horas faltan para la cita.
  // Solo se enviará el recordatorio cuando falten aprox. 48 horas.
  // Se usa una ventana de 47 a 49 horas porque el job corre cada cierto intervalo
  // y no siempre caerá exactamente en la hora 48.
  const ahora = new Date();

  const fechaCita = new Date(
    `${String(c.fecha_cita).split('T')[0]}T${String(c.hora_cita || '00:00').slice(0, 5)}:00`
  );

  const diffHoras = (fechaCita - ahora) / (1000 * 60 * 60);

 if (diffHoras < MIN_HOURS || diffHoras > MAX_HOURS) {
  continue;
}

  try {
    chatMap = await repo.getSesionValidadaByCodPerso?.(c.cod_perso);
  } catch {}

      
      

      try {
        chatMap = await repo.getSesionValidadaByCodPerso?.(c.cod_perso);
      } catch {}

      if (!chatMap?.chat_id) continue;
      if (Number(chatMap.validado) !== 1) continue;

      const chatId = String(chatMap.chat_id);
      const cod = String(c.coProgci || '').trim();

      if (!cod) continue;

      if (sentCodes.has(cod)) continue;

      try {
        const yaFue = await repo.wasReminderSent?.(cod);
        if (yaFue) {
          sentCodes.add(cod);
          continue;
        }
      } catch (e) {
        logger.warn('[AUTO-RECORDATORIOS] no se pudo validar duplicado MySQL:', e?.message || e);
      }

      const estadoConversacion = valid.estadosConversacion?.[chatId]?.estado;

      if (
        estadoConversacion === valid.ESTADOS.MENU_PRINCIPAL ||
        estadoConversacion === valid.ESTADOS.POST_OPCION ||
        estadoConversacion === valid.ESTADOS.ESPERANDO_CIERRE ||
        estadoConversacion === valid.ESTADOS.ESPERANDO_SELECCION_ORDEN
      ) {
        logger.info(
          '[AUTO-RECORDATORIOS] chat en flujo activo, se omite envío -> chat',
          chatId,
          'estado:',
          estadoConversacion,
          'coProgci',
          c.coProgci
        );
        continue;
      }

      const recienValidado = await repo.chatRecienValidado?.(
        chatId,
        BLOQUEO_POST_VALIDACION_SEG
      );

      if (recienValidado) {
        logger.info(
          '[AUTO-RECORDATORIOS] chat recién validado, se omite envío por UX -> chat',
          chatId,
        'nro_documento',
c.nro_documento,
          'coProgci',
          c.coProgci
        );
        continue;
      }

      if (chatsProcesadosEnEsteCiclo.has(chatId)) {
        logger.info(
          '[AUTO-RECORDATORIOS] este chat ya recibió una cita en este ciclo, se omite coProgci',
          c.coProgci
        );
        continue;
      }

      const existePendiente = await repo.existePendienteActivo?.(chatId);

      if (existePendiente) {
        logger.info(
          '[PENDIENTES] chat con pendiente activa, se bloquea nueva cita -> chat',
          chatId,
          'coProgci',
          c.coProgci
        );
        continue;
      }

      const mensajeRecordatorio = construirMensajeRecordatorio(c);
      const mensajeConfirmacion = construirMensajeConfirmacion(c);
      const rows = construirBotonesConfirmacion(c);

      try {
        sentCodes.add(cod);

        await tgAdapter.sendText(chatId, mensajeRecordatorio);

        logger.info(
          '[AUTO-RECORDATORIOS] recordatorio enviado -> chat',
          chatId,
         'nro_documento',
c.nro_documento,
          'coProgci',
          c.coProgci
        );

        await sleep(CONFIRM_DELAY_MS);

        await tgAdapter.sendButtons(chatId, mensajeConfirmacion, rows);

    logger.info(
  '[AUTO-RECORDATORIOS] confirmación enviada -> chat',
  chatId,
  'nro_documento',
  c.nro_documento,
  'coProgci',
  c.coProgci
);

        await repo.crearPendiente?.({
          codCita: c.coProgci,
          chatId,
      
nro_documento: c.nro_documento || null,
          cod_perso: c.cod_perso || null,
          cod_tipod: c.cod_tipod || null,
          fecha_cita: c.fecha_cita,
          hora_cita: c.hora_cita,
          servicio: c.servicio,
          codEpicb: c.codEpicb ? String(c.codEpicb).padStart(7, '0') : null,
          medico: c.medico,
          especialidad: c.servicio,
          nro_cel: c.nro_cel || chatMap.phone || null,
          actividad: c.actividad
        });

        logger.info('[PENDIENTES] creado -> chat', chatId, 'coProgci', c.coProgci);

        chatsProcesadosEnEsteCiclo.add(chatId);

        try {
          const axios = require('axios');
          const urlDashboard =
  process.env.DASHBOARD_NOTIFY_URL || 'http://dashboard:3000/api/internal/nueva-cita';
  //para windows//process.env.DASHBOARD_NOTIFY_URL=http://localhost:3000/api/internal/nueva-cita

          const fechaLimpia = c.fecha_cita instanceof Date
            ? c.fecha_cita.toISOString().split('T')[0]
            : String(c.fecha_cita || '').split('T')[0];

          const horaLimpia = String(c.hora_cita || '').slice(0, 5);

          await axios.post(urlDashboard, {
            cod_cita: String(c.coProgci),
            fecha_cita: fechaLimpia,
            hora_cita: horaLimpia,
            especialidad: c.servicio || 'GENERAL',
            actividad: c.actividad || 'CONSULTA',
            medico: c.medico || 'MÉDICO',
            paciente: c.paciente || 'Paciente Nuevo',
          
nro_documento: c.nro_documento || '-',
            nro_cel: c.nro_cel || chatMap?.phone || '-',
            detalle_entrega: 'ENVIADO',
            fecha_envio: new Date().toISOString().replace('T', ' ').split('.')[0],
            respuesta: 'PENDIENTE'
          });
        } catch (errAxios) {
          logger.warn('[DASHBOARD-NOTIFY] No se pudo avisar al dashboard:', errAxios.message);
        }

        try {
          await repo.markReminderSent?.({
            chat_id: chatId,
         
nro_documento: c.nro_documento || null,
            cod_perso: c.cod_perso || null,
            cod_tipod: c.cod_tipod || null,
            coProgci: c.coProgci,
            codEpicb: c.codEpicb || 0,
            fecha_cita: c.fecha_cita,
            hora_cita: c.hora_cita || null,
            servicio: c.servicio || null,
            mensaje: `${mensajeRecordatorio}\n\n---\n\n${mensajeConfirmacion}`
          });
        } catch (e) {
          logger.warn('[AUTO-RECORDATORIOS] no se pudo marcar ENVIADO en MySQL:', e?.message || e);
        }

      } catch (e) {
        sentCodes.delete(cod);

        const errorMsg = String(e?.message || e || 'Error desconocido');
        logger.error('[AUTO-RECORDATORIOS] fallo envío -> chat', chatId, errorMsg);

        try {
          const r = await repo.crearPendienteError?.({
            codCita: c.coProgci,
            chatId,
           
nro_documento: c.nro_documento || null,
            cod_perso: c.cod_perso || null,
            cod_tipod: c.cod_tipod || null,
            fecha_cita: c.fecha_cita,
            hora_cita: c.hora_cita,
            servicio: c.servicio,
            codEpicb: c.codEpicb ? String(c.codEpicb).padStart(7, '0') : null,
            medico: c.medico,
            especialidad: c.servicio,
            nro_cel: c.nro_cel || chatMap.phone || null,
            actividad: c.actividad || null,
            error_detalle: errorMsg
          });

          logger.warn(
            '[PENDIENTES] guardado ERROR -> chat',
            chatId,
            'coProgci',
            c.coProgci,
            'insertId:',
            r?.insertId,
            'affectedRows:',
            r?.affectedRows
          );
        } catch (errDb) {
          logger.error('[PENDIENTES] no se pudo guardar ERROR:', errDb?.message || errDb);
        }
      }
    }
  } catch (e) {
    console.error('[AUTO-RECORDATORIOS] error general:', e?.message || e);
  }
}

function startAutoRecordatorios(getClient, logger = console) {
  let running = false;

  const loop = async () => {
    if (running) {
      logger.warn('[AUTO-RECORDATORIOS] ciclo anterior aún en ejecución, se omite este turno');
      return;
    }

    const tg = (typeof getClient === 'function') ? getClient() : null;
    if (!tg) return;

    running = true;
    try {
      await tick(tg, logger);
    } finally {
      running = false;
    }
  };

  setInterval(loop, INTERVAL_MS);

  console.log(
    `[AUTO-RECORDATORIOS] activo cada ${INTERVAL_MS}ms; horizonte ${HORIZON_HOURS}h; confirm delay ${CONFIRM_DELAY_MS}ms`
  );
}

module.exports = { startAutoRecordatorios };