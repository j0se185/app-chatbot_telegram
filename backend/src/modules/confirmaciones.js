require('dotenv').config();
const sql = require('mssql');
const repo = require('./notificacionesRepo');

const {
  obtenerDetalleCitaPorClave,
  formatearFecha,
  formatearHora,
} = require('./citas');

async function logConfirmacionMySQL({
  nro_documento,
  chat_id,
  coProgci,
  codEpicb,
  respuesta,
}) {
  // por ahora no rompe aunque luego lo conectes a confirmLog.js
  return {
    ok: true,
    nro_documento,
    chat_id,
    coProgci,
    codEpicb,
    respuesta,
  };
}

const dbConfirm = {
  server: process.env.DB_SIGEHO_SERVER,
  user: process.env.DB_SIGEHO_USER,
  password: process.env.DB_SIGEHO_PASSWORD,
  database: 'SIGEHOV2PERS',
  options: {
    encrypt: process.env.DB_ENCRYPT === 'true',
    trustServerCertificate: process.env.DB_TRUST_SERVER_CERTIFICATE === 'true',
    enableArithAbort: true,
    connectTimeout: 30000,
    requestTimeout: 30000
  },
  pool: { max: 20, min: 0, idleTimeoutMillis: 30000 }
};

async function registrarConfirmacionMSSQL({
  cita,
  estado,
  observacion,
}) {
  const situacct =
    estado === 'CONFIRMA' ? '000001' :
    estado === 'RECHAZA' ? '000002' :
    null;

  if (!situacct) {
    throw new Error('Estado inválido para confirmación');
  }

  try {
    const pool = await sql.connect(dbConfirm);

    // Replica la lógica de periodos del flujo WhatsApp
    const NROPERIO = String(
      cita?.nroPeriodo ||
      cita?.NROPERIO ||
      new Date().getFullYear()
    ).trim().padEnd(4, ' ').slice(0, 4);

    const NROVERSI = String(
      cita?.nroVersi ||
      cita?.NROVERSI ||
      '000'
    ).trim().padEnd(3, ' ').slice(0, 3);

    const NRPPROCI = String(
      cita?.nrpProci ||
      cita?.NRPPROCI ||
      NROPERIO.trim()
    ).trim().padEnd(4, ' ').slice(0, 4);

    const NRVPROCI = String(
      cita?.nrvProci ||
      cita?.NRVPROCI ||
      NROVERSI.trim()
    ).trim().padEnd(3, ' ').slice(0, 3);

    const CODORGAN = String(process.env.CODORGAN || '01').padEnd(2, ' ').slice(0, 2);
    const CODINSTI = String(process.env.CODINSTI || '01').padEnd(2, ' ').slice(0, 2);
    const CODSEDEI = String(process.env.CODSEDEI || '01').padEnd(2, ' ').slice(0, 2);

    const COPROGCI = String(
      cita?.CODPRGCI ||
      cita?.coProgci ||
      ''
    ).trim().padEnd(7, ' ').slice(0, 7);

const rawCodEpicb = String(
  cita?.CODEPICB ??
  cita?.codEpicb ??
  ''
).trim();

const CODEPICB = rawCodEpicb
  ? rawCodEpicb.padStart(7, '0').slice(0, 7)
  : ''.padEnd(7, ' ');

const NRPEPICB = String(
  cita?.NRPEPICB ??
  cita?.nroPeriodo ??
  ''
).trim().padEnd(4, ' ').slice(0, 4);

const SITUACCT = String(situacct).padEnd(6, ' ').slice(0, 6);

  const TPATTELE =
  situacct === '000001' ? 'CONF  ' :
  situacct === '000002' ? 'CANCE ' :
  situacct === '000003' ? 'NOCON ' :
  null;

const OBSERVTEL =
  observacion == null ? null : String(observacion).slice(0, 5);

    const AUCDUSCR = String(
      cita?.AUCDUSCR ||
      process.env.AUCDUSCR ||
      '001548'
    ).slice(0, 50);

    const AUPCIPCR = String(
      cita?.AUPCIPCR ||
      process.env.AUPCIPCR ||
      '127.0.0.1'
    ).slice(0, 60);

    const req = pool.request();
    req.input('CODORGAN', sql.Char(2), CODORGAN);
    req.input('CODINSTI', sql.Char(2), CODINSTI);
    req.input('CODSEDEI', sql.Char(2), CODSEDEI);
    req.input('NROPERIO', sql.Char(4), NROPERIO);
    req.input('NROVERSI', sql.Char(3), NROVERSI);
    req.input('NRPPROCI', sql.Char(4), NRPPROCI);
    req.input('NRVPROCI', sql.Char(3), NRVPROCI);
    req.input('COPROGCI', sql.Char(7), COPROGCI);
    req.input('CODEPICB', sql.Char(7), CODEPICB);
    req.input('NRPEPICB', sql.Char(4), NRPEPICB);
    req.input('SITUACCT', sql.Char(6), SITUACCT);
   req.input('TPATTELE', sql.Char(6), TPATTELE);
    req.input('OBSERVTEL', sql.VarChar(5), OBSERVTEL);
    req.input('AUCDUSCR', sql.VarChar(50), AUCDUSCR);
    req.input('AUPCIPCR', sql.VarChar(60), AUPCIPCR);
    req.output('CODECICA', sql.Char(7));

    await req.execute('SIGEHOV2PERS.GEPE.USP_DECITACT_INSERT_15092022');
    return true;
  } finally {
    try { await sql.close(); } catch {}
  }
}

async function markCitaInDb(codCita, chatId, situacct = '000003', observacion = 'nocon') {
  const cita = await repo.obtenerPendientePorCodCita?.(codCita, chatId);

  if (!cita) {
    throw new Error(`No se encontró información de la cita ${codCita} para marcar en DB`);
  }

  const citaDb = {
    ...cita,
    coProgci: cita.coProgci || cita.cod_cita || codCita,
    CODPRGCI: cita.CODPRGCI || cita.coProgci || cita.cod_cita || codCita,
    codEpicb: cita.codEpicb || cita.CODEPICB,
    CODEPICB: cita.CODEPICB || cita.codEpicb,
    nroPeriodo: cita.nroPeriodo || cita.NROPERIO,
    NROPERIO: cita.NROPERIO || cita.nroPeriodo,
    nroVersi: cita.nroVersi || cita.NROVERSI || '000',
    NROVERSI: cita.NROVERSI || cita.nroVersi || '000',
    nrpProci: cita.nrpProci || cita.NRPPROCI || cita.nroPeriodo || cita.NROPERIO,
    NRPPROCI: cita.NRPPROCI || cita.nrpProci || cita.nroPeriodo || cita.NROPERIO,
    nrvProci: cita.nrvProci || cita.NRVPROCI || cita.nroVersi || cita.NROVERSI || '000',
    NRVPROCI: cita.NRVPROCI || cita.nrvProci || cita.nroVersi || cita.NROVERSI || '000',
    NRPEPICB: cita.NRPEPICB || cita.nroPeriodo || cita.NROPERIO,
  };

  if (situacct === '000003') {
    try {
      const pool = await sql.connect(dbConfirm);

      const NROPERIO = String(
        citaDb?.nroPeriodo ||
        citaDb?.NROPERIO ||
        new Date().getFullYear()
      ).trim().padEnd(4, ' ').slice(0, 4);

      const NROVERSI = String(
        citaDb?.nroVersi ||
        citaDb?.NROVERSI ||
        '000'
      ).trim().padEnd(3, ' ').slice(0, 3);

      const NRPPROCI = String(
        citaDb?.nrpProci ||
        citaDb?.NRPPROCI ||
        NROPERIO.trim()
      ).trim().padEnd(4, ' ').slice(0, 4);

      const NRVPROCI = String(
        citaDb?.nrvProci ||
        citaDb?.NRVPROCI ||
        NROVERSI.trim()
      ).trim().padEnd(3, ' ').slice(0, 3);

      const CODORGAN = String(process.env.CODORGAN || '01').padEnd(2, ' ').slice(0, 2);
      const CODINSTI = String(process.env.CODINSTI || '01').padEnd(2, ' ').slice(0, 2);
      const CODSEDEI = String(process.env.CODSEDEI || '01').padEnd(2, ' ').slice(0, 2);

      const COPROGCI = String(
        citaDb?.CODPRGCI ||
        citaDb?.coProgci ||
        codCita ||
        ''
      ).trim().padEnd(7, ' ').slice(0, 7);

      const rawCodEpicb = String(
        citaDb?.CODEPICB ??
        citaDb?.codEpicb ??
        ''
      ).trim();

      const CODEPICB = rawCodEpicb
        ? rawCodEpicb.padStart(7, '0').slice(0, 7)
        : ''.padEnd(7, ' ');

      const NRPEPICB = String(
        citaDb?.NRPEPICB ??
        citaDb?.nroPeriodo ??
        ''
      ).trim().padEnd(4, ' ').slice(0, 4);

      const SITUACCT = String(situacct).padEnd(6, ' ').slice(0, 6);
      const TPATTELE = 'NOCON ';
      const OBSERVTEL = observacion == null ? null : String(observacion).slice(0, 5);

      const AUCDUSCR = String(
        citaDb?.AUCDUSCR ||
        process.env.AUCDUSCR ||
        '001548'
      ).slice(0, 50);

      const AUPCIPCR = String(
        citaDb?.AUPCIPCR ||
        process.env.AUPCIPCR ||
        '127.0.0.1'
      ).slice(0, 60);

      const req = pool.request();
      req.input('CODORGAN', sql.Char(2), CODORGAN);
      req.input('CODINSTI', sql.Char(2), CODINSTI);
      req.input('CODSEDEI', sql.Char(2), CODSEDEI);
      req.input('NROPERIO', sql.Char(4), NROPERIO);
      req.input('NROVERSI', sql.Char(3), NROVERSI);
      req.input('NRPPROCI', sql.Char(4), NRPPROCI);
      req.input('NRVPROCI', sql.Char(3), NRVPROCI);
      req.input('COPROGCI', sql.Char(7), COPROGCI);
      req.input('CODEPICB', sql.Char(7), CODEPICB);
      req.input('NRPEPICB', sql.Char(4), NRPEPICB);
      req.input('SITUACCT', sql.Char(6), SITUACCT);
      req.input('TPATTELE', sql.Char(6), TPATTELE);
      req.input('OBSERVTEL', sql.VarChar(5), OBSERVTEL);
      req.input('AUCDUSCR', sql.VarChar(50), AUCDUSCR);
      req.input('AUPCIPCR', sql.VarChar(60), AUPCIPCR);
      req.output('CODECICA', sql.Char(7));

      await req.execute('SIGEHOV2PERS.GEPE.USP_DECITACT_INSERT_15092022');
      return true;
    } finally {
      try { await sql.close(); } catch {}
    }
  }

  throw new Error(`SITUACCT no soportado en markCitaInDb: ${situacct}`);
}

function construirTextoConfirmacion({ cita, estado }) {
  const codigo = cita?.coProgci || '';
  const servicio = cita?.servicio || 'SU CITA';
  const fecha = formatearFecha(cita?.fecha_cita);
  const hora = formatearHora(cita?.hora_cita);

  if (estado === 'CONFIRMA') {
    return `✅ Confirmación registrada exitosamente para su cita con Código ${codigo} de ${servicio} el ${fecha} a las ${hora}. ¡Gracias!`;
  }

  return `❌ Hemos registrado que no podrá asistir a su cita con Código ${codigo} de ${servicio} el ${fecha} a las ${hora}.`;
}

async function procesarConfirmacionTelegram({
  cod_perso,
  nro_documento,
  chatId,
  username,
  coProgci,
  codEpicb,
  nroPeriodo,
  resp,
}) {
  const estado = resp === 'SI' ? 'CONFIRMA' : 'RECHAZA';

const citaPendiente = await repo.obtenerPendientePorCodCita?.(coProgci, chatId);

if (!citaPendiente) {
  throw new Error(`No se encontró pendiente activo para la cita ${coProgci}`);
}

const cita = {
  ...citaPendiente,
  coProgci: citaPendiente.cod_cita || coProgci,
  codEpicb: citaPendiente.codEpicb || codEpicb,
  nroPeriodo,
  nro_documento,
  cod_perso,
};

await logConfirmacionMySQL({
  nro_documento,
  chat_id: String(chatId),
  coProgci,
  codEpicb,
  respuesta: estado,
});

  await registrarConfirmacionMSSQL({
    cita,
    estado,
    observacion: null,
  });

//  CERRAR PENDIENTE
try {
  await repo.cerrarPendienteRespuesta?.({
    codCita: cita.coProgci || cita.cod_cita,
    chatId,
    respuesta: resp === 'SI' ? 'SI' : 'NO'
  });

  console.log('[PENDIENTES] cerrado -> chat', chatId, 'cod_cita', cita.coProgci || cita.cod_cita);

} catch (e) {
  console.error('[PENDIENTES] error cerrando:', e.message);
}

  return {
    ok: true,
    estado,
    cita,
    texto: construirTextoConfirmacion({ cita, estado }),
  };
}

module.exports = {
  logConfirmacionMySQL,
  registrarConfirmacionMSSQL,
  procesarConfirmacionTelegram,
  markCitaInDb,
};