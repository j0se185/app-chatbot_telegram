export function crearFiltros({
  qs,
  dayjs,
  rangeDays,
  buildQuery,
  baseUrl,
  getFiltroRespuestaCard,
  setFiltroRespuestaCard,
  fetchAllAndRender
}) {
  function normalizeDateVal(v) {
    if (!v) return '';

    const s = String(v).trim();

    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;

    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
    if (m) return `${m[3]}-${m[2]}-${m[1]}`;

    const d = dayjs(s);
    return d.isValid() ? d.format('YYYY-MM-DD') : '';
  }

  function setTodayRange() {
    const hoy = dayjs().format('YYYY-MM-DD');
    const mas90 = dayjs().add(rangeDays, 'day').format('YYYY-MM-DD');

    qs('#f_desde').value = hoy;
    qs('#f_hasta').value = mas90;
  }

  function getFormParams() {
    let desde = normalizeDateVal(qs('#f_desde').value);
    let hasta = normalizeDateVal(qs('#f_hasta').value);
    const hoy = dayjs().format('YYYY-MM-DD');

    if (!desde && !hasta) {
      desde = hoy;
      hasta = dayjs(hoy).add(rangeDays, 'day').format('YYYY-MM-DD');
    } else if (!desde && hasta) {
      hasta = dayjs(hasta).isValid()
        ? hasta
        : dayjs(hoy).add(rangeDays, 'day').format('YYYY-MM-DD');

      desde = dayjs(hasta).subtract(rangeDays, 'day').format('YYYY-MM-DD');
    } else if (desde && !hasta) {
      hasta = dayjs(desde).add(rangeDays, 'day').format('YYYY-MM-DD');
    }

    if (dayjs(hasta).isBefore(dayjs(desde))) {
      hasta = dayjs(desde).add(rangeDays, 'day').format('YYYY-MM-DD');
    }

    qs('#f_desde').value = desde;
    qs('#f_hasta').value = hasta;

    return {
      desde,
      hasta,
      vigentes: 'true',
      especialidad: qs('#f_especialidad').value,
      medico: qs('#f_medico').value,
      estado_entrega: (qs('#f_estado_entrega').value || '').toUpperCase(),
      search: qs('#f_search').value
    };
  }

  function setExportLinks(params) {
    const q = buildQuery(params);
    qs('#btnXlsx').href = `${baseUrl}/api/reportes/citas-detalle.xlsx?${q}`;
  }

  function renderFiltrosActivos(p) {
    const chips = [];
    const filtroRespuestaCard = getFiltroRespuestaCard();

    if (filtroRespuestaCard) {
      chips.push(`<div class="filtro-chip" onclick="limpiarFiltro('respuesta')">Respuesta: ${filtroRespuestaCard} ✕</div>`);
    }

    if (p.estado_entrega) {
      chips.push(`<div class="filtro-chip" onclick="limpiarFiltro('estado')">Estado: ${p.estado_entrega} ✕</div>`);
    }

    if (p.especialidad) {
      chips.push(`<div class="filtro-chip" onclick="limpiarFiltro('especialidad')">Especialidad: ${p.especialidad} ✕</div>`);
    }

    if (p.medico) {
      chips.push(`<div class="filtro-chip" onclick="limpiarFiltro('medico')">Médico: ${p.medico} ✕</div>`);
    }

    if (p.search) {
      chips.push(`<div class="filtro-chip" onclick="limpiarFiltro('search')">Buscar: ${p.search} ✕</div>`);
    }

    qs('#filtrosActivos').innerHTML = chips.join('');
  }

  function limpiarFiltro(tipo) {
    if (tipo === 'respuesta') setFiltroRespuestaCard('');
    if (tipo === 'estado') qs('#f_estado_entrega').value = '';
    if (tipo === 'especialidad') qs('#f_especialidad').value = '';
    if (tipo === 'medico') qs('#f_medico').value = '';
    if (tipo === 'search') qs('#f_search').value = '';

    fetchAllAndRender();
  }

  function limpiarFormulario() {
    setTodayRange();
    qs('#f_especialidad').value = '';
    qs('#f_medico').value = '';
    qs('#f_estado_entrega').value = '';
    qs('#f_search').value = '';
    setFiltroRespuestaCard('');
  }

  return {
    normalizeDateVal,
    setTodayRange,
    getFormParams,
    setExportLinks,
    renderFiltrosActivos,
    limpiarFiltro,
    limpiarFormulario
  };
}