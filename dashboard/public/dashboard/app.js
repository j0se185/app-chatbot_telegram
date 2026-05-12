// =========================
// Dashboard Citas Médicas
// Vista única: detalle + KPIs
// =========================
import { crearPaginacion } from './js/paginacion.js';
import { fetchDetalle, fetchCoberturaTelegram } from '/public/js/api.js';
import { renderCoberturaKpis, renderCoberturaRows } from '/public/js/render.js';
import { computeKpisFromDetalle, renderKpis, aplicarClasesKpis } from './js/kpis.js';
import {
  renderDetalle,
  escapeHtml,
  normalizeRespuesta,
  respuestaBadgeHtml,
  estadoEntregaHtml,
  getRowPriorityClass
} from './js/detalleRender.js';
import { initTabs } from './js/tabs.js';
import { crearFiltros } from './js/filtros.js';
import { loadEspecialidades } from './js/combos.js';

// libs externas
dayjs.locale('es');

const BASE_URL = window.location.origin;
const qs = (s) => document.querySelector(s);

const AUTOREFRESH_MS = 10000;
const RANGE_DAYS = 90;

let autoTimer = null;
let filtroRespuestaCard = '';

let currentPage = 1;
let pageSize = 30;
let totalRows = 0;

const paginacion = crearPaginacion({
  qs,
  getCurrentPage: () => currentPage,
  setCurrentPage: (v) => currentPage = v,
  getPageSize: () => pageSize,
  setPageSize: (v) => pageSize = v,
  getTotalRows: () => totalRows,
  setTotalRows: (v) => totalRows = v,
  onChange: () => fetchAllAndRender()
});

const filtros = crearFiltros({
  qs,
  dayjs,
  rangeDays: RANGE_DAYS,
  buildQuery,
  baseUrl: BASE_URL,
  getFiltroRespuestaCard: () => filtroRespuestaCard,
  setFiltroRespuestaCard: (v) => filtroRespuestaCard = v,
  fetchAllAndRender: () => fetchAllAndRender()
});

window.limpiarFiltro = filtros.limpiarFiltro;

// ----------------- utils -----------------
function buildQuery(params) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '') sp.set(k, v);
  });
  return sp.toString();
}



// ----------------- data flow -----------------

async function fetchAllAndRender() {
 const p = filtros.getFormParams();

 filtros.setExportLinks(p);
filtros.renderFiltrosActivos(p);

  try {
    const { rows, total } = await fetchDetalle(
  p,
  filtroRespuestaCard,
  currentPage,
  pageSize
);

    totalRows = total;

paginacion.updatePageInfo(total);
paginacion.updatePaginationControls();

   renderDetalle(qs, rows);
    renderKpis(qs, computeKpisFromDetalle(rows));

    await loadEspecialidades({
  qs,
  baseUrl: BASE_URL,
  buildQuery,
  params: p
});
   const data = await fetchCoberturaTelegram(p);
if (data?.ok) {
  renderCoberturaKpis(data.kpis);
  renderCoberturaRows(data.rows);
}

    qs('#debugBox').textContent = '';

  } catch (e) {
    qs('#debugBox').textContent = `Error: ${e?.message || e}`;
   renderDetalle(qs, []);
  }
}

// ----------------- filtros por KPI -----------------
async function aplicarFiltroRespuestaDesdeCard(respuesta) {
  filtroRespuestaCard = respuesta || '';

  const p = filtros.getFormParams();
 filtros.renderFiltrosActivos(p);
currentPage = 1;
  try {
    const urlDet = `${BASE_URL}/api/reportes/citas-detalle?` + buildQuery({
      desde: p.desde,
      hasta: p.hasta,
      vigentes: p.vigentes,
      especialidad: p.especialidad,
      medico: p.medico,
      estado_entrega: p.estado_entrega,
      respuesta: filtroRespuestaCard,
      search: p.search,
    page: currentPage,
pageSize,
      order: 'p.fecha_cita DESC, p.hora_cita DESC, p.cod_cita DESC'
    });

const rd = await fetch(urlDet);
const json = rd.ok ? await rd.json() : { rows: [] };
const rowsDet = json.rows || [];

totalRows = json.total ?? json.count ?? json.totalRows ?? rowsDet.length;

paginacion.updatePageInfo(totalRows);
paginacion.updatePaginationControls();

renderDetalle(qs, rowsDet);
renderKpis(qs, computeKpisFromDetalle(rowsDet));
    qs('#debugBox').textContent = '';
  } catch (e) {
    qs('#debugBox').textContent = `Excepción en filtro por card: ${e?.message || e}`;
  }
}

// ----------------- auto refresh -----------------
function startAutoRefresh() {
  stopAutoRefresh();
  if (document.visibilityState !== 'visible') return;
  autoTimer = setInterval(refreshEntregaRespuesta, AUTOREFRESH_MS);
}

function stopAutoRefresh() {
  if (autoTimer) {
    clearInterval(autoTimer);
    autoTimer = null;
  }
}

async function refreshEntregaRespuesta() {
  if (document.visibilityState !== 'visible') return;

 const p = filtros.getFormParams();

  try {
    const urlRpt = `${BASE_URL}/api/reportes/citas-detalle?` + buildQuery({
      desde: p.desde,
      hasta: p.hasta,
      vigentes: p.vigentes,
      especialidad: p.especialidad,
      medico: p.medico,
      search: p.search,
      page: 1,
      pageSize: 50000,
      order: 'p.fecha_cita DESC, p.hora_cita DESC, p.cod_cita DESC'
    });

    const r = await fetch(urlRpt);
    if (!r.ok) return;

    const rows = (await r.json())?.rows || [];

    for (const it of rows) {
      const cod = String(it.cod_cita ?? '');
      if (!cod) continue;

      const tr = document.querySelector(`tbody#tbodyDetalle tr[data-cod="${cod}"]`);
      if (!tr) continue;

      const tdEntrega = tr.querySelector('td.col-entrega');
      const tdFechaEnvio = tr.querySelector('td.col-fecha-envio');
      const tdFechaRespuesta = tr.querySelector('td.col-fecha-respuesta');
      const tdRespuesta = tr.querySelector('td.col-respuesta');

      const newEntrega = (it.detalle_entrega ?? '').toString();

      const fe = (it.fecha_envio ?? it.fecha_entrega ?? '').toString();
      const newFechaEnvio = fe ? `${fe.slice(0,10)} ${fe.slice(11,19)}` : '';

      const fr = (it.fecha_cierre ?? '').toString();
      const newFechaRespuesta = fr ? `${fr.slice(0,10)} ${fr.slice(11,19)}` : '';

      const newRespuesta = (it.respuesta ?? it.respuesta_final ?? '').toString().toUpperCase();

      tr.className = getRowPriorityClass(it);

      if (tdEntrega) tdEntrega.innerHTML = estadoEntregaHtml(newEntrega);

      if (tdFechaEnvio && tdFechaEnvio.textContent !== newFechaEnvio) {
        tdFechaEnvio.textContent = newFechaEnvio;
      }

      if (tdFechaRespuesta && tdFechaRespuesta.textContent !== newFechaRespuesta) {
        tdFechaRespuesta.textContent = newFechaRespuesta;
      }

      if (tdRespuesta) {
        const actualResp = normalizeRespuesta(tdRespuesta.dataset.respuesta || tdRespuesta.textContent || '');
        if (actualResp !== newRespuesta) {
          tdRespuesta.dataset.respuesta = newRespuesta;
          tdRespuesta.innerHTML = respuestaBadgeHtml(newRespuesta);
        }
      }
    }
  } catch {}
}

function updateStickyTableHeaderOffset() {
  const nav = document.querySelector('.navbar.sticky-top');
  const filtros = document.querySelector('.sticky-filtros');
  const tabla = document.querySelector('#bloqueTabla');

  if (!tabla) return;

  const navH = nav ? nav.getBoundingClientRect().height : 0;
  const filtrosH = filtros ? filtros.getBoundingClientRect().height : 0;

  const top = Math.ceil(navH + filtrosH + 8);
  document.documentElement.style.setProperty('--table-head-top', `${top}px`);
}

paginacion.resetPagination();
// ----------------- init -----------------
document.addEventListener('DOMContentLoaded', () => {
  filtros.setTodayRange();
  initTabs({
  qs,
  getFormParams: filtros.getFormParams,
  fetchCoberturaTelegram
});
  fetchAllAndRender();
  paginacion.initPaginationEvents();

  aplicarClasesKpis(qs);

qs('#btnAplicar').addEventListener('click', () => {
  paginacion.resetPagination();
  fetchAllAndRender();
});

qs('#btnLimpiar').addEventListener('click', () => {
  filtros.limpiarFormulario();
  fetchAllAndRender();
});

  qs('#kpiCards').addEventListener('click', (ev) => {
    const card = ev.target.closest('.card.kpi');
    if (!card) return;

    const title = (card.querySelector('.kpi-title')?.textContent || '').trim().toLowerCase();

    if (title.includes('no contestó')) return aplicarFiltroRespuestaDesdeCard('NO CONTESTÓ');
    if (title.includes('no asistirá')) return aplicarFiltroRespuestaDesdeCard('NO');
    if (title.includes('pendientes')) return aplicarFiltroRespuestaDesdeCard('PENDIENTE');
    if (title.includes('confirmó')) return aplicarFiltroRespuestaDesdeCard('SI');
    if (title.includes('total')) {
      qs('#f_estado_entrega').value = '';
      filtroRespuestaCard = '';
      return fetchAllAndRender();
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      startAutoRefresh();
    } else {
      stopAutoRefresh();
    }
  });

  startAutoRefresh();
});

// ----------------- tiempo real -----------------
const socket = io();

socket.on('nueva_cita', (cita) => {
  const tbody = document.querySelector('#tbodyDetalle');
  if (!tbody) return;

  const respuesta = normalizeRespuesta(cita.respuesta ?? cita.respuesta_final ?? '');

  const fechaEnvioRaw = (cita.fecha_envio ?? cita.fecha_entrega ?? '').toString();
  const fechaEnvio = fechaEnvioRaw
    ? `${fechaEnvioRaw.slice(0,10)} ${fechaEnvioRaw.slice(11,19)}`
    : '';

  const fechaRespuestaRaw = (cita.fecha_cierre ?? '').toString();
  const fechaRespuesta = fechaRespuestaRaw
    ? `${fechaRespuestaRaw.slice(0,10)} ${fechaRespuestaRaw.slice(11,19)}`
    : '';

  const tr = document.createElement('tr');
  tr.setAttribute('data-cod', cita.cod_cita ?? '');
  tr.className = getRowPriorityClass(cita);

  tr.innerHTML = `
    <td class="col-cod-cita flash-new-cod">${escapeHtml(cita.cod_cita ?? '')}</td>
    <td>${escapeHtml((cita.fecha_cita ?? '').toString().slice(0,10))}</td>
    <td>${escapeHtml((cita.hora ?? cita.hora_cita ?? '').toString().slice(0,5))}</td>
    <td>${escapeHtml(cita.especialidad ?? '')}</td>
    <td>${escapeHtml(cita.actividad ?? '')}</td>
    <td>${escapeHtml(cita.medico ?? '')}</td>
    <td>${escapeHtml(cita.paciente ?? '')}</td>
    <td>${escapeHtml(cita.nro_documento ?? '')}</td>
    <td>${escapeHtml(cita.nro_cel ?? '')}</td>
    <td class="col-entrega">${estadoEntregaHtml(cita.detalle_entrega)}</td>
    <td class="col-fecha-envio">${escapeHtml(fechaEnvio)}</td>
    <td class="col-fecha-respuesta">${escapeHtml(fechaRespuesta)}</td>
    <td class="col-respuesta" data-respuesta="${escapeHtml(respuesta)}">${respuestaBadgeHtml(respuesta)}</td>
  `;

  tbody.prepend(tr);

  const maxRows = pageSize || 30;
while (tbody.children.length > maxRows) {
  tbody.removeChild(tbody.lastElementChild);
}

  const tdCod = tr.querySelector('.col-cod-cita');
  if (tdCod) {
    setTimeout(() => tdCod.classList.remove('flash-new-cod'), 3000);
  }

  const kTotal = document.querySelector('#k_total');
  if (kTotal) {
    const actual = parseInt(kTotal.textContent.replace(/\D/g, '')) || 0;
    kTotal.textContent = (actual + 1).toLocaleString('es-PE');
  }
});


function actualizarTopCabeceraTabla() {
  const filtros = document.querySelector('.sticky-filtros');
  if (!filtros) return;

  const rect = filtros.getBoundingClientRect();

  document.documentElement.style.setProperty(
    '--table-head-top',
    `${Math.max(0, rect.bottom)}px`
  );
}

window.addEventListener('load', actualizarTopCabeceraTabla);
window.addEventListener('resize', actualizarTopCabeceraTabla);
window.addEventListener('scroll', actualizarTopCabeceraTabla, { passive: true });