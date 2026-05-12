// src/bot/manejadores/comandos.js
// Registra y maneja comandos directos de Telegram:
// /start, /id, /menu, /ayuda, /dni y /cerrarsesion.

const valid = require('../validaciones');
const interaccion = require('../../modules/interaccionPaciente');
const sesiones = require('../../modules/sesionesTelegram');
const crearAutenticacion = require('../conversacion/autenticacion');

const cierresEnProceso = new Set();

function attach(deps) {
  const { tg } = deps;
  if (!tg) throw new Error('no se recibió tg adapter');

  const autenticacion = crearAutenticacion(deps);

 tg.onText(/^\/start(?:\s+(.+))?/i, async (msg, match) => {
    const chatId = msg.chat.id;
    const parametroStart = String(match?.[1] || '').trim().toLowerCase();

    await autenticacion.guardarVinculo(chatId, msg);

    const sesion = await sesiones.obtenerSesion(chatId);

    if (parametroStart === 'inicio') {
  if (sesion?.validado === 1) {
    await interaccion.mostrarMenuSinSaludo(tg, chatId);
    return;
  }

  valid.estadosConversacion[chatId] = {
    ...(valid.estadosConversacion[chatId] || {}),
    estado: valid.ESTADOS.ESPERANDO_DNI,
    timestamp: Date.now(),
    intentosDniInvalidos: 0,
  };

  return tg.sendText(
    chatId,
    '👋 Bienvenido al sistema de atención del Hospital Cayetano Heredia.\n\nPara continuar, escriba su número de documento.'
  );
}

    if (sesion?.validado === 1) {
      await interaccion.mostrarMenuSinSaludo(tg, chatId);
      return;
    }

    if (sesion?.nro_documento && !sesion?.telefono) {
return tg.sendText(
  chatId,
  '✅ Hola.\n\nPara continuar, presione el botón "VALIDAR IDENTIDAD" que aparece abajo.',
  {
    reply_markup: {
      keyboard: [[{ text: '📲 VALIDAR IDENTIDAD', request_contact: true }]],
      resize_keyboard: true,
      one_time_keyboard: true,
    },
  }
);
}

    if (sesion?.telefono && !sesion?.nro_documento) {
      return tg.sendText(chatId, '🪪 Escriba su documento de identidad.');
    }

    return tg.sendText(chatId, '👋 Bienvenido.\n\nPara continuar, escriba su número de documento.');
  });

  tg.onText(/^\/id\b/i, async (msg) => {
    await tg.sendText(msg.chat.id, `tu chat_id es: <code>${msg.chat.id}</code>`);
  });

  tg.onText(/^\/menu\b/i, async (msg) => {
    const chatId = msg.chat.id;
    const sesion = await sesiones.obtenerSesion(chatId);

    if (!sesion || sesion.validado !== 1) {
      return tg.sendText(chatId, '🔒 Antes de usar el menú, primero valide su acceso compartiendo su número de celular.');
    }

    await interaccion.mostrarMenuSinSaludo(tg, chatId);
  });

  tg.onText(/^\/ayuda\b/i, async (msg) => {
    await tg.sendText(
      msg.chat.id,
      'Puede escribir "hola" para comenzar.\nSi aún no está verificado, el bot le pedirá compartir su número y luego escribir su documento de identidad.\nTambién puede usar /menu si ya inició sesión.'
    );
  });

  tg.onText(/^\/dni\s+(\d{8,10})\b/i, async (msg, match) => {
    const chatId = msg.chat.id;
    const documento = match[1];

    await autenticacion.guardarVinculo(chatId, msg);
    await autenticacion.validarAccesoConDocumento(chatId, msg, documento);
  });

tg.onText(/^\/cerrarsesion\b/i, async (msg) => {
  const chatId = msg.chat.id;
  const key = String(chatId);

  if (cierresEnProceso.has(key)) return;
  cierresEnProceso.add(key);

  try {
    await sesiones.cerrarSesion(chatId);

    valid.estadosConversacion[chatId] = {
      estado: valid.ESTADOS.ESPERANDO_DNI,
      timestamp: Date.now(),
      intentosDniInvalidos: 0,
    };

    await tg.sendText(
      chatId,
      '✅ Su sesión fue cerrada.\n\nPara ingresar nuevamente, escriba su número de documento.',
      {
        reply_markup: {
          remove_keyboard: true,
        },
      }
    );
  } finally {
    setTimeout(() => cierresEnProceso.delete(key), 2000);
  }
});
}

module.exports = {
  attach,
};