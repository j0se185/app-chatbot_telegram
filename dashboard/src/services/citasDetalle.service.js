// Servicio de detalle de citas.
// Obtiene citas desde SIGEHOV2, valida filtros de fecha,
// enriquece cada cita con su estado de entrega según logs,
// y permite listar citas aún no notificadas aplicando filtros.

const {
  buildDeliveryMapFromLog,
  deliveryStateFrom,
} = require('./logConfirmaciones.service');

const {
  validarFechasFromFilters,
} = require('../utils/fechas');

const {
  obtenerCitasSinNotificarDesdeCache,
  obtenerCitasDetalleDesdeCache,
} = require('../repos/mysql/citasCacheMysqlRepo');

function enriquecerConEntrega(rows = []) {
  const map = buildDeliveryMapFromLog();

  return rows.map(r => {
    const rec = map[String(r.cod_cita)] || { sent: false, ackMax: 0 };

    return {
      ...r,
      detalle_entrega: deliveryStateFrom(rec.sent, rec.ackMax),
    };
  });
}

async function obtenerCitasDetalle({ desde, hasta, soloVigentes }) {
  const rows = await obtenerCitasDetalleDesdeCache({
    desde,
    hasta,
    soloVigentes,
  });

  return enriquecerConEntrega(rows);
}

async function getCitasDetalleRaw(filtros = {}) {
  const soloVigentes = String(filtros.vigentes ?? 'true') === 'true';
  const { desde, hasta } = validarFechasFromFilters(filtros);

  return obtenerCitasDetalle({ desde, hasta, soloVigentes });
}

async function getCitasSinNotificarRaw(filtros = {}) {
  const soloVigentes = String(filtros.vigentes ?? 'true') === 'true';
  const { desde, hasta } = validarFechasFromFilters(filtros);

  const rowsBase = await obtenerCitasSinNotificarDesdeCache({
    desde,
    hasta,
    soloVigentes,
  });

  const esp = (filtros.especialidad || '').trim();
  const med = (filtros.medico || '').trim().toLowerCase();
  const q = (filtros.search || '').trim().toLowerCase();

  return rowsBase.filter(r => {
    if (esp && (r.especialidad || '') !== esp) return false;

    if (med) {
      const h = (r.medico || '').toLowerCase();
      if (!h.includes(med)) return false;
    }

    if (q) {
      const hay = `${r.paciente || ''} ${r.nro_documento || ''} ${r.cod_cita || ''}`.toLowerCase();
      const palabras = q.split(/\s+/).filter(Boolean);
      if (!palabras.every(w => hay.includes(w))) return false;
    }

    return true;
  });

  return out.map(r => ({
    cod_cita: r.cod_cita,
    fecha_cita: r.fecha_cita,
    hora: r.hora,
    especialidad: r.especialidad,
    actividad: r.actividad,
    medico: r.medico,
    paciente: r.paciente,
    nro_documento: r.nro_documento,
    nro_cel: r.nro_cel,
  }));
}

module.exports = {
  enriquecerConEntrega,
  obtenerCitasDetalle,
  getCitasDetalleRaw,
  getCitasSinNotificarRaw,
};