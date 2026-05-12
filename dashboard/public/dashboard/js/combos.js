export async function loadEspecialidades({ qs, baseUrl, buildQuery, params }) {
  try {
    const url = `${baseUrl}/api/kpis/citas-por-especialidad-turno?` +
      buildQuery({
        desde: params.desde,
        hasta: params.hasta,
        vigentes: params.vigentes
      });

    const r = await fetch(url);
    if (!r.ok) return;

    const rows = (await r.json())?.rows || [];
    const set = new Set(rows.map(x => x.especialidad).filter(Boolean));
    const sel = qs('#f_especialidad');
    const curr = sel.value;

    sel.innerHTML = `<option value="">(Todas)</option>` +
      Array.from(set).sort().map(v => `<option>${v}</option>`).join('');

    if (curr && set.has(curr)) sel.value = curr;
  } catch (_) {}
}