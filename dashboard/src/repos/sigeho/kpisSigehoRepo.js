// Repositorio SQL Server (SIGEHOV2) para KPIs y detalle de citas.
// Consulta PRGCITAS y CITASADI, cruza con confirmaciones (DECITACT)
// y devuelve métricas agrupadas y listado detallado de citas.
// Incluye normalización de resultados y filtros por rango de fechas.

const { query: mssqlQuery } = require('../../db/mssql');

function normRows(rows) {
  return Array.isArray(rows) ? rows : (rows?.recordset || rows || []);
}

async function runKpiConfirmacion({ desde, hasta, soloVigentes }) {
  const filtroEstado = soloVigentes ? "AND e.SITUACRG = '000001'" : '';

  const sql = `
    SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED;

    WITH base AS (
      SELECT
        pc.CODPRGCI codprgci,
        pc.GT02SESP cod_especialidad,
        pc.FECHAPRG fecha_cita,
        pc.HORAINIC hora_cita,
        pc.SITUACRG SITUACRG
      FROM sigehov2asis.aten.PRGCITAS pc WITH (NOLOCK)
      WHERE pc.ESTADORG = '1'
        AND pc.FECHAPRG BETWEEN ? AND ?

      UNION ALL

      SELECT
        adi.CODPRGCI,
        adi.GT02SESP,
        adi.FECHAPRG,
        adi.HORAINIC,
        adi.SITUACRG
      FROM sigehov2asis.aten.CITASADI adi WITH (NOLOCK)
      WHERE adi.ESTADORG = '1'
        AND adi.FECHAPRG BETWEEN ? AND ?
    ),
    etiquetado AS (
      SELECT
        b.codprgci,
        b.cod_especialidad,
        CASE
          WHEN DATEPART(HOUR, b.hora_cita) BETWEEN 8 AND 11 THEN '08:00-12:00'
          WHEN DATEPART(HOUR, b.hora_cita) BETWEEN 14 AND 17 THEN '14:00-18:00'
          ELSE 'OTRO'
        END turno,
        b.SITUACRG,
        oa.SITUACCT situac_confirm
      FROM base b
      OUTER APPLY (
        SELECT TOP 1 d.SITUACCT
        FROM SIGEHOV2PERS.GEPE.DECITACT d WITH (NOLOCK)
        WHERE d.COPROGCI = b.codprgci
        ORDER BY d.FECHAREG DESC, d.AUFECHCR DESC
      ) oa
    )
    SELECT
      e.cod_especialidad,
      COALESCE(
        ta.NOMCORTO,
        ta.NOMLARGO,
        tg.NOMCORTO,
        tg.NOMLARGO,
        e.cod_especialidad
      ) especialidad,
      e.turno,
      CASE e.situac_confirm
        WHEN '000001' THEN 'CONFIRMÓ ASISTENCIA'
        WHEN '000002' THEN 'NO ASISTIRÁ'
        WHEN '000003' THEN 'NO CONTESTÓ'
        ELSE 'NO CONTESTÓ'
      END estado_confirmacion,
      COUNT(*) total
    FROM etiquetado e
    LEFT JOIN SIGEHOV2ASIS.GENE.TGEMAE03 ta WITH (NOLOCK)
      ON ta.CODTABLA = '000001'
     AND ta.CODREGIS = e.cod_especialidad
    LEFT JOIN SIGEHOV2GENE.GENE.TGEMAE03 tg WITH (NOLOCK)
      ON tg.CODTABLA = '000001'
     AND tg.CODREGIS = e.cod_especialidad
    WHERE 1 = 1
      ${filtroEstado}
    GROUP BY
      e.cod_especialidad,
      COALESCE(
        ta.NOMCORTO,
        ta.NOMLARGO,
        tg.NOMCORTO,
        tg.NOMLARGO,
        e.cod_especialidad
      ),
      e.turno,
      CASE e.situac_confirm
        WHEN '000001' THEN 'CONFIRMÓ ASISTENCIA'
        WHEN '000002' THEN 'NO ASISTIRÁ'
        WHEN '000003' THEN 'NO CONTESTÓ'
        ELSE 'NO CONTESTÓ'
      END
    ORDER BY especialidad, turno, estado_confirmacion;
  `;

  const params = [
    `${desde.format('YYYY-MM-DD')} 00:00:00`,
    `${hasta.format('YYYY-MM-DD')} 23:59:59`,
    `${desde.format('YYYY-MM-DD')} 00:00:00`,
    `${hasta.format('YYYY-MM-DD')} 23:59:59`,
  ];

  return normRows(await mssqlQuery(sql, params));
}

async function runCitasDetalle({ desde, hasta, soloVigentes }) {
  const filtroEstado = soloVigentes ? "AND d.situacrg = '000001'" : '';

  const sql = `
    SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED;

    WITH det AS (
      -- PRGCITAS
      SELECT
        pc.CODPRGCI AS cod_cita,
        pc.FECHAPRG AS fecha_cita,
        CONVERT(VARCHAR(5), pc.HORAINIC, 108) AS hora,
        COALESCE(tci.NOMCORTO, tci.NOMLARGO, dh.CODACTIV) AS actividad,
        COALESCE(ta.NOMCORTO, ta.NOMLARGO, tg.NOMCORTO, tg.NOMLARGO, pc.GT02SESP) AS especialidad,
        (med.PRINOMBR + ' ' + ISNULL(med.SEGNOMBR, '') + ' ' + med.APEPATER + ' ' + med.APEMATER) AS medico,
        hc.NUMEROHC AS hc,
        (per.PRINOMBR + ' ' + ISNULL(per.SEGNOMBR, '') + ' ' + per.APEPATER + ' ' + per.APEMATER) AS paciente,
        doc.DETALLED AS nro_documento,
        per.TELFCELU AS nro_cel,
        oa.SITUACCT AS situac_confirm,
        pc.SITUACRG AS situacrg
      FROM sigehov2asis.aten.PRGCITAS pc WITH (NOLOCK)
      INNER JOIN sigehov2pers.gepe.HORPRGDH dh WITH (NOLOCK)
        ON pc.CODPRGDH = dh.CODPRGDH
       AND pc.NROPERDH = dh.NROPERIO
      INNER JOIN SIGEHOV2GENE.GENE.PERSONA per WITH (NOLOCK)
        ON per.CODPERSO = pc.CODPACIE
       AND per.ESTADORG = '1'
      INNER JOIN SIGEHOV2GENE.GENE.PACIENTE hc WITH (NOLOCK)
        ON hc.CODPERSO = pc.CODPACIE
      LEFT JOIN SIGEHOV2GENE.GENE.DOCXPER doc WITH (NOLOCK)
        ON doc.CODPERSO = pc.CODPACIE
       AND doc.ESTADOAD = '1'
      LEFT JOIN SIGEHOV2GENE.GENE.PERSONA med WITH (NOLOCK)
        ON med.CODPERSO = pc.CODEMPLE
       AND med.ESTADORG = '1'
      LEFT JOIN SIGEHOV2ASIS.GENE.TGEMAE03 ta WITH (NOLOCK)
        ON ta.CODTABLA = '000001'
       AND ta.CODREGIS = pc.GT02SESP
      LEFT JOIN SIGEHOV2GENE.GENE.TGEMAE03 tg WITH (NOLOCK)
        ON tg.CODTABLA = '000001'
       AND tg.CODREGIS = pc.GT02SESP
      LEFT JOIN SIGEHOV2GENE.GENE.TGEMAE03 tci WITH (NOLOCK)
        ON tci.CODTABLA = '000001'
       AND tci.CODREGIS = dh.CODACTIV
      OUTER APPLY (
        SELECT TOP 1 d.SITUACCT
        FROM SIGEHOV2PERS.GEPE.DECITACT d WITH (NOLOCK)
        WHERE d.COPROGCI = pc.CODPRGCI
        ORDER BY d.FECHAREG DESC, d.AUFECHCR DESC
      ) oa
      WHERE pc.ESTADORG = '1'
        AND pc.FECHAPRG BETWEEN ? AND ?

      UNION ALL

      -- CITASADI
      SELECT
        adi.CODPRGCI,
        adi.FECHAPRG,
        CONVERT(VARCHAR(5), adi.HORAINIC, 108),
        COALESCE(tci.NOMCORTO, tci.NOMLARGO, dh.CODACTIV),
        COALESCE(ta.NOMCORTO, ta.NOMLARGO, tg.NOMCORTO, tg.NOMLARGO, adi.GT02SESP),
        (med.PRINOMBR + ' ' + ISNULL(med.SEGNOMBR, '') + ' ' + med.APEPATER + ' ' + med.APEMATER),
        hc.NUMEROHC,
        (per.PRINOMBR + ' ' + ISNULL(per.SEGNOMBR, '') + ' ' + per.APEPATER + ' ' + per.APEMATER),
        doc.DETALLED AS nro_documento,
        per.TELFCELU,
        oa.SITUACCT,
        adi.SITUACRG
      FROM sigehov2asis.aten.CITASADI adi WITH (NOLOCK)
      INNER JOIN sigehov2pers.gepe.HORPRGDH dh WITH (NOLOCK)
        ON adi.CODPRGDH = dh.CODPRGDH
       AND adi.NRPPRGDH = dh.NROPERIO
      INNER JOIN SIGEHOV2GENE.GENE.PERSONA per WITH (NOLOCK)
        ON per.CODPERSO = adi.CODPACIE
       AND per.ESTADORG = '1'
      INNER JOIN SIGEHOV2GENE.GENE.PACIENTE hc WITH (NOLOCK)
        ON hc.CODPERSO = adi.CODPACIE
      LEFT JOIN SIGEHOV2GENE.GENE.DOCXPER doc WITH (NOLOCK)
        ON doc.CODPERSO = adi.CODPACIE
       AND doc.ESTADOAD = '1'
      LEFT JOIN SIGEHOV2GENE.GENE.PERSONA med WITH (NOLOCK)
        ON med.CODPERSO = adi.CODEMPLE
       AND med.ESTADORG = '1'
      LEFT JOIN SIGEHOV2ASIS.GENE.TGEMAE03 ta WITH (NOLOCK)
        ON ta.CODTABLA = '000001'
       AND ta.CODREGIS = adi.GT02SESP
      LEFT JOIN SIGEHOV2GENE.GENE.TGEMAE03 tg WITH (NOLOCK)
        ON tg.CODTABLA = '000001'
       AND tg.CODREGIS = adi.GT02SESP
      LEFT JOIN SIGEHOV2GENE.GENE.TGEMAE03 tci WITH (NOLOCK)
        ON tci.CODTABLA = '000001'
       AND tci.CODREGIS = dh.CODACTIV
      OUTER APPLY (
        SELECT TOP 1 d.SITUACCT
        FROM SIGEHOV2PERS.GEPE.DECITACT d WITH (NOLOCK)
        WHERE d.COPROGCI = adi.CODPRGCI
        ORDER BY d.FECHAREG DESC, d.AUFECHCR DESC
      ) oa
      WHERE adi.ESTADORG = '1'
        AND adi.FECHAPRG BETWEEN ? AND ?
    )
    SELECT
      d.cod_cita,
      CONVERT(VARCHAR(10), d.fecha_cita, 120) AS fecha_cita,
      d.hora,
      d.actividad,
      d.especialidad,
      d.medico,
      d.hc,
      d.paciente,
      d.nro_documento,
      d.nro_cel,
      CASE d.situac_confirm
        WHEN '000001' THEN 'SI'
        WHEN '000002' THEN 'NO'
        WHEN '000003' THEN 'NO CONTESTÓ'
        ELSE 'NO CONTESTÓ'
      END AS respuesta
    FROM det d
    WHERE 1 = 1
      ${filtroEstado}
    ORDER BY d.fecha_cita DESC, d.hora DESC, d.cod_cita DESC;
  `;

  const params = [
    `${desde.format('YYYY-MM-DD')} 00:00:00`,
    `${hasta.format('YYYY-MM-DD')} 23:59:59`,
    `${desde.format('YYYY-MM-DD')} 00:00:00`,
    `${hasta.format('YYYY-MM-DD')} 23:59:59`,
  ];

  return normRows(await mssqlQuery(sql, params));
}

module.exports = {
  runKpiConfirmacion,
  runCitasDetalle,
};