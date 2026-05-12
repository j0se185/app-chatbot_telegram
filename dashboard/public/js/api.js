const BASE_URL = window.location.origin;

export async function fetchDetalle(p, filtroRespuestaCard, currentPage, pageSize) {
  const url = `${BASE_URL}/api/reportes/citas-detalle?` + new URLSearchParams({
    ...p,
    respuesta: filtroRespuestaCard,
    page: currentPage,
    pageSize
  });

  const r = await fetch(url);
  const json = r.ok ? await r.json() : { rows: [] };

  return {
    rows: json.rows || [],
    total: json.total ?? json.count ?? json.totalRows ?? 0
  };
}

export async function fetchCoberturaTelegram(p) {
  const url = `${BASE_URL}/api/reportes/cobertura-telegram?` + new URLSearchParams({
    ...p,
    page: 1,
    pageSize: 30
  });

  const r = await fetch(url);
  return r.ok ? await r.json() : null;
}