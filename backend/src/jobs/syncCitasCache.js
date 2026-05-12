// src/jobs/syncCitasCache.js
require('dotenv').config();


const { obtenerCitasProximas, obtenerCitasIncrementales } = require('../modules/citas');
const { obtenerUltimaSync, guardarUltimaSync } = require('../modules/syncEstado');
const {
  upsertCitaCache,
  desactivarCitasCacheNoEncontradas,
} = require('../modules/citasCache');

const SYNC_HOURS = Number(process.env.CITAS_CACHE_SYNC_HOURS || 72);

function claveCita(cita) {
  const coProgci = String(cita.coProgci || '').trim();
  const codEpicb = String(cita.codEpicb || '').trim();
  const nroPeriodo = String(cita.nroPeriodo || '').trim();

  return [coProgci, coProgci, codEpicb, nroPeriodo].join('|');
}

function formatSqlDateTimeLocal(d) {
  const x = new Date(d);
  const pad = (n) => String(n).padStart(2, '0');

  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())} ${pad(x.getHours())}:${pad(x.getMinutes())}:${pad(x.getSeconds())}`;
}

async function syncCitasCache(logger = console) {
  try {
    const citas = await obtenerCitasProximas({ horas: SYNC_HOURS });

    if (!Array.isArray(citas)) {
      logger.warn('[CITAS_CACHE] obtenerCitasProximas no devolvió arreglo');
      return { ok: false, total: 0 };
    }

    let insertadas = 0;
    const clavesVigentes = [];

  const CHUNK_SIZE = 200;

for (let i = 0; i < citas.length; i += CHUNK_SIZE) {
  const chunk = citas.slice(i, i + CHUNK_SIZE);

  await Promise.all(
    chunk.map(async (cita) => {
      if (!cita?.cod_perso || !cita?.coProgci || !cita?.fecha_cita) return;

      await upsertCitaCache(cita);
      clavesVigentes.push(claveCita(cita));
      insertadas++;
    })
  );

  // 🔥 libera el event loop
  await new Promise(res => setImmediate(res));
}

let desactivadas = 0;

const LIMITE_DESACTIVACION_SEGURA = Number(
  process.env.CITAS_CACHE_MAX_DESACTIVAR_CLAVES || 1000
);

const DESACTIVACION_SEGURA_HORAS = Number(
  process.env.CITAS_CACHE_MAX_DESACTIVAR_HOURS || 168
);

if (clavesVigentes.length > 0) {
  if (
    SYNC_HOURS <= DESACTIVACION_SEGURA_HORAS &&
    clavesVigentes.length <= LIMITE_DESACTIVACION_SEGURA
  ) {
    const r = await desactivarCitasCacheNoEncontradas(clavesVigentes, {
      horas: SYNC_HOURS,
    });

    desactivadas = r?.affectedRows || 0;
  } else {
    logger.warn(
      `[CITAS_CACHE] se omite desactivación masiva. horas=${SYNC_HOURS}, claves=${clavesVigentes.length}, limiteHoras=${DESACTIVACION_SEGURA_HORAS}, limiteClaves=${LIMITE_DESACTIVACION_SEGURA}`
    );
  }
}

    logger.info(
      `[CITAS_CACHE] sync OK. Leídas: ${citas.length}, guardadas/actualizadas: ${insertadas}, desactivadas: ${desactivadas}`
    );

    return {
      ok: true,
      total: citas.length,
      procesadas: insertadas,
      desactivadas,
    };
  } catch (e) {
    logger.error('[CITAS_CACHE] error sync:', e?.message || e);
    return { ok: false, error: e?.message || String(e) };
  }
}

async function syncCitasCacheIncremental(logger = console) {
  const nombreSync = 'citas_cache_incremental';
  const lookbackMin = Number(process.env.CITAS_CACHE_INCREMENTAL_LOOKBACK_MINUTES || 10);

  try {
    const ultima = await obtenerUltimaSync(nombreSync);

    const desde = ultima
      ? new Date(new Date(ultima).getTime() - lookbackMin * 60 * 1000)
      : new Date(Date.now() - lookbackMin * 60 * 1000);

 const desdeSql = formatSqlDateTimeLocal(desde);

const citas = await obtenerCitasIncrementales({
  desdeSync: desdeSql,
  horas: SYNC_HOURS,
});

    if (!Array.isArray(citas)) {
      logger.warn('[CITAS_CACHE][INC] obtenerCitasIncrementales no devolvió arreglo');
      return { ok: false, total: 0 };
    }

    let procesadas = 0;
    const CHUNK_SIZE = 100;

    for (let i = 0; i < citas.length; i += CHUNK_SIZE) {
      const chunk = citas.slice(i, i + CHUNK_SIZE);

      await Promise.all(
        chunk.map(async (cita) => {
          if (!cita?.cod_perso || !cita?.coProgci || !cita?.fecha_cita) return;

          await upsertCitaCache(cita);
          procesadas++;
        })
      );

      await new Promise(res => setImmediate(res));
    }

    await guardarUltimaSync(nombreSync, new Date());

    logger.info(
      `[CITAS_CACHE][INC] sync OK. Leídas: ${citas.length}, procesadas: ${procesadas}, desde=${desdeSql}`
    );

    return {
      ok: true,
      total: citas.length,
      procesadas,
    };
  } catch (e) {
    logger.error('[CITAS_CACHE][INC] error sync:', e?.message || e);
    return { ok: false, error: e?.message || String(e) };
  }
}

function startSyncCitasCache(logger = console) {
  const fullIntervalMs = Number(
    process.env.CITAS_CACHE_FULL_SYNC_INTERVAL_MS || 3600000
  );

  const incIntervalMs = Number(
    process.env.CITAS_CACHE_INCREMENTAL_INTERVAL_MS || 120000
  );

  syncCitasCache(logger);
  syncCitasCacheIncremental(logger);

  setInterval(() => {
    syncCitasCache(logger);
  }, fullIntervalMs);

  setInterval(() => {
    syncCitasCacheIncremental(logger);
  }, incIntervalMs);

  logger.info(`[CITAS_CACHE] FULL activo cada ${fullIntervalMs}ms; horizonte ${SYNC_HOURS}h`);
  logger.info(`[CITAS_CACHE][INC] activo cada ${incIntervalMs}ms; horizonte ${SYNC_HOURS}h`);
}

module.exports = {
  syncCitasCache,
  syncCitasCacheIncremental,
  startSyncCitasCache,
};