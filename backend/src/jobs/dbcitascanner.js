// src/jobs/dbcitascanner.js
// shim de compatibilidad → redirige al job nuevo

const { startAutoRecordatorios } = require('./autoRecordatorios');

function compat(getClient) {
  try { console.info('[DB-CITAS-SCANNER] módulo deprecado. redirigiendo a startAutoRecordatorios().'); } catch {}
  return startAutoRecordatorios(getClient);
}

compat.start = startAutoRecordatorios;
compat.startDbCitasScanner = startAutoRecordatorios;
compat.startAutoRecordatorios = startAutoRecordatorios;

module.exports = compat;
module.exports.default = compat;
