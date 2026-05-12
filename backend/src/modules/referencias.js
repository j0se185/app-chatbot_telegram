// src/modules/referencias.js
const http = require('http');
const moment = require('moment');

const API_REFERENCIAS_URL =
  process.env.API_REFERENCIAS_URL ||
  'http://192.168.8.18:8084/api/referencia/consultaReferencia';

const ESTABLECIMIENTO_DESTINO_FIJO =
  process.env.ESTABLECIMIENTO_DESTINO_FIJO || '7633';

const TIPO_DOCUMENTO_FIJO =
  process.env.TIPO_DOCUMENTO_FIJO || '1';

const FMT_IN = 'DD-MM-YYYY';

function nz(v) {
  if (v === null || v === undefined) return '-';
  const s = String(v).trim();
  return s === '' ? '-' : s;
}

function upperOrDash(v) {
  const s = nz(v);
  return s === '-' ? s : s.toUpperCase();
}

function iconoEstado(estado) {
  const e = String(estado || '').trim().toUpperCase();

  if (e === 'ACEPTADO') return '🟢';
  if (e === 'PACIENTE RECIBIDO') return '🟢';
  if (e === 'CONTRAREFERIDO') return '🔵';
  if (e === 'EN TRÁMITE') return '🟡';
  if (e === 'RECHAZADO' || e === 'RECHAZADA') return '🔴';
  if (e === 'OBSERVADO' || e === 'OBSERVADA') return '🟠';

  return '⚪';
}

function mensajeOrientacionEstado(estado) {
  const e = String(estado || '').trim().toUpperCase();

  if (
    e === 'OBSERVADO' ||
    e === 'OBSERVADA' ||
    e === 'RECHAZADO' ||
    e === 'RECHAZADA'
  ) {
    return '⚠️ <b>Estimado paciente, acérquese a su centro de salud para recibir orientación sobre su referencia.</b>';
  }

  return null;
}
function renderLinea(ref) {
  const nRef = nz(ref.numeroReferencia);
  const estado = upperOrDash(ref.estado);
  const csOrigen = nz(ref.establecimientoOrigen);
  const especialidad = upperOrDash(ref.especialidad);
  const fechaEnvio = nz(ref.fechaEnvio);
  const orientacion = mensajeOrientacionEstado(estado);

  const lineas = [
    `📄 <b>Ref: ${nRef}</b>`,
    `📅 <b>Fecha:</b> ${fechaEnvio}`,
    `🔎 <b>Estado:</b> ${iconoEstado(estado)} ${estado}`,
    `🏥 <b>Origen:</b> ${csOrigen}`,
    `🩺 <b>Especialidad:</b> ${especialidad}`,
  ];

  if (orientacion) {
    lineas.push('');
    lineas.push(orientacion);
  }

  return lineas.join('\n');
}

function httpGetJson(url, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'chatbot_t/1.0',
        Connection: 'close',
      },
    }, (res) => {
      let raw = '';

      res.setEncoding('utf8');

      res.on('data', chunk => {
        raw += chunk;
      });

      res.on('end', () => {
        try {
          const data = JSON.parse(raw || '{}');
          resolve({
            statusCode: res.statusCode || 0,
            data,
            raw,
          });
        } catch (e) {
          reject(new Error(`RESPUESTA_INVALIDA_JSON: ${raw.slice(0, 300)}`));
        }
      });
    });

    req.setTimeout(timeoutMs, () => {
      req.destroy(new Error('TIMEOUT'));
    });

    req.on('error', (err) => {
      reject(err);
    });
  });
}

async function consultarReferencias(dni) {
  try {
    const dniLimpio = String(dni || '').trim();

    console.log(`[REFERENCIAS] Consultando DNI: ${dniLimpio}`);

    const url = new URL(API_REFERENCIAS_URL);
    url.searchParams.set('establecimientoDestino', ESTABLECIMIENTO_DESTINO_FIJO);
    url.searchParams.set('numerodocumento', dniLimpio);
    url.searchParams.set('tipodocumento', TIPO_DOCUMENTO_FIJO);
    url.searchParams.set('pagina', '1');
    url.searchParams.set('limite', '100');

    const { statusCode, data } = await httpGetJson(url.toString(), 15000);

    console.log('[REFERENCIAS] statusCode:', statusCode);

    const codigo = String(data?.codigo || '').trim();
    const listaRaw = data?.datos?.datos;

    if (codigo === '6000' || !Array.isArray(listaRaw) || listaRaw.length === 0) {
      return [
        'ℹ️ <b>Estado de referencias</b>',
        `DNI: ${dniLimpio}`,
        '',
        'No se encontraron referencias médicas registradas.',
      ].join('\n');
    }

   const ANIO_REFERENCIAS = Number(process.env.ANIO_REFERENCIAS || moment().year());

const referencias = listaRaw
  .map(it => it?.data)
  .filter(Boolean)
  .filter(ref => {
    const f = moment(ref.fechaEnvio, FMT_IN, true);
    return f.isValid() && f.year() === ANIO_REFERENCIAS;
  });

if (!referencias.length) {
      return [
        'ℹ️ <b>Estado de referencias</b>',
        `DNI: ${dniLimpio}`,
        '',
        'No se encontraron referencias médicas registradas.',
      ].join('\n');
    }

    referencias.sort((a, b) => {
      const A = moment(a.fechaEnvio, FMT_IN, true);
      const B = moment(b.fechaEnvio, FMT_IN, true);

      if (A.isValid() && B.isValid()) return B.valueOf() - A.valueOf();
      if (A.isValid()) return -1;
      if (B.isValid()) return 1;
      return 0;
    });

    const cuerpo = referencias.map(renderLinea).join('\n\n──────────────\n\n');

    return [
      'ℹ️ <b>Estado de referencias</b>',
      `DNI: ${dniLimpio}`,
      '',
      cuerpo,
    ].join('\n');

  } catch (error) {
    console.error('[REFERENCIAS] error:', error?.message || error);

    return [
      'ℹ️ <b>Estado de referencias</b>',
      `DNI: ${String(dni || '').trim()}`,
      '',
      `No fue posible consultar el servicio de referencias.\n<code>${String(error?.message || 'SIN_DETALLE')}</code>`,
    ].join('\n');
  }
}

module.exports = { consultarReferencias };