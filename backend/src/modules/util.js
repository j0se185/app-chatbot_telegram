// src/modules/util.js
// utilidades comunes

import dayjs from 'dayjs';
import utc from 'dayjs-plugin-utc';
dayjs.extend(utc);

export function hoy() {
  return dayjs().format('YYYY-MM-DD');
}

export function ahora() {
  return dayjs().format('YYYY-MM-DD HH:mm:ss');
}

export function normalizarTelefono(raw) {
  if (!raw) return '';
  return String(raw).replace(/[^\d+]/g, '');
}

export function parseFecha(fechaStr) {
  // espera 'YYYY-MM-DD' o 'YYYY-MM-DDTHH:mm:ss'
  return dayjs(fechaStr);
}
