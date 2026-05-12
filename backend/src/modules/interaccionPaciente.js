const valid = require('../bot/validaciones');
const sesiones = require('./sesionesTelegram');

const intentosPreInicio = {};
const memoriaSaludos = {};

function limpiarTimeout(chatId) {
  try {
    if (valid.estadosConversacion[chatId]?.timeoutId) {
      clearTimeout(valid.estadosConversacion[chatId].timeoutId);
    }
  } catch {}
}

function programarTimeoutEstado(tg, chatId, estadoEsperado, ms = 600000) {
  limpiarTimeout(chatId);

  valid.estadosConversacion[chatId].timeoutId = setTimeout(async () => {
    if (valid.estadosConversacion[chatId]?.estado === estadoEsperado) {
      await cerrarSesionAutomatica(tg, chatId);
    }
  }, ms);
}

function esSalidaPreLogin(texto) {
  const t = valid.normalizarTexto(texto);
  const arr = [
    'no', 'ya no', 'ya no quiero', 'no quiero',
    'cancelar', 'salir', 'adios', 'adiós', 'chau', 'chao',
    'gracias', 'muchas gracias', 'hasta luego'
  ];
  return arr.some(x => t === x || t.includes(x));
}

function esSalidaMenu(texto) {
  const t = valid.normalizarTexto(texto);

  return (
    valid.esRespuestaCierre(t) ||
    valid.esDespedida(t) ||
    [
      'gracias', 'muchas gracias', 'mil gracias', 'ya no',
      'ya no deseo', 'ya no quiero', 'no quiero informacion', 'no deseo informacion',
      'salir', 'cancelar', 'bye', 'chau',
      'chao', 'chaou', 'adios', 'hasta luego'
    ].some(x =>
      t === x || t.startsWith(x + ' ') || t.endsWith(' ' + x) || t.includes(' ' + x + ' ')
    )
  );
}

async function manejarEntradaInvalidaMenu(tg, chatId) {
  const st = valid.estadosConversacion[chatId] || {};
  const avisado = !!st.menuInvalidoAvisado;

  if (avisado) return;

  valid.estadosConversacion[chatId] = {
    ...st,
    menuInvalidoAvisado: true,
    timestamp: Date.now(),
  };

  await tg.sendText(
    chatId,
    'Por favor, responda con 1, 2 o 3. Si ya no desea continuar, escriba "salir".'
  );
}

async function manejarIntentoPreInicio(tg, chatId) {
  const intentos = (intentosPreInicio[chatId] || 0) + 1;
  intentosPreInicio[chatId] = intentos;

  if (intentos === 1) {
    await tg.sendText(chatId, '👋 Escriba "hola" para empezar o envíe su documento de identidad.');
    return;
  }

  if (intentos === 2) {
    await tg.sendText(chatId, 'Para continuar, escriba "hola" o envíe su número de documento.');
    return;
  }

  await tg.sendText(chatId, '🔒 La conversación se cerró. Escriba "hola" cuando desee iniciar.');
  delete intentosPreInicio[chatId];
}

async function manejarIntentoInvalidoDni(tg, chatId) {
  const st = valid.estadosConversacion[chatId] || {};
  const intentos = (st.intentosDniInvalidos || 0) + 1;

  valid.estadosConversacion[chatId] = {
    ...st,
    estado: valid.ESTADOS.ESPERANDO_DNI,
    timestamp: Date.now(),
    intentosDniInvalidos: intentos,
  };

  programarTimeoutEstado(tg, chatId, valid.ESTADOS.ESPERANDO_DNI);

  if (intentos === 1) {
    await tg.sendText(
      chatId,
      'Por favor, envíe su número de documento para continuar. Si ya no desea seguir, escriba "salir".'
    );
    return;
  }

  if (intentos === 2) {
    await tg.sendText(
      chatId,
      'Aún no recibo un numero de documento válido. Envíe su documento de 8 a 10 dígitos o escriba "salir" para terminar.'
    );
    return;
  }

  await tg.sendText(
    chatId,
    '🔒 La conversación se cerró porque no se recibió un documento número de válido. Cuando desee volver a empezar, escriba "hola".'
  );

  limpiarTimeout(chatId);
  delete valid.estadosConversacion[chatId];
}
async function manejarAgradecimiento(tg, chatId) {
  const st = valid.estadosConversacion[chatId];
  const logged = !!st?.nro_documento;
  const already = !!st?.agradecimientoRespondido;

  if (!logged || already) return false;

  limpiarTimeout(chatId);

  try {
    await tg.sendText(chatId, '🔒 La conversación se ha cerrado. ¡Que tenga un excelente día! 👋');
  } catch {}

  valid.estadosConversacion[chatId] = {
    ultimoSaludoAmable: st.ultimoSaludoAmable || 0,
    ultimoSaludoConNombre: st.ultimoSaludoConNombre || 0,
    ultimoPeriodoSaludo: st.ultimoPeriodoSaludo || '',
    nombre: st.nombre || '',
    timestamp: Date.now(),
  };

  return true;
}

async function manejarPreguntaIdentidad(tg, chatId) {
  if (valid.yaSeUsoOpcion(chatId, 'identidad')) {
    await tg.sendText(chatId, '📋 Ya le brindé la información solicitada en el mensaje anterior.');
  } else {
    await tg.sendText(chatId, 'Soy Cayetano, asistente virtual del Hospital Cayetano Heredia👨‍⚕️.');
    valid.marcarOpcionUsada(chatId, 'identidad');
  }
}

async function cerrarSesionAutomatica(tg, chatId) {
  try {
    await tg.sendText(chatId, '🔒 La conversación se ha cerrado por inactividad.');
  } catch {}
  limpiarTimeout(chatId);
  delete valid.estadosConversacion[chatId];
}

async function cerrarSesion(tg, chatId) {
  limpiarTimeout(chatId);

  try {
    await tg.sendText(chatId, '🔒 La conversación se ha cerrado. ¡Que tenga un excelente día! 👋');
  } catch {}

  const stAnterior = valid.estadosConversacion[chatId] || {};

  valid.estadosConversacion[chatId] = {
    ultimoSaludoAmable: stAnterior.ultimoSaludoAmable || 0,
    ultimoSaludoConNombre: stAnterior.ultimoSaludoConNombre || 0,
    ultimoPeriodoSaludo: stAnterior.ultimoPeriodoSaludo || '',
    nombre: stAnterior.nombre || '',
    timestamp: Date.now(),
  };
}

async function preguntarSiNecesitaAlgoMas(tg, chatId) {
  try {
    limpiarTimeout(chatId);

    valid.estadosConversacion[chatId] = {
      ...valid.estadosConversacion[chatId],
      estado: valid.ESTADOS.ESPERANDO_CIERRE,
      timestamp: Date.now(),
    };

    await tg.sendText(chatId, '¿Hay algo más en que le pueda ayudar?');

    programarTimeoutEstado(tg, chatId, valid.ESTADOS.ESPERANDO_CIERRE);
  } catch (error) {
    console.error('[TG] Error al preguntar cierre:', error);
  }
}

async function manejarSaludo(tg, chatId) {
  delete intentosPreInicio[chatId];

  const hora = new Date().getHours();

  let saludo;
  if (hora >= 5 && hora < 12) saludo = 'Buenos días';
  else if (hora >= 12 && hora < 19) saludo = 'Buenas tardes';
  else saludo = 'Buenas noches';

  valid.estadosConversacion[chatId] = {
    estado: valid.ESTADOS.ESPERANDO_DNI,
    timestamp: Date.now(),
    opcionesUsadas: [],
    agradecimientoRespondido: false,
    intentosDniInvalidos: 0,
  };

  programarTimeoutEstado(tg, chatId, valid.ESTADOS.ESPERANDO_DNI);

  await tg.sendText(chatId, `👋 ${saludo}. Para empezar, envíe su número de documento.`);
}

async function manejarDNI(tg, chatId, documento) {
  try {
    limpiarTimeout(chatId);
    delete intentosPreInicio[chatId];

    if (documento.length < 7) return false;

    if (documento.length === 7) {
      await tg.sendText(chatId, '⚠️ El número que ingresó tiene 7 dígitos. Por favor, ingrese correctamente su documento de identidad (8 a 12 dígitos).');
      programarTimeoutEstado(tg, chatId, valid.ESTADOS.ESPERANDO_DNI, 60000);
      return false;
    }

    if (documento.length > 12) {
      await tg.sendText(chatId, '❌ El documento de identidad no es válido. Debe tener entre 8 y 12 dígitos.');
      programarTimeoutEstado(tg, chatId, valid.ESTADOS.ESPERANDO_DNI, 60000);
      return false;
    }

    const paciente = await valid.validarPacientePorDocumento(documento);

    if (!paciente) {
      await tg.sendText(chatId, '❌ Documento no encontrado en nuestros registros. Por favor, verifique el número e intente nuevamente.');
      programarTimeoutEstado(tg, chatId, valid.ESTADOS.ESPERANDO_DNI, 60000);
      return false;
    }

    valid.estadosConversacion[chatId] = {
      estado: valid.ESTADOS.MENU_PRINCIPAL,
      nro_documento: documento,
      nombre: paciente.NOMBRE_COMPLETO,
      codPerso: paciente.CODPERSO,
      cod_perso: paciente.CODPERSO,
      timestamp: Date.now(),
      opcionesUsadas: [],
      agradecimientoRespondido: false,
      intentosDniInvalidos: 0,
      menuInvalidoAvisado: false,
    };

    programarTimeoutEstado(tg, chatId, valid.ESTADOS.MENU_PRINCIPAL);

 // enviar imagen solo una vez por sesión
const st = valid.estadosConversacion[chatId] || {};

if (!st.imagenBienvenidaMostrada) {
  const captionBienvenida =
    `👩‍⚕️ Bienvenido(a), ${paciente.NOMBRE_COMPLETO}. Estoy aquí para ayudarte.`;

  try {
    await tg.sendFile(
      chatId,
      'public/img/bot_1.webp',
      'bot_1.webp',
      captionBienvenida
    );
  } catch (e) {
    console.log('[TG] No se pudo enviar imagen Cayetana:', e.message);

    await tg.sendText(chatId, captionBienvenida);
  }

  valid.estadosConversacion[chatId].imagenBienvenidaMostrada = true;
}

// luego menú normal
await tg.sendText(
  chatId,
 `Seleccione una opción:\n\n` +
  `1. 📅 Ver mis citas pendientes\n` +
  `2. ℹ️ Estado de referencias\n` +
  `3. 🧪 Resultados de laboratorio\n\n` +
  `<i>Responda con el número de la opción deseada</i>`
);

    return true;
  } catch (error) {
    console.error('[TG] Error procesando documento:', error);
    return false;
  }
}

async function mostrarMenuSinSaludo(tg, chatId) {
  try {
    limpiarTimeout(chatId);

    const ahora = Date.now();
    const stAnterior = valid.estadosConversacion[chatId] || {};

const memoria = memoriaSaludos[chatId] || {};

const ultimoSaludoAmable = memoria.ultimoSaludoAmable || 0;
const ultimoSaludoConNombre = memoria.ultimoSaludoConNombre || 0;
const ultimoPeriodoSaludo = memoria.ultimoPeriodoSaludo || '';

    const minutosDesdeSaludo = (ahora - ultimoSaludoAmable) / 60000;
    const minutosDesdeNombre = (ahora - ultimoSaludoConNombre) / 60000;

    const hora = new Date().getHours();

    let periodoActual;
    let saludoHora;

    if (hora >= 5 && hora < 12) {
      periodoActual = 'manana';
      saludoHora = 'Buenos días';
    } else if (hora >= 12 && hora < 19) {
      periodoActual = 'tarde';
      saludoHora = 'Buenas tardes';
    } else {
      periodoActual = 'noche';
      saludoHora = 'Buenas noches';
    }

    let nombreCompleto = stAnterior.nombre || '';

    if (!nombreCompleto) {
      const paciente = await sesiones.obtenerPacientePorChatId(chatId);

      nombreCompleto = [
        paciente?.first_name,
        paciente?.last_name,
      ].filter(Boolean).join(' ').trim();
    }

    const primerNombre = nombreCompleto.trim().split(/\s+/)[0] || '';

    const nombreBonito = primerNombre
      ? primerNombre.charAt(0).toUpperCase() + primerNombre.slice(1).toLowerCase()
      : '';

    let saludo = '';

    const cambioPeriodo = periodoActual !== ultimoPeriodoSaludo;
    const puedeSaludar = minutosDesdeSaludo >= 10;
    const puedeUsarNombre = nombreBonito && minutosDesdeNombre >= 30;

    if (cambioPeriodo && nombreBonito) {
      saludo = `${saludoHora}, ${nombreBonito} 👋\n\n`;
    } else if (cambioPeriodo) {
      saludo = `${saludoHora} 👋\n\n`;
    } else if (puedeSaludar) {
      const saludosConNombre = [
        `Hola, ${nombreBonito} 👋`,
        `Qué tal, ${nombreBonito}.`,
        `Bienvenido nuevamente, ${nombreBonito}.`,
      ];

      const saludosSinNombre = [
        'Hola 👋',
        'Qué tal.',
        'Bienvenido nuevamente.',
        '¿En qué puedo ayudarle?',
      ];

      const usarNombre = puedeUsarNombre && Math.random() < 0.5;
      const lista = usarNombre ? saludosConNombre : saludosSinNombre;

      saludo = lista[Math.floor(Math.random() * lista.length)] + '\n\n';
    }

    const usoNombreAhora = saludo && nombreBonito && saludo.includes(nombreBonito);
    memoriaSaludos[chatId] = {
  ultimoSaludoAmable: saludo ? ahora : ultimoSaludoAmable,
  ultimoSaludoConNombre: usoNombreAhora ? ahora : ultimoSaludoConNombre,
  ultimoPeriodoSaludo: saludo ? periodoActual : ultimoPeriodoSaludo,
};

    valid.estadosConversacion[chatId] = {
      ...stAnterior,
      estado: valid.ESTADOS.MENU_PRINCIPAL,
      timestamp: ahora,
      menuInvalidoAvisado: false,
      ultimoSaludoAmable: saludo ? ahora : ultimoSaludoAmable,
      ultimoSaludoConNombre: usoNombreAhora ? ahora : ultimoSaludoConNombre,
      ultimoPeriodoSaludo: saludo ? periodoActual : ultimoPeriodoSaludo,
    };

    programarTimeoutEstado(tg, chatId, valid.ESTADOS.MENU_PRINCIPAL);

    await tg.sendText(
      chatId,
      `${saludo}` +
      `Seleccione una opción:\n\n` +
      `1. 📅 Ver mis citas pendientes\n` +
      `2. ℹ️ Estado de referencias\n` +
      `3. 🧪 Resultados de laboratorio\n\n` +
      `<i>Responda con el número de la opción deseada</i>`
    );
  } catch (error) {
    console.error('[TG] Error al mostrar menú:', error);
  }
}

async function procesarTexto(tg, chatId, text) {
  const t = valid.normalizarTexto(text);
  const estado = valid.estadosConversacion[chatId]?.estado || null;

  if (valid.esAgradecimiento(t) || valid.esDespedida(t)) {
    const handled = await manejarAgradecimiento(tg, chatId);
    if (handled) return;
  }

  if (estado === valid.ESTADOS.ESPERANDO_CIERRE) {
    const estadoActual = valid.estadosConversacion[chatId]?.estado || null;

    if (estadoActual !== valid.ESTADOS.ESPERANDO_CIERRE) {
      return;
    }

    if (valid.esRespuestaCierre(t)) {
      await cerrarSesion(tg, chatId);
      return;
    }

    if (valid.esRespuestaAfirmativa(t)) {
      const estadoAntesDeMenu = valid.estadosConversacion[chatId]?.estado || null;
      if (estadoAntesDeMenu !== valid.ESTADOS.ESPERANDO_CIERRE) {
        return;
      }

      await mostrarMenuSinSaludo(tg, chatId);
      return;
    }

    return;
  }

  if (valid.esPreguntaIdentidad(t)) {
    await manejarPreguntaIdentidad(tg, chatId);
    await preguntarSiNecesitaAlgoMas(tg, chatId);
    return;
  }

const mDocumento = String(text || '').trim().match(/\b(\d{7,12})\b/);

  if (estado === valid.ESTADOS.ESPERANDO_DNI) {
if (mDocumento) {
  await manejarDNI(tg, chatId, mDocumento[1]);
      return;
    }

    if (esSalidaPreLogin(t)) {
      await tg.sendText(chatId, 'La conversación se ha cerrado.');
      limpiarTimeout(chatId);
      delete valid.estadosConversacion[chatId];
      return;
    }

    // si ya está esperando DNI, ignorar saludos
    if (valid.esSaludo(t)) {
      return;
    }

    await manejarIntentoInvalidoDni(tg, chatId);
    return;
  }

  if (!valid.estadosConversacion[chatId]) {
  if (mDocumento) {
      delete intentosPreInicio[chatId];
      await manejarDNI(tg, chatId, mDocumento[1]);
      return;
    }

    if (valid.esSaludo(t)) {
      delete intentosPreInicio[chatId];
      await manejarSaludo(tg, chatId);
      return;
    }

    return;
  }

  if (estado === valid.ESTADOS.MENU_PRINCIPAL || estado === valid.ESTADOS.POST_OPCION) {
    const estadoActual = valid.estadosConversacion[chatId]?.estado || null;

    if (!estadoActual) return;

    if (text === '1') {
      valid.estadosConversacion[chatId].menuInvalidoAvisado = false;
      return;
    }

    if (text === '2') {
      valid.estadosConversacion[chatId].menuInvalidoAvisado = false;
      return;
    }

    if (text === '3' || valid.esPreguntaResultadosLab(text)) {
      valid.estadosConversacion[chatId].menuInvalidoAvisado = false;
      return;
    }

    if (esSalidaMenu(text)) {
      await cerrarSesion(tg, chatId);
      return;
    }

    await manejarEntradaInvalidaMenu(tg, chatId);
    return;
  }

  await tg.sendText(chatId, 'No entendí su mensaje. Escriba "hola" para empezar.');
}

module.exports = {
  esSalidaPreLogin,
  esSalidaMenu,
  manejarIntentoPreInicio,
  manejarIntentoInvalidoDni,
  manejarAgradecimiento,
  manejarPreguntaIdentidad,
  cerrarSesionAutomatica,
  cerrarSesion,
  preguntarSiNecesitaAlgoMas,
  manejarSaludo,
  manejarDNI,
  mostrarMenuSinSaludo,
  manejarEntradaInvalidaMenu,
  procesarTexto,
};