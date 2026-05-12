// src/bot/inactividad.js
// Controla el cierre automático por inactividad usando MySQL.
// No usa setTimeout, por eso sobrevive reinicios del servidor.

const sesiones = require('../../modules/sesionesTelegram');
const valid = require('../validaciones');

async function verificarYActualizar(tg, chatId, logger = console) {
  // 1) Validar inactividad ANTES de actualizar ultima_interaccion
  try {
    const sesionAntes = await sesiones.obtenerSesion(chatId);

    if (sesionAntes?.validado === 1 && sesionAntes?.ultima_interaccion) {
      const ultima = new Date(sesionAntes.ultima_interaccion).getTime();
      const ahora = Date.now();
      const minutosInactivo = (ahora - ultima) / 60000;

      if (minutosInactivo >= 10) {
        try {
          delete valid.estadosConversacion[chatId];
        } catch {}

await sesiones.cerrarConversacion(chatId);

// IMPORTANTE:
// actualizamos la interacción para que no repita el mensaje
// "cerrado por inactividad" en cada nuevo Hola.
try {
  await sesiones.actualizarInteraccion(chatId);
} catch (e) {
  logger.warn('[TG][inactividad][actualizar] no crítico:', e?.message || e);
}

// No enviamos nuevamente el mensaje de cierre.
// Solo limpiamos el estado y permitimos que el mensaje actual continúe.
// Así, si el paciente escribe "Hola", se le muestra el menú.
return true;
      }
    }
  } catch (e) {
    logger.warn('[TG][inactividad] no crítico:', e?.message || e);
  }

  // 2) Marcar actividad del usuario
  try {
    await sesiones.actualizarInteraccion(chatId);
  } catch (e) {
    logger.warn('[TG][interaccion] no crítico:', e?.message || e);
  }

  return true;
}

module.exports = {
  verificarYActualizar,
};