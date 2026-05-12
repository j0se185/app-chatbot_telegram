// src/bot/conversacion/intencionesPreLogin.js
// Detecta intenciones del paciente antes de validar identidad.

const valid = require('../validaciones');

const ESPECIALIDADES = [
  'cardiologia',
  'traumatologia',
  'neurologia',
  'urologia',
  'ginecologia',
  'pediatria',
  'dermatologia',
  'oftalmologia',
  'otorrino',
  'endocrinologia',
  'gastroenterologia',
  'neumologia',
  'psiquiatria',
  'psicologia',
  'medicina interna',
  'cirugia',
  'oncologia',
  'reumatologia',
  'nefrologia',
];

function nombreBonitoEspecialidad(nombre) {
  return nombre
    .split(' ')
    .map(p => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ');
}

function detectarEspecialidad(textoNormalizado) {
  return ESPECIALIDADES.find(esp => textoNormalizado.includes(esp)) || null;
}

function detectarIntencionPreLogin(texto) {
  const t = valid.normalizarTexto(texto);

  const especialidad = detectarEspecialidad(t);

  if (especialidad) {
    return {
      tipo: 'especialidad',
      mensaje:
        `🩺 Para consultar sus citas de ${nombreBonitoEspecialidad(especialidad)}, primero necesito validar su identidad.\n\n` +
        'Por favor, escriba su número de documento.',
    };
  }

  if (
    valid.esPreguntaCitas(texto) ||
    t.includes('sita') ||
    t.includes('sitas') ||
    t.includes('cita') ||
    t.includes('citas') ||
    t.includes('cuando me toca') ||
    t.includes('tengo cita')
  ) {
    return {
      tipo: 'citas',
      mensaje:
        '📅 Para mostrarle sus citas programadas, primero necesito validar su identidad.\n\n' +
        'Por favor, escriba su número de documento.',
    };
  }

  if (
    valid.esPreguntaResultadosLab(texto) ||
    t.includes('labora') ||
    t.includes('examen') ||
    t.includes('analisis')
  ) {
    return {
      tipo: 'laboratorio',
      mensaje:
        '🧪 Para consultar el estado de sus exámenes de laboratorio, primero necesito validar su identidad.\n\n' +
        'Por favor, escriba su número de documento.',
    };
  }

  if (
    t.includes('referencia') ||
    t.includes('referencias') ||
    t.includes('referen') ||
    t.includes('referido') ||
    t.includes('derivacion')
  ) {
    return {
      tipo: 'referencias',
      mensaje:
        '📄 Para consultar el estado de sus referencias médicas, primero necesito validar su identidad.\n\n' +
        'Por favor, escriba su número de documento.',
    };
  }

  if (
    t.includes('no entiendo') ||
    t.includes('ayuda') ||
    t.includes('que hago') ||
    t.includes('como funciona')
  ) {
    return {
      tipo: 'ayuda',
      mensaje:
        '👋 No se preocupe. Estoy aquí para ayudarle.\n\n' +
        'Para empezar, escriba su número de documento de identidad.',
    };
  }

  return null;
}

function detectarIntencionMenu(texto) {
  const intencion = detectarIntencionPreLogin(texto);

  if (!intencion) return null;

  return intencion.tipo;
}

module.exports = {
  detectarIntencionPreLogin,
  detectarIntencionMenu,
};