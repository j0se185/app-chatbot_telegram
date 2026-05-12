
// Servicio para leer logs de confirmaciones/notificaciones.
// Construye un mapa por código de cita para saber si fue enviado,
// entregado o aún no enviado, según los eventos registrados en el log.
const fs = require('fs');

const LOG_PATH = process.env.CONFIRM_LOG_PATH || '';

function buildDeliveryMapFromLog() {
  const map = Object.create(null);

  if (!LOG_PATH) return map;

  let text;

  try {
    text = fs.readFileSync(LOG_PATH, 'utf8');
  } catch {
    return map;
  }

  const lines = text.split(/\r?\n/);

  const tagRe = /^\s*\[(?<ts>.+?)\]\s*\[(?<tag>[A-Z]+)\]\s*(?<rest>.*)$/i;

  const codExtractors = [
    /(?:^|\s)cod\s*[:=]\s*(\d{5,})\b/i,
    /(?:^|\s)codprgci\s*[:=]\s*(\d{5,})\b/i,
    /(?:^|\s)co\s*progci\s*[:=]\s*(\d{5,})\b/i,
  ];

  for (const ln of lines) {
    const m = tagRe.exec(ln);
    if (!m) continue;

    const tag = (m.groups.tag || '').toUpperCase();
    const rest = m.groups.rest || '';

    let cod = null;

    for (const rex of codExtractors) {
      const hit = rex.exec(rest);
      if (hit) {
        cod = hit[1];
        break;
      }
    }

    if (!cod) continue;

    if (!map[cod]) {
      map[cod] = { sent: false, ackMax: 0 };
    }

    if (tag === 'SEND') {
      map[cod].sent = true;
      continue;
    }

    if (tag === 'ACK' || tag === 'STATUS' || tag === 'MESSAGE-RECEIPT') {
      let ackNum = NaN;

      const mEq = /ack\s*[:=]\s*(\d)/i.exec(rest);

      if (mEq) ackNum = parseInt(mEq[1], 10);
      else if (/READ|SEEN/i.test(rest)) ackNum = 3;
      else if (/DELIVERY|DELIVERED/i.test(rest)) ackNum = 2;
      else if (/SERVER|SENT/i.test(rest)) ackNum = 1;

      if (!Number.isNaN(ackNum) && ackNum > map[cod].ackMax) {
        map[cod].ackMax = ackNum;
      }
    }
  }

  return map;
}

function deliveryStateFrom(sent, ackMax) {
  if (!sent) return 'NO_ENVIADO';
  if (ackMax >= 2) return 'ENTREGADO';
  return 'ENVIADO';
}

function getLogPath() {
  return LOG_PATH;
}

module.exports = {
  buildDeliveryMapFromLog,
  deliveryStateFrom,
  getLogPath,
};  