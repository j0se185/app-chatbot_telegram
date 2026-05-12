require('dotenv').config();
const { getMssql } = require('../../config/db');

const SITA_PRG_VIGENTES = `('000001','000004')`;
const SITA_ADI_VIGENTES = `('000001','000004')`;

function pad2(v) {
  return String(v).padStart(2, '0');
}

function formatearHora(hora) {
  if (!hora) return '';

  if (typeof hora === 'string' && hora.includes(':')) {
    return hora.slice(0, 5);
  }

  const d = new Date(hora);
  if (!isNaN(d)) {
    return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
  }

  return String(hora);
}

function calcularTurno(hora) {
  const hhmm = formatearHora(hora);
  if (!hhmm) return '';

  const m = String(hhmm).match(/^(\d{2}):(\d{2})$/);
  if (!m) return '';

  const horas = Number(m[1]);
  const minutos = Number(m[2]);
  if (Number.isNaN(horas) || Number.isNaN(minutos)) return '';

  const totalMin = horas * 60 + minutos;

  if (totalMin >= 7 * 60 && totalMin <= 12 * 60 + 59) return 'MAÑANA';
  if (totalMin >= 13 * 60 && totalMin <= 19 * 60) return 'TARDE';

  return '';
}

function mapCita(r, codEpicbFallback = '') {
  const hora = r.hora_cita ? String(r.hora_cita).slice(0, 5) : '';

  return {
    nro_documento: r.nro_documento ? String(r.nro_documento).trim() : '',
    cod_perso: r.cod_perso ? String(r.cod_perso).trim() : '',
    cod_tipod: r.cod_tipod ? String(r.cod_tipod).trim() : '',

    paciente: r.paciente ? String(r.paciente).trim() : '',
    fecha_cita: r.fecha_cita ? String(r.fecha_cita).trim() : '',
    hora_cita: hora,
    servicio: r.servicio ? String(r.servicio).trim() : '',
    coProgci: Number(r.coProgci || 0),
    codEpicb: String(r.codEpicb || codEpicbFallback || '').trim(),
    nroPeriodo: r.nroPeriodo ? String(r.nroPeriodo).trim() : '',

    historia: r.historia ? String(r.historia).trim() : '',
    codActiv: r.codActiv ? String(r.codActiv).trim() : '',
    actividad: r.actividad ? String(r.actividad).trim() : '',
    medico: r.medico ? String(r.medico).trim() : '',
    seguro: r.seguro ? String(r.seguro).trim() : '',
    nro_cel: r.nro_cel ? String(r.nro_cel).trim() : null,
    turno: calcularTurno(hora),

    estado_cita: r.estado_cita ? String(r.estado_cita).trim() : 'VIGENTE',
activo: Number(r.activo ?? 1),
  };
}

function selectCitasSQL() {
  return `
SET NOCOUNT ON;
SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED;

DECLARE @ahora DATETIME = GETDATE();
DECLARE @hasta DATETIME = DATEADD(HOUR, @H, @ahora);

;WITH CTE AS (

  SELECT
    pc.CODPRGCI AS coProgci,
    pc.CODEPICB AS codEpicb,
    pc.NROPERDH AS nroPeriodo,
    dh.CODACTIV AS codActiv,
    tci.NOMCORTO AS actividad,
    hc.NUMEROHC AS historia,
    LTRIM(RTRIM(
      per.PRINOMBR + ' ' + ISNULL(per.SEGNOMBR,'') + ' ' + per.APEPATER + ' ' + per.APEMATER
    )) AS paciente,
    per.CODPERSO AS cod_perso,
    doc.CODTIPOD AS cod_tipod,
    doc.DETALLED AS nro_documento,
    per.TELFCELU AS nro_cel,
    LTRIM(RTRIM(
      ISNULL(med.PRINOMBR,'') + ' ' + ISNULL(med.SEGNOMBR,'') + ' ' + ISNULL(med.APEPATER,'') + ' ' + ISNULL(med.APEMATER,'')
    )) AS medico,
    esp.NOMCORTO AS servicio,
    CASE
      WHEN LTRIM(RTRIM(pc.TIPOPACI)) = '01' THEN 'Pagante'
      WHEN LTRIM(RTRIM(pc.TIPOPACI)) = '02' THEN 'Trabajador'
      WHEN LTRIM(RTRIM(pc.TIPOPACI)) = '03' THEN 'SIS'
      WHEN LTRIM(RTRIM(pc.TIPOPACI)) = '04' THEN 'Soat'
      WHEN LTRIM(RTRIM(pc.TIPOPACI)) = '05' THEN 'Privado'
      WHEN LTRIM(RTRIM(pc.TIPOPACI)) = '07' THEN 'Saludpol'
      WHEN LTRIM(RTRIM(pc.TIPOPACI)) = '10' THEN 'SIS Independiente'
      WHEN LTRIM(RTRIM(pc.TIPOPACI)) = '13' THEN 'SIS Emprendedor'
      WHEN LTRIM(RTRIM(pc.TIPOPACI)) = '14' THEN 'SIS Microempresas'
      ELSE 'Otro'
    END AS seguro,
    CONVERT(varchar(10), pc.FECHAPRG, 23) AS fecha_cita,
    CONVERT(varchar(5), pc.HORAINIC, 108) AS hora_cita,
    NULL AS turno
  FROM SIGEHOV2ASIS.ATEN.PRGCITAS pc WITH (NOLOCK)
  INNER JOIN SIGEHOV2PERS.GEPE.HORPRGDH dh WITH (NOLOCK)
    ON pc.CODPRGDH = dh.CODPRGDH
   AND pc.NROPERDH = dh.NROPERIO
  INNER JOIN SIGEHOV2GENE.GENE.PACIENTE hc WITH (NOLOCK)
    ON hc.CODPERSO = pc.CODPACIE
  INNER JOIN SIGEHOV2GENE.GENE.PERSONA per WITH (NOLOCK)
    ON per.CODPERSO = pc.CODPACIE
   AND per.ESTADORG = '1'
  INNER JOIN SIGEHOV2GENE.GENE.DOCXPER doc WITH (NOLOCK)
    ON doc.CODPERSO = pc.CODPACIE
   AND doc.ESTADOAD = '1'
  LEFT JOIN SIGEHOV2GENE.GENE.PERSONA med WITH (NOLOCK)
    ON med.CODPERSO = pc.CODEMPLE
  LEFT JOIN SIGEHOV2ASIS.GENE.TGEMAE03 esp WITH (NOLOCK)
    ON pc.GT02SESP = esp.CODREGIS
   AND esp.CODTABLA = '000001'
  LEFT JOIN SIGEHOV2GENE.GENE.TGEMAE03 tci WITH (NOLOCK)
    ON dh.CODACTIV = tci.CODREGIS
   AND tci.CODTABLA = '000001'
  WHERE pc.ESTADORG = '1'
    AND pc.SITATCIT IN ${SITA_PRG_VIGENTES}
    AND (CAST(pc.FECHAPRG AS DATETIME) + CAST(pc.HORAINIC AS DATETIME)) BETWEEN @ahora AND @hasta

  UNION ALL

  SELECT
    adi.CODPRGCI AS coProgci,
    adi.CODEPICB AS codEpicb,
    adi.NRPPRGDH AS nroPeriodo,
    dh.CODACTIV AS codActiv,
    tci.NOMCORTO AS actividad,
    hc.NUMEROHC AS historia,
    LTRIM(RTRIM(
      per.PRINOMBR + ' ' + ISNULL(per.SEGNOMBR,'') + ' ' + per.APEPATER + ' ' + per.APEMATER
    )) AS paciente,
    per.CODPERSO AS cod_perso,
    doc.CODTIPOD AS cod_tipod,
    doc.DETALLED AS nro_documento,
    per.TELFCELU AS nro_cel,
    LTRIM(RTRIM(
      ISNULL(med.PRINOMBR,'') + ' ' + ISNULL(med.SEGNOMBR,'') + ' ' + ISNULL(med.APEPATER,'') + ' ' + ISNULL(med.APEMATER,'')
    )) AS medico,
    esp.NOMCORTO AS servicio,
    CASE
      WHEN LTRIM(RTRIM(adi.TIPOPACI)) = '000001' THEN 'Pagante'
      WHEN LTRIM(RTRIM(adi.TIPOPACI)) = '000002' THEN 'Trabajador'
      WHEN LTRIM(RTRIM(adi.TIPOPACI)) = '000003' THEN 'SIS'
      WHEN LTRIM(RTRIM(adi.TIPOPACI)) = '000004' THEN 'Soat'
      WHEN LTRIM(RTRIM(adi.TIPOPACI)) = '000005' THEN 'Privado'
      WHEN LTRIM(RTRIM(adi.TIPOPACI)) = '000007' THEN 'Saludpol'
      WHEN LTRIM(RTRIM(adi.TIPOPACI)) = '000010' THEN 'SIS Independiente'
      WHEN LTRIM(RTRIM(adi.TIPOPACI)) = '000013' THEN 'SIS Emprendedor'
      WHEN LTRIM(RTRIM(adi.TIPOPACI)) = '000014' THEN 'SIS Microempresas'
      ELSE 'Otro'
    END AS seguro,
    CONVERT(varchar(10), adi.FECHAPRG, 23) AS fecha_cita,
    CONVERT(varchar(5), adi.HORAINIC, 108) AS hora_cita,
    NULL AS turno
  FROM SIGEHOV2ASIS.ATEN.CITASADI adi WITH (NOLOCK)
  INNER JOIN SIGEHOV2PERS.GEPE.HORPRGDH dh WITH (NOLOCK)
    ON adi.CODPRGDH = dh.CODPRGDH
   AND adi.NRPPRGDH = dh.NROPERIO
  INNER JOIN SIGEHOV2GENE.GENE.PACIENTE hc WITH (NOLOCK)
    ON hc.CODPERSO = adi.CODPACIE
  INNER JOIN SIGEHOV2GENE.GENE.PERSONA per WITH (NOLOCK)
    ON per.CODPERSO = adi.CODPACIE
   AND per.ESTADORG = '1'
  INNER JOIN SIGEHOV2GENE.GENE.DOCXPER doc WITH (NOLOCK)
    ON doc.CODPERSO = adi.CODPACIE
   AND doc.ESTADOAD = '1'
  LEFT JOIN SIGEHOV2GENE.GENE.PERSONA med WITH (NOLOCK)
    ON med.CODPERSO = adi.CODEMPLE
  LEFT JOIN SIGEHOV2ASIS.GENE.TGEMAE03 esp WITH (NOLOCK)
    ON adi.GT02SESP = esp.CODREGIS
   AND esp.CODTABLA = '000001'
  LEFT JOIN SIGEHOV2GENE.GENE.TGEMAE03 tci WITH (NOLOCK)
    ON dh.CODACTIV = tci.CODREGIS
   AND tci.CODTABLA = '000001'
  WHERE adi.ESTADORG = '1'
    AND adi.SITUACRG IN ${SITA_ADI_VIGENTES}
    AND (CAST(adi.FECHAPRG AS DATETIME) + CAST(adi.HORAINIC AS DATETIME)) BETWEEN @ahora AND @hasta
)

SELECT
  coProgci,
  codEpicb,
  nroPeriodo,
  codActiv,
  actividad,
  historia,
  paciente,
  cod_perso,
  cod_tipod,
  nro_documento,
  nro_cel,
  medico,
  servicio,
  seguro,
  fecha_cita,
  hora_cita,
  turno
FROM CTE
ORDER BY fecha_cita ASC, hora_cita ASC, coProgci ASC;
`;
}

async function obtenerCitasIncrementales({ desdeSync, horas = 1440 }) {
  const pool = await getMssql();

  const sql = `
    DECLARE @ahora DATETIME = GETDATE();
    DECLARE @hasta DATETIME = DATEADD(HOUR, @H, @ahora);

    SELECT *
    FROM (
      -- PRGCITAS
      SELECT *
      FROM SIGEHOV2ASIS.ATEN.PRGCITAS pc WITH (NOLOCK)
      WHERE pc.ESTADORG = '1'
        AND pc.SITATCIT IN ('000001','000004')
        AND (CAST(pc.FECHAPRG AS DATETIME) + CAST(pc.HORAINIC AS DATETIME)) BETWEEN @ahora AND @hasta
        AND (
          pc.AUFECHCR >= @DESDE_SYNC
          OR pc.AUFECHMO >= @DESDE_SYNC
        )

      UNION ALL

      -- CITASADI
      SELECT *
      FROM SIGEHOV2ASIS.ATEN.CITASADI adi WITH (NOLOCK)
      WHERE adi.ESTADORG = '1'
        AND adi.SITUACRG IN ('000001','000004')
        AND (CAST(adi.FECHAPRG AS DATETIME) + CAST(adi.HORAINIC AS DATETIME)) BETWEEN @ahora AND @hasta
        AND (
          adi.AUFECHCR >= @DESDE_SYNC
          OR adi.AUFECHMO >= @DESDE_SYNC
        )
    ) X
  `;

  const rs = await pool.request()
    .input('H', horas)
    .input('DESDE_SYNC', desdeSync)
    .query(sql);

  return (rs.recordset || []).map(r => mapCita(r));
}

function selectCitasPorRangoSQL() {
  return selectCitasSQL()
    .replace(
      `DECLARE @ahora DATETIME = GETDATE();
DECLARE @hasta DATETIME = DATEADD(HOUR, @H, @ahora);`,
      `DECLARE @ahora DATETIME = CAST(@desde AS DATETIME);
DECLARE @hasta DATETIME = DATEADD(DAY, 1, CAST(@hastaFecha AS DATETIME));`
    )
    .replace(
      `(CAST(pc.FECHAPRG AS DATETIME) + CAST(pc.HORAINIC AS DATETIME)) BETWEEN @ahora AND @hasta`,
      `pc.FECHAPRG >= @desde AND pc.FECHAPRG < DATEADD(DAY, 1, @hastaFecha)`
    )
    .replace(
      `(CAST(adi.FECHAPRG AS DATETIME) + CAST(adi.HORAINIC AS DATETIME)) BETWEEN @ahora AND @hasta`,
      `adi.FECHAPRG >= @desde AND adi.FECHAPRG < DATEADD(DAY, 1, @hastaFecha)`
    );
}

function selectDetalleSQL() {
  return selectCitasSQL()
    .replace(
      `DECLARE @ahora DATETIME = GETDATE();
DECLARE @hasta DATETIME = DATEADD(HOUR, @H, @ahora);`,
      ``
    )
    .replace(
      `AND (CAST(pc.FECHAPRG AS DATETIME) + CAST(pc.HORAINIC AS DATETIME)) BETWEEN @ahora AND @hasta`,
      `AND pc.CODPRGCI = @coProgci`
    )
    .replace(
      `AND (CAST(adi.FECHAPRG AS DATETIME) + CAST(adi.HORAINIC AS DATETIME)) BETWEEN @ahora AND @hasta`,
      `AND adi.CODPRGCI = @coProgci`
    )
    .replace(
      `ORDER BY fecha_cita ASC, hora_cita ASC, coProgci ASC;`,
      `ORDER BY fecha_cita DESC, hora_cita DESC;`
    )
    .replace(
      `SELECT
  coProgci,`,
      `SELECT TOP 1
  coProgci,`
    );
}

async function obtenerCitasProximas({ horas = 24 } = {}) {
  const pool = await getMssql();

  try {
    const rs = await pool.request()
      .input('H', horas)
      .query(selectCitasSQL());

    return (rs.recordset || []).map(r => mapCita(r));
  } catch (e) {
    console.error('[CITAS] error MSSQL:', e?.message || e);
    return [];
  }
}

async function obtenerCitasPorRango({ desde, hasta } = {}) {
  const pool = await getMssql();

  try {
    const rs = await pool.request()
      .input('desde', desde)
      .input('hastaFecha', hasta)
      .query(selectCitasPorRangoSQL());

    return (rs.recordset || []).map(r => mapCita(r));
  } catch (e) {
    console.error('[CITAS][rango] error MSSQL:', e?.message || e);
    return [];
  }
}

async function obtenerDetalleCitaPorClave({ dni, coProgci, codEpicb }) {
  const pool = await getMssql();

  try {
    const rs = await pool.request()
      .input('coProgci', Number(coProgci || 0))
      .query(selectDetalleSQL());

    const x = rs.recordset?.[0];
    if (!x) return null;

    return mapCita(x, codEpicb);
  } catch (e) {
    console.error('[CITAS][detalle] error MSSQL:', e?.message || e);
    return null;
  }
}

function selectCitasIncrementalesSQL() {
  return `
SET NOCOUNT ON;
SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED;

DECLARE @ahora DATETIME = GETDATE();
DECLARE @hasta DATETIME = DATEADD(HOUR, @H, @ahora);

;WITH CTE AS (

  SELECT
    pc.CODPRGCI AS coProgci,
    pc.CODEPICB AS codEpicb,
    pc.NROPERDH AS nroPeriodo,
    dh.CODACTIV AS codActiv,
    tci.NOMCORTO AS actividad,
    hc.NUMEROHC AS historia,
    LTRIM(RTRIM(
      per.PRINOMBR + ' ' + ISNULL(per.SEGNOMBR,'') + ' ' + per.APEPATER + ' ' + per.APEMATER
    )) AS paciente,
    per.CODPERSO AS cod_perso,
    doc.CODTIPOD AS cod_tipod,
    doc.DETALLED AS nro_documento,
    per.TELFCELU AS nro_cel,
    LTRIM(RTRIM(
      ISNULL(med.PRINOMBR,'') + ' ' + ISNULL(med.SEGNOMBR,'') + ' ' + ISNULL(med.APEPATER,'') + ' ' + ISNULL(med.APEMATER,'')
    )) AS medico,
    esp.NOMCORTO AS servicio,
    CASE
      WHEN LTRIM(RTRIM(pc.TIPOPACI)) = '01' THEN 'Pagante'
      WHEN LTRIM(RTRIM(pc.TIPOPACI)) = '02' THEN 'Trabajador'
      WHEN LTRIM(RTRIM(pc.TIPOPACI)) = '03' THEN 'SIS'
      WHEN LTRIM(RTRIM(pc.TIPOPACI)) = '04' THEN 'Soat'
      WHEN LTRIM(RTRIM(pc.TIPOPACI)) = '05' THEN 'Privado'
      WHEN LTRIM(RTRIM(pc.TIPOPACI)) = '07' THEN 'Saludpol'
      WHEN LTRIM(RTRIM(pc.TIPOPACI)) = '10' THEN 'SIS Independiente'
      WHEN LTRIM(RTRIM(pc.TIPOPACI)) = '13' THEN 'SIS Emprendedor'
      WHEN LTRIM(RTRIM(pc.TIPOPACI)) = '14' THEN 'SIS Microempresas'
      ELSE 'Otro'
    END AS seguro,
    CONVERT(varchar(10), pc.FECHAPRG, 23) AS fecha_cita,
    CONVERT(varchar(5), pc.HORAINIC, 108) AS hora_cita,
    NULL AS turno,
    CASE
      WHEN pc.ESTADORG = '1' AND pc.SITATCIT IN ${SITA_PRG_VIGENTES} THEN 'VIGENTE'
      ELSE 'NO_VIGENTE'
    END AS estado_cita,
    CASE
      WHEN pc.ESTADORG = '1' AND pc.SITATCIT IN ${SITA_PRG_VIGENTES} THEN 1
      ELSE 0
    END AS activo
  FROM SIGEHOV2ASIS.ATEN.PRGCITAS pc WITH (NOLOCK)
  INNER JOIN SIGEHOV2PERS.GEPE.HORPRGDH dh WITH (NOLOCK)
    ON pc.CODPRGDH = dh.CODPRGDH
   AND pc.NROPERDH = dh.NROPERIO
  INNER JOIN SIGEHOV2GENE.GENE.PACIENTE hc WITH (NOLOCK)
    ON hc.CODPERSO = pc.CODPACIE
  INNER JOIN SIGEHOV2GENE.GENE.PERSONA per WITH (NOLOCK)
    ON per.CODPERSO = pc.CODPACIE
  INNER JOIN SIGEHOV2GENE.GENE.DOCXPER doc WITH (NOLOCK)
    ON doc.CODPERSO = pc.CODPACIE
   AND doc.ESTADOAD = '1'
  LEFT JOIN SIGEHOV2GENE.GENE.PERSONA med WITH (NOLOCK)
    ON med.CODPERSO = pc.CODEMPLE
  LEFT JOIN SIGEHOV2ASIS.GENE.TGEMAE03 esp WITH (NOLOCK)
    ON pc.GT02SESP = esp.CODREGIS
   AND esp.CODTABLA = '000001'
  LEFT JOIN SIGEHOV2GENE.GENE.TGEMAE03 tci WITH (NOLOCK)
    ON dh.CODACTIV = tci.CODREGIS
   AND tci.CODTABLA = '000001'
  WHERE (CAST(pc.FECHAPRG AS DATETIME) + CAST(pc.HORAINIC AS DATETIME)) BETWEEN @ahora AND @hasta
    AND (
      pc.AUFECHCR >= @DESDE_SYNC
      OR pc.AUFECHMO >= @DESDE_SYNC
    )

  UNION ALL

  SELECT
    adi.CODPRGCI AS coProgci,
    adi.CODEPICB AS codEpicb,
    adi.NRPPRGDH AS nroPeriodo,
    dh.CODACTIV AS codActiv,
    tci.NOMCORTO AS actividad,
    hc.NUMEROHC AS historia,
    LTRIM(RTRIM(
      per.PRINOMBR + ' ' + ISNULL(per.SEGNOMBR,'') + ' ' + per.APEPATER + ' ' + per.APEMATER
    )) AS paciente,
    per.CODPERSO AS cod_perso,
    doc.CODTIPOD AS cod_tipod,
    doc.DETALLED AS nro_documento,
    per.TELFCELU AS nro_cel,
    LTRIM(RTRIM(
      ISNULL(med.PRINOMBR,'') + ' ' + ISNULL(med.SEGNOMBR,'') + ' ' + ISNULL(med.APEPATER,'') + ' ' + ISNULL(med.APEMATER,'')
    )) AS medico,
    esp.NOMCORTO AS servicio,
    CASE
      WHEN LTRIM(RTRIM(adi.TIPOPACI)) = '000001' THEN 'Pagante'
      WHEN LTRIM(RTRIM(adi.TIPOPACI)) = '000002' THEN 'Trabajador'
      WHEN LTRIM(RTRIM(adi.TIPOPACI)) = '000003' THEN 'SIS'
      WHEN LTRIM(RTRIM(adi.TIPOPACI)) = '000004' THEN 'Soat'
      WHEN LTRIM(RTRIM(adi.TIPOPACI)) = '000005' THEN 'Privado'
      WHEN LTRIM(RTRIM(adi.TIPOPACI)) = '000007' THEN 'Saludpol'
      WHEN LTRIM(RTRIM(adi.TIPOPACI)) = '000010' THEN 'SIS Independiente'
      WHEN LTRIM(RTRIM(adi.TIPOPACI)) = '000013' THEN 'SIS Emprendedor'
      WHEN LTRIM(RTRIM(adi.TIPOPACI)) = '000014' THEN 'SIS Microempresas'
      ELSE 'Otro'
    END AS seguro,
    CONVERT(varchar(10), adi.FECHAPRG, 23) AS fecha_cita,
    CONVERT(varchar(5), adi.HORAINIC, 108) AS hora_cita,
    NULL AS turno,
    CASE
      WHEN adi.ESTADORG = '1' AND adi.SITUACRG IN ${SITA_ADI_VIGENTES} THEN 'VIGENTE'
      ELSE 'NO_VIGENTE'
    END AS estado_cita,
    CASE
      WHEN adi.ESTADORG = '1' AND adi.SITUACRG IN ${SITA_ADI_VIGENTES} THEN 1
      ELSE 0
    END AS activo
  FROM SIGEHOV2ASIS.ATEN.CITASADI adi WITH (NOLOCK)
  INNER JOIN SIGEHOV2PERS.GEPE.HORPRGDH dh WITH (NOLOCK)
    ON adi.CODPRGDH = dh.CODPRGDH
   AND adi.NRPPRGDH = dh.NROPERIO
  INNER JOIN SIGEHOV2GENE.GENE.PACIENTE hc WITH (NOLOCK)
    ON hc.CODPERSO = adi.CODPACIE
  INNER JOIN SIGEHOV2GENE.GENE.PERSONA per WITH (NOLOCK)
    ON per.CODPERSO = adi.CODPACIE
  INNER JOIN SIGEHOV2GENE.GENE.DOCXPER doc WITH (NOLOCK)
    ON doc.CODPERSO = adi.CODPACIE
   AND doc.ESTADOAD = '1'
  LEFT JOIN SIGEHOV2GENE.GENE.PERSONA med WITH (NOLOCK)
    ON med.CODPERSO = adi.CODEMPLE
  LEFT JOIN SIGEHOV2ASIS.GENE.TGEMAE03 esp WITH (NOLOCK)
    ON adi.GT02SESP = esp.CODREGIS
   AND esp.CODTABLA = '000001'
  LEFT JOIN SIGEHOV2GENE.GENE.TGEMAE03 tci WITH (NOLOCK)
    ON dh.CODACTIV = tci.CODREGIS
   AND tci.CODTABLA = '000001'
  WHERE (CAST(adi.FECHAPRG AS DATETIME) + CAST(ISNULL(adi.HORAINIC, '00:00') AS DATETIME)) BETWEEN @ahora AND @hasta
    AND (
      adi.AUFECHCR >= @DESDE_SYNC
      OR adi.AUFECHMO >= @DESDE_SYNC
    )
)

SELECT
  coProgci,
  codEpicb,
  nroPeriodo,
  codActiv,
  actividad,
  historia,
  paciente,
  cod_perso,
  cod_tipod,
  nro_documento,
  nro_cel,
  medico,
  servicio,
  seguro,
  fecha_cita,
  hora_cita,
  turno,
  estado_cita,
  activo
FROM CTE
ORDER BY fecha_cita ASC, hora_cita ASC, coProgci ASC;
`;
}

async function obtenerCitasIncrementales({ desdeSync, horas = 1440 } = {}) {
  const pool = await getMssql();

  try {
    const rs = await pool.request()
      .input('H', horas)
      .input('DESDE_SYNC', desdeSync)
      .query(selectCitasIncrementalesSQL());

    return (rs.recordset || []).map(r => mapCita(r));
  } catch (e) {
    console.error('[CITAS][incremental] error MSSQL:', e?.message || e);
    return [];
  }
}

module.exports = {
  obtenerCitasProximas,
  obtenerCitasPorRango,
  obtenerDetalleCitaPorClave,
  obtenerCitasIncrementales,
};