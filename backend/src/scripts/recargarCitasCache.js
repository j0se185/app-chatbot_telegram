//node src\scripts\recargarCitasCache.js 2026-04-27 2026-04-30
require('dotenv').config();

const { obtenerCitasPorRango } = require('../modules/citas');
const { upsertCitaCache } = require('../modules/citasCache');

async function main() {
  const desde = process.argv[2];
  const hasta = process.argv[3];

  if (!desde || !hasta) {
    console.log('Uso: node src\\scripts\\recargarCitasCache.js YYYY-MM-DD YYYY-MM-DD');
    process.exit(1);
  }

  console.log(`[RECARGAR_CITAS_CACHE] Consultando citas desde ${desde} hasta ${hasta}...`);

  const citas = await obtenerCitasPorRango({ desde, hasta });

  let guardadas = 0;

  for (const cita of citas) {
    if (!cita?.cod_perso || !cita?.coProgci || !cita?.fecha_cita) continue;

    await upsertCitaCache(cita);
    guardadas++;
  }

  console.log(`[RECARGAR_CITAS_CACHE] OK. Leídas: ${citas.length}, guardadas/actualizadas: ${guardadas}`);
  process.exit(0);
}

main().catch((e) => {
  console.error('[RECARGAR_CITAS_CACHE] ERROR:', e?.message || e);
  process.exit(1);
});