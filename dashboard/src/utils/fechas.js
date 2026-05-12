const dayjs = require('dayjs');

function normalizarFecha(s) {
  if (!s) return '';
  s = String(s).trim();

  if (/^\d{4}-\d{2}\-\d{2}$/.test(s)) return s;

  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;

  return s;
}

function validarFechas(req) {
  return validarFechasFromFilters(req.query || {});
}

function validarFechasFromFilters(filtros = {}) {
  const dRaw = normalizarFecha(filtros.desde);
  const hRaw = normalizarFecha(filtros.hasta);

  const hoy = dayjs().startOf('day');

  let desde = dRaw ? dayjs(dRaw).startOf('day') : hoy;
  let hasta = hRaw ? dayjs(hRaw).endOf('day') : desde.add(30, 'day').endOf('day');

  if (!desde.isValid() || !hasta.isValid()) {
    const err = new Error('Parámetros de fecha inválidos (use YYYY-MM-DD).');
    err.status = 400;
    throw err;
  }

  if (desde.isAfter(hasta)) {
    const tmp = desde;
    desde = hasta.startOf('day');
    hasta = tmp.endOf('day');
  }

  return { desde, hasta };
}

module.exports = {
  validarFechas,
  validarFechasFromFilters,
};