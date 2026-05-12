// Controlador de KPIs del dashboard.
// Recibe filtros HTTP, llama a servicios/repositorios y responde datos o archivos Excel.

// -- DB clients --

const cfg = require('../../config');
const reportesService = require('../../services/reportes.service');
const {
  validarFechas,
} = require('../../utils/fechas');

const {
  buildDeliveryMapFromLog,
  deliveryStateFrom,
  getLogPath,
} = require('../../services/logConfirmaciones.service');

const {
  obtenerCitasDetalle,
  getCitasDetalleRaw,
  getCitasSinNotificarRaw,
} = require('../../services/citasDetalle.service');

const {
  runKpiConfirmacion,
} = require('../../repos/sigeho/kpisSigehoRepo');

const {
  runKpiConfirmacionMySQL,
} = require('../../repos/mysql/kpisMysqlRepo');


const {
  crearXlsx,
} = require('../../services/exportaciones.service');

function assertSqlServer() {
  if (cfg.db.client !== 'sqlserver') {
    const err = new Error('Este KPI está definido para SQL Server.');
    err.status = 501;
    throw err;
  }
}


// ---------- KPI JSON ----------
exports.citasPorEspecialidadTurno = async (req, res, next) => {
  try {
    // En lugar de ir a SQL Server, usamos la data fresca de MySQL (Chatbot)
    const result = await reportesService.getCitasPorEspecialidad(req.query);
    
    res.json({
      ok: true,
      filtros: req.query,
      rows: result.rows // Esto devuelve especialidad y total
    });
  } catch (err) {
    console.error('[KPI ERROR]:', err.message);
    next(err);
  }
};

// ---------- CONFIRMACION JSON (MSSQL o MySQL según source) ----------
exports.citasPorConfirmacionTurno = async (req, res, next) => {
  try {
    const source = String(req.query.source || '').toLowerCase(); // 'mysql' para KPI desde MySQL
    const { desde, hasta } = validarFechas(req);
    const soloVigentes = (req.query.vigentes || 'true') === 'true';

    let rows;
    if (source === 'mysql') {
      rows = await runKpiConfirmacionMySQL({ desde, hasta });
    } else {
      assertSqlServer();
      rows = await runKpiConfirmacion({ desde, hasta, soloVigentes });
    }

    res.json({
      ok: true,
      filtros: {
        desde: desde.format('YYYY-MM-DD'),
        hasta: hasta.format('YYYY-MM-DD'),
        vigentes: soloVigentes,
        source: source || 'mssql'
      },
      rows
    });
  } catch (err) { next(err); }
};

// ---------- CONFIRMACION XLSX (MSSQL) ----------

exports.citasPorConfirmacionTurnoXlsx = async (req, res, next) => {
  try {
    assertSqlServer();

    const { desde, hasta } = validarFechas(req);
    const soloVigentes = (req.query.vigentes || 'true') === 'true';

    const rows = await runKpiConfirmacion({ desde, hasta, soloVigentes });

    return crearXlsx({
      sheetName: 'Citas por confirmación',
      filename: `citas-confirmacion-turno_${desde.format('YYYYMMDD')}_${hasta.format('YYYYMMDD')}.xlsx`,
      res,
      columns: [
        { header: 'cod_especialidad', key: 'cod_especialidad', width: 16 },
        { header: 'especialidad', key: 'especialidad', width: 28 },
        { header: 'turno', key: 'turno', width: 14 },
        { header: 'estado_confirmacion', key: 'estado_confirmacion', width: 26 },
        { header: 'total', key: 'total', width: 8 },
      ],
      rows,
    });
  } catch (err) {
    next(err);
  }
};

// ---------- DETALLE JSON/CSV/XLSX (enriquece con log: 3 estados) ----------
exports.citasDetalle = async (req, res, next) => {
  try {
    const { desde, hasta } = validarFechas(req);
    const soloVigentes = (req.query.vigentes || 'true') === 'true';

    const enriched = await obtenerCitasDetalle({ desde, hasta, soloVigentes });

    res.json({ ok: true, filtros: { desde: desde.format('YYYY-MM-DD'), hasta: hasta.format('YYYY-MM-DD'), vigentes: soloVigentes }, rows: enriched });
  } catch (err) { next(err); }
};

exports.citasDetalleXlsx = async (req, res, next) => {
  try {

    const { desde, hasta } = validarFechas(req);
    const soloVigentes = (req.query.vigentes || 'true') === 'true';

     const enriched = await obtenerCitasDetalle({ desde, hasta, soloVigentes });

    return crearXlsx({
      sheetName: 'Citas detalle',
      filename: `citas-detalle_${desde.format('YYYYMMDD')}_${hasta.format('YYYYMMDD')}.xlsx`,
      res,
      columns: [
        { header: 'cod_cita', key: 'cod_cita', width: 12 },
        { header: 'fecha_cita', key: 'fecha_cita', width: 12 },
        { header: 'hora', key: 'hora', width: 10 },
        { header: 'actividad', key: 'actividad', width: 18 },
        { header: 'especialidad', key: 'especialidad', width: 28 },
        { header: 'medico', key: 'medico', width: 30 },
        { header: 'hc', key: 'hc', width: 12 },
        { header: 'paciente', key: 'paciente', width: 32 },
        { header: 'nro_documento', key: 'nro_documento', width: 14 },
        { header: 'nro_cel', key: 'nro_cel', width: 14 },
        { header: 'detalle_entrega', key: 'detalle_entrega', width: 20 },
        { header: 'respuesta', key: 'respuesta', width: 16 },
      ],
      rows: enriched,
    });
  } catch (err) {
    next(err);
  }
};

// ---------- Debug opcional ----------
exports.debugConfirmLog = (req, res) => {
  const cod = String(req.query.cod || '').trim();
  const map = buildDeliveryMapFromLog();
  const rec = map[cod] || { sent: false, ackMax: 0 };
  res.json({
    ok: true,
    cod,
    sent: rec.sent,
    ackMax: rec.ackMax,
    detalle_entrega: deliveryStateFrom(rec.sent, rec.ackMax),
   log: getLogPath()
  });
};



// export  (para reportes.js)
module.exports.getCitasDetalleRaw = getCitasDetalleRaw;
module.exports.getCitasSinNotificarRaw = getCitasSinNotificarRaw;
