const {
  obtenerCitasProximas,
  obtenerCitasPorRango,
  obtenerDetalleCitaPorClave,
  obtenerCitasIncrementales,
} = require('./sigeho/citasSigehoRepo');

const {
  obtenerPacientePorDocumento,
  contarPersonasActivasPorCelular,
} = require('./sigeho/pacientesSigehoRepo');

function pad2(v) {
  return String(v).padStart(2, '0');
}

function formatearFecha(fecha) {
  if (!fecha) return '';

  if (typeof fecha === 'string') {
    const m = fecha.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  }

  const d = new Date(fecha);
  if (isNaN(d)) return '';

  return `${pad2(d.getUTCDate())}/${pad2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
}

function formatearHora(hora) {
  if (!hora) return '';

  if (typeof hora === 'string' && hora.includes(':')) {
    return hora.slice(0, 5);
  }

  const d = new Date(hora);
  if (!isNaN(d)) {
    return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
  }

  return String(hora);
}

function calcularTurno(hora) {
  const hhmm = formatearHora(hora);
  if (!hhmm) return '';

  const m = String(hhmm).match(/^(\d{2}):(\d{2})$/);
  if (!m) return '';

  const horas = Number(m[1]);
  const minutos = Number(m[2]);

  if (Number.isNaN(horas) || Number.isNaN(minutos)) return '';

  const totalMin = horas * 60 + minutos;

  const iniManana = 7 * 60;
  const finManana = 12 * 60 + 59;
  const iniTarde = 13 * 60;
  const finTarde = 19 * 60;

  if (totalMin >= iniManana && totalMin <= finManana) return 'MAÑANA';
  if (totalMin >= iniTarde && totalMin <= finTarde) return 'TARDE';

  return '';
}

module.exports = {
  contarPersonasActivasPorCelular,
  obtenerCitasProximas,
  obtenerCitasPorRango,
  obtenerDetalleCitaPorClave,
  obtenerPacientePorDocumento,
  formatearFecha,
  formatearHora,
  calcularTurno,
  obtenerCitasIncrementales,
};