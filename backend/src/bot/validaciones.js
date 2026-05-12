const sql = require('mssql');
require('dotenv').config();

const dbConfig = {
  server: process.env.DB_SIGEHO_SERVER,
  user: process.env.DB_SIGEHO_USER,
  password: process.env.DB_SIGEHO_PASSWORD,
  database: process.env.DB_SIGEHO_DATABASE,
  options: {
    encrypt: process.env.DB_ENCRYPT === 'true',
    trustServerCertificate: process.env.DB_TRUST_SERVER_CERTIFICATE === 'true',
  }
};

const estadosConversacion = {};

const ESTADOS = {
  INICIO: 'inicio',
  ESPERANDO_DNI: 'esperando_dni',
  MENU_PRINCIPAL: 'menu_principal',
  POST_OPCION: 'post_opcion',
  ESPERANDO_CIERRE: 'esperando_cierre',
  ESPERANDO_SELECCION_ORDEN: 'esperando_seleccion_orden',
  ESPERANDO_ANIO_NACIMIENTO: 'esperando_anio_nacimiento',
};

function normalizarTexto(texto) {
  return String(texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[¿?]/g, '')
    .trim();
}

function esSaludo(texto) {
  if (!texto || texto.trim().length === 0) return false;

  const t = normalizarTexto(texto);

  const saludos = [
    'hola', 'holi', 'holis', 'holaa', 'holaaa', 'holaaaa', 'ola',
    'buenos dias', 'buen dia', 'buenas tardes', 'buenas noches', 'buenas',
    'que tal', 'q tal', 'qtal', 'k tal',
    'como estas', 'como esta', 'como andas', 'como va',
    'saludos', 'saludo',
    'hi', 'hello', 'hey',

    'hola buenos dias', 'hola buen dia', 'hola buenas',
    'hola buenas tardes', 'hola buenas noches',

    'hola cayetano', 'hola cayetanito',
    'buen dia cayetano', 'buenos dias cayetano',
    'buen dia cayetanito', 'buenos dias cayetanito',
    'buenas cayetano', 'buenas cayetanito',
    'que tal cayetano', 'q tal cayetano',
    'que tal cayetanito', 'q tal cayetanito',

    'senor cayetano', 'señor cayetano',
    'doctor cayetano', 'dr cayetano',
    'senor cayetanito', 'señor cayetanito',
    'doctor cayetanito', 'dr cayetanito',

    'hola senor cayetano', 'hola señor cayetano',
    'hola doctor cayetano', 'hola dr cayetano',
    'buen dia senor cayetano', 'buen dia señor cayetano',
    'buen dia doctor cayetano', 'buen dia dr cayetano',

    'hola bot', 'buen dia bot', 'buenas bot'
  ];

  return saludos.some(s =>
    t === s || t.startsWith(s + ' ') || t.endsWith(' ' + s) || t.includes(' ' + s + ' ')
  );
}

function esAgradecimiento(texto) {
  if (!texto) return false;
  const t = normalizarTexto(texto);

  const arr = [
    'gracias', 'muchas gracias', 'mil gracias',
    'te agradezco', 'agradecido', 'agradecida',
    'muy agradecido', 'muy agradecida',
    'thanks', 'thank you',
    'genial', 'excelente',
    'gracias cayetano', 'gracias cayetanito',
    'muchas gracias cayetano', 'muchas gracias cayetanito'
  ];

  return arr.some(x => t.includes(x));
}

function esDespedida(texto) {
  if (!texto) return false;
  const t = normalizarTexto(texto);

  const arr = [
    'chau', 'chao', 'chao',
    'bye', 'adios', 'hasta luego',
    'nos vemos', 'hasta pronto',
    'me voy', 'me retiro',
    'hasta manana', 'hasta mañana',
    'buenas noches', 'que tenga buen dia', 'que tenga buen dia'
  ];

  return arr.some(x => t.includes(x));
}

function esPreguntaIdentidad(texto) {
  if (!texto) return false;
  const t = normalizarTexto(texto);

  const arr = [
    'quien eres', 'quien es',
    'como te llamas', 'como se llama', 'como se llama usted',
    'como te llaman', 'como t llaman',
    'cual es tu nombre', 'cual es su nombre',
    'tu nombre', 'su nombre',
    'q eres', 'que eres',
    'que es esto', 'con quien hablo',
    'eres un robot', 'eres un bot', 'eres humano',
    'eres una persona', 'eres real',
    'que tipo de bot eres',

    'eres cayetano', 'eres cayetanito',
    'te llamas cayetano', 'te llamas cayetanito',
    'tu nombre es cayetano', 'tu nombre es cayetanito',
    'eres el bot cayetano', 'eres el bot cayetanito',

    'quien es cayetano', 'quien es cayetanito',
    'quien eres cayetano', 'quien eres cayetanito',
    'como te llamas cayetano', 'como te llamas cayetanito'
  ];

  return arr.some(x => t.includes(x) || t === x);
}

function esPreguntaCitas(texto) {
  if (!texto) return false;
  const t = normalizarTexto(texto);

  const arr = [
    'citas', 'cita',
    'quiero saber mis citas', 'quiero ver mis citas',
    'mis citas', 'mis citas pendientes',
    'citas futuras', 'citas programadas', 'proximas citas',
    'cuando tengo cita', 'que citas tengo',
    'consultar citas', 'ver citas', 'revisar citas',
    'informacion de citas',
    'horario de cita', 'fecha de cita',
    'mi cita medica', 'mis citas medicas',
    'consulta medica', 'atencion medica',
    'cuando me toca',
    'que dia tengo cita', 'cuando me toca mi cita',
    'tengo cita', 'tengo citas',
    'ver mi cita', 'ver mis citas',
    'quiero consultar mis citas'
  ];

  return arr.some(x => t.includes(x));
}

function esPreguntaResultadosLab(texto) {
  if (!texto) return false;
  const t = normalizarTexto(texto);

  const arr = [
    'laboratorio', 'lab',
    'mis resultados',
    'resultados de laboratorio', 'resultados del laboratorio',
    'examenes', 'mis examenes',
    'analisis', 'mis analisis',
    'orden de laboratorio', 'ordenes de laboratorio',
    'ver resultados', 'ver mis resultados',
    'consultar resultados', 'consultar laboratorio',
    'quiero ver mis resultados',
    'quiero consultar mis resultados',
    'tengo resultados', 'ya salieron mis resultados',
    'mis resultados de laboratorio',
    'resultado de examen', 'resultados de examenes'
  ];

  return arr.some(x => t.includes(x));
}

function esRespuestaCierre(texto) {
  if (!texto) return false;
  const t = normalizarTexto(texto);

  const arr = [
    'no', 'no gracias', 'muchas gracias', 'gracias',
    'eso es todo', 'eso es todo gracias', 'eso seria todo', 'nada mas',
    'ya no', 'ya no deseo', 'ya no deseo informacion', 'ya no quiero',
    'ya no quiero informacion', 'no quiero', 'no quiero informacion', 'no deseo',
    'no deseo informacion', 'no necesito nada', 'no necesito nada mas', 'no quiero mas informacion',
    'quiero salir', 'salir', 'cancelar', 'adios',
    'chau', 'chao', 'chaou', 'bye',
    'hasta luego', 'nos vemos', 'me retiro', 'gracias bye',
    'gracias adios', 'no thanks', 'no thank you'
  ];

  return arr.some(x =>
    t === x || t.startsWith(x + ' ') || t.endsWith(' ' + x) || t.includes(' ' + x + ' ')
  );
}

function esRespuestaAfirmativa(texto) {
  if (!texto) return false;
  const t = normalizarTexto(texto);

  const arr = [
    'si', 'si por favor', 'si necesito',
    'claro', 'por supuesto',
    'dale', 'bueno',
    'de acuerdo', 'esta bien',
    'ok', 'okay',
    'perfecto', 'excelente'
  ];

  return arr.some(x => t === x || t.includes(x));
}

function yaSeUsoOpcion(chatId, opcion) {
  return estadosConversacion[chatId]?.opcionesUsadas?.includes(opcion) || false;
}

function marcarOpcionUsada(chatId, opcion) {
  if (!estadosConversacion[chatId]) return;
  if (!estadosConversacion[chatId].opcionesUsadas) {
    estadosConversacion[chatId].opcionesUsadas = [];
  }
  if (!estadosConversacion[chatId].opcionesUsadas.includes(opcion)) {
    estadosConversacion[chatId].opcionesUsadas.push(opcion);
  }
}

async function validarPacientePorDocumento(nroDocumento) {
  let pool;
  try {
    pool = await sql.connect(dbConfig);
    const result = await pool.request()
     .input('dni', sql.VarChar, String(nroDocumento || '').trim())
      .query(`
     SELECT
  p.PRINOMBR + ' ' + COALESCE(p.SEGNOMBR, '') + ' ' + p.APEPATER + ' ' + p.APEMATER AS NOMBRE_COMPLETO,
  p.TELFCELU,
  p.CODPERSO,
  d.CODTIPOD,
  d.DETALLED AS NRO_DOCUMENTO
        FROM SIGEHOV2GENE.GENE.PERSONA p WITH(NOLOCK)
        INNER JOIN SIGEHOV2GENE.GENE.DOCXPER d
          ON p.CODPERSO = d.CODPERSO
       WHERE d.DETALLED = @dni
  AND d.ESTADOAD = '1'
  AND p.ESTADORG = '1'
      `);

    return result.recordset?.[0] || null;
  } catch (error) {
    console.error('[TG] Error validando paciente:', error);
    return null;
  } finally {
    try { if (pool) await pool.close(); } catch {}
  }
}

function esDocumentoValido(texto) {
  return /^\d{8,12}$/.test(String(texto || '').trim());
}

function limpiarSesiones() {
  const ahora = Date.now();
  Object.keys(estadosConversacion).forEach((chatId) => {
    const st = estadosConversacion[chatId];
    if (!st) return;
    if (ahora - st.timestamp > 600000) {
      try {
        if (st.timeoutId) clearTimeout(st.timeoutId);
      } catch {}
      delete estadosConversacion[chatId];
    }
  });
}

setInterval(limpiarSesiones, 600000);

module.exports = {
  normalizarTexto,
  esSaludo,
  esAgradecimiento,
   esDespedida,
  esPreguntaIdentidad,
  esPreguntaCitas,
  esPreguntaResultadosLab,
  esRespuestaCierre,
  esRespuestaAfirmativa,
  yaSeUsoOpcion,
  marcarOpcionUsada,
  validarPacientePorDocumento,
  limpiarSesiones,
  esDocumentoValido,
  estadosConversacion,
  ESTADOS,
};