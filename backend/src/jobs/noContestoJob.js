const repo = require('../modules/notificacionesRepo');
const { markCitaInDb } = require('../modules/confirmaciones');

const TIMEOUT_MS = Number(process.env.NO_RESPONSE_TIMEOUT_MS || 14400000);
// Tiempo máximo de espera para que el paciente responda antes de marcar NO CONTESTÓ
// 14400000 ms = 14400 segundos = 240 minutos = 4 horas

async function runNoContestoJob() {
const pendientes = await repo.obtenerPendientesVencidos(TIMEOUT_MS);

  for (const p of pendientes) {
    try {
      console.log('[NO-CONTESTO] procesando cita', p.cod_cita);

      await markCitaInDb(p.cod_cita, p.chat_id, '000003', 'nocon');

      await repo.cerrarPendienteNoContesto(p.cod_cita);

    } catch (err) {
      console.error('[NO-CONTESTO] error:', err.message);
    }
  }
}

module.exports = { runNoContestoJob };