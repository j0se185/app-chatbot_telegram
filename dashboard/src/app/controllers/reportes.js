///// src/app/controllers/reportes.js
const http = require('http');
const https = require('https');
const { URL } = require('url');
const { buildCitasExcel } = require('../../utils/excel');
const { getCitasDetalle } = require('../../services/reportes.service');

const {
  getCoberturaTelegram,
} = require('../../services/coberturaTelegram.service');



// 🔗 Función que ya tienes para leer “citas SIN notificar” (desde KPIs/LOG)
const { getCitasSinNotificarRaw } = require('./kpis');

const {
  getCitasDetalleRaw,
} = require('../../services/citasDetalle.service');

const ENABLE_KPI_FALLBACK = false;

// ====== helpers HTTP (fallback opcional) ======
function httpGetJson(urlStr) {
  return new Promise((resolve, reject) => {
    const url = new URL(urlStr);
    const lib = url.protocol === 'https:' ? https : http;

    const req = lib.get(url, (res) => {
      let data = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          if (res.statusCode < 200 || res.statusCode >= 300) {
            return reject(new Error(`HTTP ${res.statusCode} on ${urlStr}`));
          }
          const json = JSON.parse(data);
          resolve(json);
        } catch (e) { reject(e); }
      });
    });

    req.on('error', reject);
    req.end();
  });
}

function buildQuery(params = {}) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '') sp.set(k, v);
  });
  return sp.toString();
}

async function fetchDetalleViaHttp(req, filtros) {
  const rows = await getCitasDetalleRaw(filtros);

  return {
    rows,
    total: rows.length,
  };
}

function devError(res, tag, err, extra = null) {
  console.error(`[${tag}]`, err && err.stack || err);
  if (extra) console.error(`[${tag}] extra:`, extra);
  if (process.env.NODE_ENV === 'development') {
    return res.status(500).json({
      ok: false,
      error: err?.message || 'INTERNAL_ERROR',
      stack: err?.stack,
      extra
    });
  }
  return res.status(500).json({ ok: false, error: 'INTERNAL_ERROR' });
}

function pickFiltros(req) {
  return {
    desde: req.query.desde,
    hasta: req.query.hasta,
    vigentes: req.query.vigentes,
    especialidad: req.query.especialidad,
    medico: req.query.medico,
    respuesta: req.query.respuesta,
    estado_entrega: req.query.estado_entrega,
    search: req.query.search
  };
}

function pickPagination(req) {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const pageSize = Math.max(parseInt(req.query.pageSize, 10) || 30, 1);
  const offset = (page - 1) * pageSize;

  return { page, pageSize, offset };
}

// ====== handlers (detalle notificadas) ======
exports.citasDetalle = async (req, res) => {
  const filtros = pickFiltros(req);
  const { page, pageSize, offset } = pickPagination(req);

  try {
    const { rows, total } = await getCitasDetalle(
      filtros,
      {
        limit: pageSize,
        offset,
        order: req.query.order || 'p.fecha_cita DESC, p.hora_cita DESC, p.cod_cita DESC'
      }
    );

    return res.json({ ok: true, total, page, pageSize, rows });
  } catch (primaryErr) {
    if (!ENABLE_KPI_FALLBACK) {
      return devError(res, 'reports.citas-detalle:primary', primaryErr);
    }
    try {
      const { rows, total } = await fetchDetalleViaHttp(req, filtros);
      return res.json({ ok: true, total, page, pageSize, rows, note: 'fallback_kpi' });
    } catch (fallbackErr) {
      return devError(res, 'reports.citas-detalle:fallback', fallbackErr, { primary: primaryErr.message });
    }
  }
};

exports.citasDetalleCsv = async (req, res) => {
  const filtros = pickFiltros(req);
  try {
    const { rows } = await getCitasDetalle(
      filtros,
      { limit: 5000, offset: 0, order: 'p.fecha_cita DESC, p.hora_cita DESC, p.cod_cita DESC' }
    );

    const headers = [
      'cod_cita','fecha_cita','hora','Actividad','especialidad',
      'medico','hc','paciente','documento_identidad','nro_cel','estado','fecha_envio','respuesta'
    ];
    const esc = (v='') => {
      const s = String(v ?? '');
      return /[",\n]/.test(s) ? `"${s.replace(/"/g,'""')}"` : s;
    };

    const lines = [];
    lines.push(headers.join(','));
    for (const r of rows) {
      const fe = (r.fecha_envio ?? r.fecha_entrega ?? '').toString();
      const fechaEnvioFull = fe ? `${fe.slice(0,10)} ${fe.slice(11,19)}` : '';

      lines.push([
        esc(r.cod_cita),
        esc(r.fecha_cita),
        esc(r.hora ?? r.hora_cita ?? ''),
        esc(r.actividad),
        esc(r.especialidad),
        esc(r.medico),
        esc(r.hc),
        esc(r.paciente),
        esc(r.nro_documento),
        esc(r.nro_cel),
        esc(String(r.detalle_entrega || '').toUpperCase()),
        esc(fechaEnvioFull),
        esc(String(r.respuesta ?? r.respuesta_final ?? '').toUpperCase()),
      ].join(','));
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="citas-detalle.csv"');
    res.send(lines.join('\n'));
  } catch (primaryErr) {
    return devError(res, 'reports.citas-detalle.csv:primary', primaryErr);
  }
};

exports.citasDetalleXlsx = async (req, res) => {
  const filtros = pickFiltros(req);
  try {
    const { rows } = await getCitasDetalle(
      filtros,
      { limit: 5000, offset: 0, order: 'p.fecha_cita DESC, p.hora_cita DESC, p.cod_cita DESC'}
    );
    const wb = await buildCitasExcel(rows, filtros);

    res.setHeader('Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="citas-detalle.xlsx"');

    await wb.xlsx.write(res);
    res.end();
  } catch (primaryErr) {
    return devError(res, 'reports.citas-detalle.xlsx:primary', primaryErr);
  }
};

// ✅ Citas SIN notificar (JSON, uso actual del front)
exports.citasSinNotificar = async (req, res) => {
  const filtros = pickFiltros(req);
  try {
    const rows = await getCitasSinNotificarRaw(filtros);
    return res.json({ ok: true, total: rows.length, rows });
  } catch (err) {
    return devError(res, 'reports.citas-sin-notificar', err);
  }
};

exports.coberturaTelegram = async (req, res) => {
  const filtros = pickFiltros(req);
  const { page, pageSize, offset } = pickPagination(req);

  try {
    const { kpis, total, rows } = await getCoberturaTelegram(
      filtros,
      {
        limit: pageSize,
        offset,
      }
    );

    return res.json({
      ok: true,
      kpis,
      total,
      page,
      pageSize,
      rows,
    });
  } catch (err) {
    return devError(res, 'reports.cobertura-telegram', err);
  }
};

// ✅ SSE: stream “en vivo” para la pestaña de pendientes
const STREAM_MS = 5000; // 5 s
exports.streamPendientes = async (req, res) => {
  // Cabeceras SSE
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');

  // Evita timeout de algunos proxies
  res.flushHeaders?.();

  // Función para emitir un “tick” con los datos actuales
  const pushTick = async () => {
    try {
      const filtros = pickFiltros(req);
      const rows = await getCitasSinNotificarRaw(filtros);
      res.write(`event: tick\n`);
      res.write(`data: ${JSON.stringify({ rows })}\n\n`);
    } catch (e) {
      // En caso de error, enviamos un mensaje y dejamos que el navegador reintente la conexión
      res.write(`event: tick\n`);
      res.write(`data: {"rows":[]}\n\n`);
    }
  };

  // Primer envío inmediato
  await pushTick();

  // Intervalo regular
  const timer = setInterval(pushTick, STREAM_MS);

  // Limpieza al cerrar
  req.on('close', () => {
    clearInterval(timer);
    try { res.end(); } catch {}
  });
};

// demo
exports.sample = async (_req, res) => {
  res.json({ ok: true, sample: true, msg: 'Demo disponible' });
};
