// src/bot/mensajes.js
// Orquestador principal del bot Telegram.
// Solo conecta Telegram con módulos separados:
// - comandos.js
// - botones.js
// - autenticacion.js
// - flujos.js
// - inactividad.js

const valid = require('./validaciones');
const interaccion = require('../modules/interaccionPaciente');
const sesiones = require('../modules/sesionesTelegram');

const comandos = require('./manejadores/comandos');
const botones = require('./manejadores/botones');
const crearAutenticacion = require('./conversacion/autenticacion');
const flujos = require('./conversacion/menu');
const inactividad = require('./conversacion/inactividad');
const {
  detectarIntencionPreLogin,
  detectarIntencionMenu,
} = require('./conversacion/intencionesPreLogin');

module.exports.attach = function attach(deps) {
  const { tg, logger = console } = deps;

  if (!tg) throw new Error('no se recibió tg adapter');

  const autenticacion = crearAutenticacion(deps);

  comandos.attach(deps);
  botones.attach(deps);

  tg.onMessage(async (msg) => {
    if (!msg) return;

    const chatId = msg.chat.id;
    const text = (msg.text || '').trim();

    const puedeContinuar = await inactividad.verificarYActualizar(tg, chatId, logger);
    if (!puedeContinuar) return;

    // 1) Procesar contacto compartido
    if (msg.contact) {
      try {
        logger.info('[TG][contacto] recibido', {
          chatId,
          phone_number: msg.contact.phone_number,
          user_id: msg.contact.user_id,
          from_id: msg.from?.id,
        });

        if (msg.contact.user_id !== msg.from.id) {
          await tg.sendText(chatId, '❌ Solo puede compartir su propio número.', {
            reply_markup: { remove_keyboard: true },
          });
          return;
        }

        await sesiones.guardarTelefono(chatId, msg.contact.phone_number);
        logger.info('[TG][contacto] telefono guardado en sesiones_telegram');

        await autenticacion.guardarVinculo(chatId, msg);
        logger.info('[TG][contacto] vinculo paciente actualizado');

        await autenticacion.completarValidacionConContacto(chatId, msg);
        return;
      } catch (e) {
        logger.error('[TG][contacto] error:', e?.message || e);

        await tg.sendText(
          chatId,
          '❌ Ocurrió un problema al procesar su número. Intente nuevamente.',
          { reply_markup: { remove_keyboard: true } }
        );

        return;
      }
    }

    if (typeof msg.text !== 'string') return;

    if (/^\/(start|id|menu|ayuda|dni|cerrarsesion)\b/i.test(text)) return;

    await autenticacion.guardarVinculo(chatId, msg);
    await autenticacion.registrarTexto(chatId, msg, text);

    const sesion = await sesiones.obtenerSesionVigente(chatId);

if (sesion?.expirada) {
  await tg.sendText(
    chatId,
    '🔐 Por seguridad, su sesión ha expirado.\n\nPor favor, escriba nuevamente su número de documento para validar su identidad.'
  );

valid.estadosConversacion[chatId] = {
  estado: valid.ESTADOS.ESPERANDO_DNI,
  timestamp: Date.now(),
  intentosDniInvalidos: 0,
};

  return;
}
    const estado = valid.estadosConversacion[chatId]?.estado || null;

// si ya está validado y escribe un DNI, no responder.
// en menú solo se aceptan opciones 1, 2 o 3.
if (sesion?.validado === 1 && valid.esDocumentoValido(text)) {
  return;
}

if (estado === valid.ESTADOS.ESPERANDO_ANIO_NACIMIENTO) {
  const estadoTmp = valid.estadosConversacion[chatId] || {};
  const paciente = estadoTmp.pacientePendienteValidacion;
  const intentos = estadoTmp.intentosAnio || 0;

  if (!/^\d{4}$/.test(text)) {
    await tg.sendText(chatId, 'Por favor, escriba solo el año. Ejemplo: 2022');
    return;
  }

  const anioReal = paciente?.fechanac
    ? String(new Date(paciente.fechanac).getFullYear())
    : '';

  if (text !== anioReal) {
    if (intentos === 0) {
      valid.estadosConversacion[chatId] = {
        ...estadoTmp,
        intentosAnio: 1,
      };

      await tg.sendText(
        chatId,
        '❌ Año incorrecto.\n\nPor favor, verifique e ingrese nuevamente el año de nacimiento.'
      );

      return;
    }

    // segundo intento fallido → cerrar
    await tg.sendText(
      chatId,
      '❌ Año incorrecto.\n\nPor seguridad, no se pudo validar su identidad.\n\nInténtelo nuevamente más tarde.'
    );

    await sesiones.cerrarSesion(chatId);
    delete valid.estadosConversacion[chatId];

    return;
  }

  // correcto
  await sesiones.validarSesion(chatId, {
    nro_documento: paciente.nro_documento,
    cod_perso: paciente.cod_perso,
    cod_tipod: paciente.cod_tipod,
  });

  delete valid.estadosConversacion[chatId];

  await tg.sendText(chatId, '✅ Identidad verificada correctamente.');

  await interaccion.manejarDNI(tg, chatId, paciente.nro_documento);

  return;
}

    // 2) Bloqueo global si no está validado
    if (!sesion || sesion.validado !== 1) {
      const textoNormalizado = String(text || '').trim().toLowerCase();
      const estadoActual = valid.estadosConversacion[chatId]?.estado || null;

if (estadoActual === 'CERRADO_POR_INTENTOS_DNI') {
  if (valid.esSaludo?.(text)) {
    valid.estadosConversacion[chatId] = {
      estado: valid.ESTADOS.ESPERANDO_DNI,
      timestamp: Date.now(),
      intentosDniInvalidos: 0,
    };

    await tg.sendText(
      chatId,
      '👋 Bienvenido.\n\nPara continuar, escriba su número de documento.'
    );
  }

  return;
}

      // 🔒 bloqueo total después de 2 intentos sin celular
if (
  estadoActual === 'BLOQUEADO_SIN_CELULAR' ||
  estadoActual === 'BLOQUEADO_DOCUMENTO_NO_EXISTE'
) {
  if (valid.esSaludo?.(text)) {
    delete valid.estadosConversacion[chatId];

    await tg.sendText(
      chatId,
      '👋 Bienvenido.\n\nPara continuar, escriba su número de documento.'
    );

    return;
  }

  // ignora cualquier DNI u otro texto
  return;
}

      const estadoTmp = valid.estadosConversacion[chatId] || {};
    const intencionPreLogin = detectarIntencionPreLogin(text);

if (
  intencionPreLogin &&
  !sesion?.nro_documento &&
  !estadoTmp.intencionPreLoginAvisada
) {
  valid.estadosConversacion[chatId] = {
    ...(valid.estadosConversacion[chatId] || {}),
    estado: valid.ESTADOS.ESPERANDO_DNI,
    timestamp: Date.now(),
    intentosDniInvalidos: 0,
    intencionPreLoginAvisada: true,
    intencionPendiente: intencionPreLogin.tipo,
  };

  await tg.sendText(chatId, intencionPreLogin.mensaje);
  return;
}

// Si el paciente todavía NO compartió contacto
// y vuelve a escribir otro documento,
// siempre se debe guardar el ÚLTIMO documento escrito.
if (sesion?.nro_documento && !sesion?.telefono && valid.esDocumentoValido(text)) {
  valid.estadosConversacion[chatId] = {
    ...(valid.estadosConversacion[chatId] || {}),
    estado: valid.ESTADOS.ESPERANDO_DNI,
    intentosDniInvalidos: 0,
    timestamp: Date.now(),
  };

  await autenticacion.validarAccesoConDocumento(chatId, msg, text);
  return;
}

// Ya escribió documento y falta presionar VALIDAR IDENTIDAD.
// Si escribe basura, no responder. Solo cerrar después de 5 intentos.
if (sesion?.nro_documento && !sesion?.telefono) {
  const estadoTmpBoton = valid.estadosConversacion[chatId] || {};
  const intentosBoton = estadoTmpBoton.intentosSinPresionarBoton || 0;

  if (valid.esDocumentoValido(text)) {
    await sesiones.guardarDocumento(chatId, text);
    return;
  }

  if (intentosBoton >= 5) {
    await tg.sendText(
      chatId,
      '🔒 La conversación se ha cerrado.\n\nCuando desee intentarlo nuevamente, escriba "Hola".',
      { reply_markup: { remove_keyboard: true } }
    );

    await sesiones.limpiarDocumento(chatId);

    valid.estadosConversacion[chatId] = {
      estado: 'CERRADO_POR_INTENTOS_DNI',
      timestamp: Date.now(),
    };

    return;
  }

  valid.estadosConversacion[chatId] = {
    ...estadoTmpBoton,
    intentosSinPresionarBoton: intentosBoton + 1,
    timestamp: Date.now(),
  };

  return;
}

if (
  sesion?.nro_documento &&
  !sesion?.telefono &&
  estadoActual !== valid.ESTADOS.ESPERANDO_DNI
) {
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
      '⚠️ Para continuar, toque el botón “📲 VALIDAR IDENTIDAD” que aparece ABAJO, debajo del campo donde escribe.',
      {
        reply_markup: {
          keyboard: [[{ text: '📲 VALIDAR IDENTIDAD', request_contact: true }]],
          resize_keyboard: true,
          one_time_keyboard: true,
        },
      }
    );
  }

  return;
}
      

if (estadoActual === valid.ESTADOS.ESPERANDO_DNI) {
  if (valid.esDocumentoValido(text)) {
    valid.estadosConversacion[chatId] = {
      ...(valid.estadosConversacion[chatId] || {}),
      intentosDniInvalidos: 0,
      timestamp: Date.now(),
    };

    await autenticacion.validarAccesoConDocumento(chatId, msg, text);
    return;
  }

  const intentos = estadoTmp.intentosDniInvalidos || 0;

if (intentos >= 5) {
  await tg.sendText(
    chatId,
    '🔒 La conversación se ha cerrado.\n\nCuando desee intentarlo nuevamente, escriba "Hola".',
    { reply_markup: { remove_keyboard: true } }
  );

  await sesiones.limpiarDocumento(chatId);
valid.estadosConversacion[chatId] = {
  estado: 'CERRADO_POR_INTENTOS_DNI',
  timestamp: Date.now(),
};
  return;
}

 valid.estadosConversacion[chatId] = {
  ...estadoTmp,
  estado: valid.ESTADOS.ESPERANDO_DNI,
  intentosDniInvalidos: intentos + 1,
  timestamp: Date.now(),
};

if (intentos === 0) {
  await tg.sendText(
    chatId,
    '🪪 Para continuar, escriba su número de documento de identidad.\n\nDebe contener solo números.'
  );
}

return;
}

      if (valid.esDocumentoValido(text)) {
        valid.estadosConversacion[chatId] = {
          ...(valid.estadosConversacion[chatId] || {}),
          intentosDniInvalidos: 0,
        };

        await autenticacion.validarAccesoConDocumento(chatId, msg, text);
        return;
      }

      const esEntradaInicial =
        valid.esSaludo?.(text) ||
        [
          'citas',
          'cita',
          'referencia',
          'referencias',
          'laboratorio',
          'resultados',
          'menu',
          'menú',
        ].includes(textoNormalizado);

      
if (esEntradaInicial) {
  const estadoPrevio = valid.estadosConversacion[chatId] || {};
  const intentos = estadoPrevio.intentosDniInvalidos || 0;

  if (intentos >= 5) {
    await tg.sendText(
      chatId,
      '🔒 La conversación se ha cerrado.\n\nCuando desee intentarlo nuevamente más tarde, escriba "Hola".',
      { reply_markup: { remove_keyboard: true } }
    );

    await sesiones.limpiarDocumento(chatId);

    valid.estadosConversacion[chatId] = {
      estado: 'CERRADO_POR_INTENTOS_DNI',
      timestamp: Date.now(),
    };

    return;
  }
  return;

  valid.estadosConversacion[chatId] = {
    ...estadoPrevio,
    estado: valid.ESTADOS.ESPERANDO_DNI,
    timestamp: Date.now(),
    intentosDniInvalidos: intentos + 1,
  };

  await tg.sendText(
    chatId,
    '👋 Bienvenido.\n\nPara continuar, escriba su número de documento.'
  );

  return;
}

      return;
    }

    // Control cuando el bot preguntó: "¿Hay algo más en que le pueda ayudar?"
    if (sesion?.validado === 1 && estado === valid.ESTADOS.ESPERANDO_CIERRE) {
      const intencionMenu = detectarIntencionMenu(text);

if (intencionMenu === 'citas' || intencionMenu === 'especialidad') {
  await flujos.flowCitas(tg, chatId);
  return;
}

if (intencionMenu === 'referencias') {
  await flujos.flowReferencias(tg, chatId);
  return;
}

if (intencionMenu === 'laboratorio') {
  await flujos.flowLaboratorio(tg, chatId, logger);
  return;
}
      if (valid.esRespuestaCierre?.(text) || valid.esDespedida?.(text)) {
        await sesiones.cerrarConversacion(chatId);

       const stAnterior = valid.estadosConversacion[chatId] || {};

valid.estadosConversacion[chatId] = {
  ultimoSaludoAmable: stAnterior.ultimoSaludoAmable || 0,
  ultimoSaludoConNombre: stAnterior.ultimoSaludoConNombre || 0,
  ultimoPeriodoSaludo: stAnterior.ultimoPeriodoSaludo || '',
  nombre: stAnterior.nombre || '',
  timestamp: Date.now(),
};

        await tg.sendText(
          chatId,
          '🔒 La conversación se ha cerrado. ¡Que tenga un excelente día! 👋'
        );

        return;
      }

      if (text === '1') {
        await flujos.flowCitas(tg, chatId);
        return;
      }

      if (text === '2') {
        await flujos.flowReferencias(tg, chatId);
        return;
      }

      if (text === '3' || valid.esPreguntaResultadosLab?.(text)) {
        await flujos.flowLaboratorio(tg, chatId, logger);
        return;
      }

      if (valid.esRespuestaAfirmativa?.(text)) {
        await interaccion.mostrarMenuSinSaludo(tg, chatId);
        return;
      }

      return;
    }

    // Bloqueo total de texto libre en menú
if (
  sesion?.validado === 1 &&
  (estado === valid.ESTADOS.MENU_PRINCIPAL || estado === valid.ESTADOS.POST_OPCION)
) {
  if (valid.esRespuestaCierre?.(text) || valid.esDespedida?.(text)) {
    await sesiones.cerrarConversacion(chatId);

    const stAnterior = valid.estadosConversacion[chatId] || {};

    valid.estadosConversacion[chatId] = {
      ultimoSaludoAmable: stAnterior.ultimoSaludoAmable || 0,
      ultimoSaludoConNombre: stAnterior.ultimoSaludoConNombre || 0,
      ultimoPeriodoSaludo: stAnterior.ultimoPeriodoSaludo || '',
      nombre: stAnterior.nombre || '',
      timestamp: Date.now(),
    };

    await tg.sendText(
      chatId,
      '🔒 La conversación se ha cerrado. ¡Que tenga un excelente día! 👋'
    );

    return;
  }

  const intencionMenu = detectarIntencionMenu(text);

  if (intencionMenu === 'citas' || intencionMenu === 'especialidad') {
    await flujos.flowCitas(tg, chatId);
    return;
  }

  if (intencionMenu === 'referencias') {
    await flujos.flowReferencias(tg, chatId);
    return;
  }

  if (intencionMenu === 'laboratorio') {
    await flujos.flowLaboratorio(tg, chatId, logger);
    return;
  }

  if (text === '1') {
    await flujos.flowCitas(tg, chatId);
    return;
  }

  if (text === '2') {
    await flujos.flowReferencias(tg, chatId);
    return;
  }

  if (text === '3' || valid.esPreguntaResultadosLab?.(text)) {
    await flujos.flowLaboratorio(tg, chatId, logger);
    return;
  }

  return;
}
// flujo antiguo de selección de orden PDF desactivado temporalmente.
// si el usuario quedó con estado viejo, lo regresamos al flujo nuevo de laboratorio.
if (estado === valid.ESTADOS.ESPERANDO_SELECCION_ORDEN) {
  delete valid.estadosConversacion[chatId]?.pendingOrderSelection;

  valid.estadosConversacion[chatId] = {
    ...(valid.estadosConversacion[chatId] || {}),
    estado: valid.ESTADOS.POST_OPCION,
    timestamp: Date.now(),
  };

  await flujos.flowLaboratorio(tg, chatId, logger);
  return;
}

    if (estado === valid.ESTADOS.MENU_PRINCIPAL || estado === valid.ESTADOS.POST_OPCION) {
      if (text === '1') {
        await flujos.flowCitas(tg, chatId);
        return;
      }

      if (text === '2') {
        await flujos.flowReferencias(tg, chatId);
        return;
      }

      if (text === '3' || valid.esPreguntaResultadosLab?.(text)) {
        await flujos.flowLaboratorio(tg, chatId, logger);
        return;
      }
    }

    if (
      sesion?.validado === 1 &&
      (estado === valid.ESTADOS.MENU_PRINCIPAL || estado === valid.ESTADOS.POST_OPCION)
    ) {
      if (valid.esSaludo?.(text) || valid.esPreguntaIdentidad?.(text)) {
        return;
      }
    }

if (sesion?.validado === 1 && valid.esSaludo?.(text)) {
  await interaccion.mostrarMenuSinSaludo(tg, chatId);
  return;
}

if (sesion?.validado === 1) {
  const intencionMenu = detectarIntencionMenu(text);

  if (intencionMenu === 'citas' || intencionMenu === 'especialidad') {
    await flujos.flowCitas(tg, chatId);
    return;
  }

  if (intencionMenu === 'referencias') {
    await flujos.flowReferencias(tg, chatId);
    return;
  }

  if (intencionMenu === 'laboratorio') {
    await flujos.flowLaboratorio(tg, chatId, logger);
    return;
  }

  // Si está validado pero escribe basura después de cerrar conversación,
  // no responder nada para evitar bucle/spam.
  return;
}

await interaccion.procesarTexto(tg, chatId, text);
  });
};