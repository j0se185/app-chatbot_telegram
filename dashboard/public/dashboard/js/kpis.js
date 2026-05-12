export function computeKpisFromDetalle(rows = []) {
  const total = rows.length;
  let confirmo = 0;
  let noAsistira = 0;
  let noContesto = 0;
  let pendientes = 0;

  rows.forEach(r => {
    const ans = (r.respuesta ?? r.respuesta_final ?? '').toString().toUpperCase();

    if (ans === 'SI') confirmo++;
    else if (ans === 'NO') noAsistira++;
    else if (ans === 'NO CONTESTÓ') noContesto++;
    else if (ans === 'PENDIENTE') pendientes++;
  });

  return { total, confirmo, noAsistira, noContesto, pendientes };
}

export function renderKpis(qs, { total, confirmo, noAsistira, noContesto, pendientes }) {
  qs('#k_total').textContent = total.toLocaleString('es-PE');
  qs('#k_confirmo').textContent = confirmo.toLocaleString('es-PE');
  qs('#k_noasistira').textContent = noAsistira.toLocaleString('es-PE');
  qs('#k_nocontesto').textContent = noContesto.toLocaleString('es-PE');
  qs('#k_pendientes').textContent = pendientes.toLocaleString('es-PE');
}

export function aplicarClasesKpis(qs) {
  qs('#k_nocontesto')?.closest('.card.kpi')?.classList.add('kpi-nocontesto');
  qs('#k_noasistira')?.closest('.card.kpi')?.classList.add('kpi-no');
  qs('#k_pendientes')?.closest('.card.kpi')?.classList.add('kpi-pendientes');
  qs('#k_confirmo')?.closest('.card.kpi')?.classList.add('kpi-confirmo');
  qs('#k_total')?.closest('.card.kpi')?.classList.add('kpi-total');
}