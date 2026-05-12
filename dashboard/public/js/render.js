export function renderCoberturaKpis(k = {}) {
  document.querySelector('#kc_total').textContent = k.total_citas || 0;
  document.querySelector('#kc_contactables').textContent = k.contactables || 0;
  document.querySelector('#kc_no_contactables').textContent = k.no_contactables || 0;
  document.querySelector('#kc_pct').textContent = (k.cobertura_pct || 0) + '%';
}

export function renderCoberturaRows(rows = []) {
  const tbody = document.querySelector('#tbodyCobertura');
  if (!tbody) return;

  tbody.innerHTML = rows.map(r => `
    <tr>
      <td>${r.fecha_cita?.slice(0,10) || ''}</td>
      <td>${r.hora_cita || ''}</td>
      <td>${r.especialidad || ''}</td>
      <td>${r.medico || ''}</td>
      <td>${r.paciente || ''}</td>
      <td>${r.nro_documento || ''}</td>
      <td>${r.nro_cel || ''}</td>
      <td>${r.motivo || 'Sin Telegram'}</td>
    </tr>
  `).join('');
}