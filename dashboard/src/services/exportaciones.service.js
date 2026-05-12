// Servicio de exportación a Excel.
// Genera archivos XLSX con columnas, filtros y estilos básicos,
// y los envía como descarga desde la respuesta HTTP.

const ExcelJS = require('exceljs');

async function crearXlsx({ sheetName, columns, rows, filename, res }) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(sheetName);

  ws.columns = columns;

  const hdr = ws.getRow(1);
  hdr.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  hdr.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2F5597' } };

  const lastCol = String.fromCharCode(64 + columns.length);
  ws.autoFilter = { from: 'A1', to: `${lastCol}1` };

  if (columns[0]?.key) {
    ws.getColumn(columns[0].key).numFmt = '@';
  }

  rows.forEach(r => ws.addRow(r));

  const buf = await wb.xlsx.writeBuffer();

  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );

  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${filename}"`
  );

  return res.status(200).send(Buffer.from(buf));
}

module.exports = {
  crearXlsx,
};