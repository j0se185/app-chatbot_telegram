// Generador de Excel para el reporte de citas.
// Construye un archivo XLSX con columnas del dashboard,
// aplica filtros visibles, estilos de cabecera, autofiltro,
// filas congeladas y formatea fechas de envío/respuesta.

const ExcelJS = require('exceljs');

async function buildCitasExcel(rows = [], filtros = {}) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Citas');

  ws.columns = [
    { header: 'COD CITA',        key: 'cod_cita',        width: 12 },
    { header: 'FECHA CITA',      key: 'fecha_cita',      width: 12 },
    { header: 'HORA',            key: 'hora',            width: 8  },
    { header: 'ESPECIALIDAD',    key: 'especialidad',    width: 18 },
    { header: 'ACTIVIDAD',       key: 'actividad',       width: 18 },
    { header: 'MÉDICO',          key: 'medico',          width: 35 },
    { header: 'PACIENTE',        key: 'paciente',        width: 35 },
    { header: 'DOC. IDENTIDAD', key: 'nro_documento', width: 14 },
    { header: 'NRO CEL',         key: 'nro_cel',         width: 14 },
    { header: 'ESTADO',          key: 'estado',          width: 14 },
    { header: 'FECHA ENVÍO',     key: 'fecha_envio',     width: 20 },
    { header: 'FECHA RESPUESTA', key: 'fecha_respuesta', width: 20 },
    { header: 'RESPUESTA',       key: 'respuesta',       width: 14 },
  ];

  // 🔥 Quitamos "Vigentes: true"
  const filtrosTexto = [
    filtros.desde ? `Desde: ${filtros.desde}` : '',
    filtros.hasta ? `Hasta: ${filtros.hasta}` : '',
    filtros.especialidad ? `Esp.: ${filtros.especialidad}` : '',
    filtros.medico ? `Médico: ${filtros.medico}` : '',
    filtros.respuesta ? `Resp.: ${filtros.respuesta}` : '',
    filtros.estado_entrega ? `Entrega: ${filtros.estado_entrega}` : '',
    filtros.search ? `Buscar: ${filtros.search}` : '',
  ].filter(Boolean).join('  |  ');

  if (filtrosTexto) {
    ws.addRow([filtrosTexto]);
    ws.mergeCells(1,1,1,ws.columns.length);
    ws.getRow(1).font = { italic: true, size: 10, color: { argb: 'FF666666' } };
  }

  const headRowIdx = ws.lastRow ? ws.lastRow.number + 1 : 1;

  ws.addRow(ws.columns.map(c => c.header));

  const headRow = ws.getRow(headRowIdx);
  headRow.eachCell(cell => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2F5597' } };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
  });

  const safe = (v) => (v === null || v === undefined) ? '' : v;

function formatDateTime(value) {
  if (!value) return '';

  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '';

  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');

  return `${yyyy}-${mm}-${dd} ${hh}:${mi}:${ss}`;
}

  

  for (const r of rows) {

const fechaEnvio = formatDateTime(r.fecha_envio);
const fechaRespuesta = formatDateTime(r.fecha_cierre);

    ws.addRow({
      cod_cita: safe(r.cod_cita),
      fecha_cita: safe(r.fecha_cita),
      hora: safe(r.hora ?? r.hora_cita),
      especialidad: safe(r.especialidad),
      actividad: safe(r.actividad),
      medico: safe(r.medico),
      paciente: safe(r.paciente),
      nro_documento: safe(r.nro_documento),
      nro_cel: safe(r.nro_cel),

      estado: safe(String(r.detalle_entrega || '').toUpperCase()),

      fecha_envio: fechaEnvio,
      fecha_respuesta: fechaRespuesta,

      respuesta: safe(String(r.respuesta ?? r.respuesta_final ?? '').toUpperCase()),
    });
  }

  ws.autoFilter = {
    from: { row: headRowIdx, column: 1 },
    to:   { row: headRowIdx, column: ws.columns.length }
  };

  ws.views = [{ state: 'frozen', ySplit: filtrosTexto ? 2 : 1 }];

  return wb;
}

module.exports = { buildCitasExcel };