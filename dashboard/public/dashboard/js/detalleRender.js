export function escapeHtml(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function normalizeRespuesta(v) {
  return (v ?? '').toString().trim().toUpperCase();
}

export function respuestaBadgeHtml(v) {
  const resp = normalizeRespuesta(v);

  if (resp === 'SI') return `<span class="resp-text resp-si">SI</span>`;
  if (resp === 'NO') return `<span class="resp-text resp-no">NO</span>`;
  if (resp === 'PENDIENTE') return `<span class="resp-text resp-pendiente">PENDIENTE</span>`;
  return `<span class="resp-text resp-nocontesto">NO CONTESTÓ</span>`;
}

export function estadoEntregaHtml(v) {
  const e = (v || '').toUpperCase();

  if (e === 'ENVIADO') return `<span class="estado-text estado-enviado">ENVIADO</span>`;
  if (e === 'RESPONDIÓ') return `<span class="estado-text estado-respondio">RESPONDIÓ</span>`;
  if (e === 'CERRADO') return `<span class="estado-text estado-cerrado">VENCIDO</span>`;
  if (e === 'ERROR') return `<span class="estado-text estado-error">ERROR</span>`;

  return escapeHtml(e);
}

export function getRowPriorityClass(r) {
  const estado = (r.detalle_entrega || '').toString().toUpperCase();
  const respuesta = (r.respuesta || r.respuesta_final || '').toString().toUpperCase();

  if (estado === 'ERROR') return 'row-error';
  if (respuesta === 'NO CONTESTÓ') return 'row-nocontesto';
  if (respuesta === 'NO') return 'row-no';

  return '';
}

function sortByFechaHoraDesc(rows) {
  const val = (r) => `${(r.fecha_cita || r.fecha || '').slice(0,10)} ${(r.hora || r.hora_cita || '').slice(0,5)}`;
  return rows.slice().sort((a, b) => val(b).localeCompare(val(a)));
}

function getPrioridadFila(r) {
  const estado = (r.detalle_entrega || '').toString().toUpperCase();
  const respuesta = (r.respuesta || r.respuesta_final || '').toString().toUpperCase();

  if (estado === 'ERROR') return 5;
  if (respuesta === 'NO CONTESTÓ') return 4;
  if (respuesta === 'NO') return 3;
  if (respuesta === 'SI') return 2;
  if (respuesta === 'PENDIENTE') return 1;
  return 0;
}

function ordenarDetallePorPrioridad(rows) {
  return rows.slice().sort((a, b) => {
    const pa = getPrioridadFila(a);
    const pb = getPrioridadFila(b);

    if (pb !== pa) return pb - pa;

    const fa = `${(a.fecha_envio || a.fecha_cita || '').toString().slice(0,10)} ${(a.hora || a.hora_cita || '').toString().slice(0,5)}`;
    const fb = `${(b.fecha_envio || b.fecha_cita || '').toString().slice(0,10)} ${(b.hora || b.hora_cita || '').toString().slice(0,5)}`;
    return fb.localeCompare(fa);
  });
}

export function renderDetalle(qs, rows = []) {
  const sorted = ordenarDetallePorPrioridad(sortByFechaHoraDesc(rows));

  qs('#tbodyDetalle').innerHTML = sorted.map(r => {
    const fe = (r.fecha_envio ?? r.fecha_entrega ?? '').toString();
    const fechaEnvio = fe ? `${fe.slice(0,10)} ${fe.slice(11,19)}` : '';

    const fr = (r.fecha_cierre ?? '').toString();
    const fechaRespuesta = fr ? `${fr.slice(0,10)} ${fr.slice(11,19)}` : '';

    const respuesta = normalizeRespuesta(r.respuesta ?? r.respuesta_final ?? '');
    const rowClass = getRowPriorityClass(r);

    return `
      <tr data-cod="${escapeHtml(r.cod_cita ?? '')}" class="${rowClass}">
        <td class="col-cod-cita">${escapeHtml(r.cod_cita ?? '')}</td>
        <td>${escapeHtml((r.fecha_cita ?? '').toString().slice(0,10))}</td>
        <td>${escapeHtml((r.hora ?? r.hora_cita ?? '').toString().slice(0,5))}</td>
        <td>${escapeHtml(r.especialidad ?? '')}</td>
        <td>${escapeHtml(r.actividad ?? '')}</td>
        <td>${escapeHtml(r.medico ?? '')}</td>
        <td>${escapeHtml(r.paciente ?? '')}</td>
        <td>${escapeHtml(r.nro_documento ?? '')}</td>
        <td>${escapeHtml(r.nro_cel ?? '')}</td>
        <td class="col-entrega">${estadoEntregaHtml(r.detalle_entrega)}</td>
        <td class="col-fecha-envio">${escapeHtml(fechaEnvio)}</td>
        <td class="col-fecha-respuesta">${escapeHtml(fechaRespuesta)}</td>
        <td class="col-respuesta" data-respuesta="${escapeHtml(respuesta)}">${respuestaBadgeHtml(respuesta)}</td>
      </tr>
    `;
  }).join('');
}