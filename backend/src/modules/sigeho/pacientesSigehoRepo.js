require('dotenv').config();
const { getMssql } = require('../../config/db');

function selectPacientePorDocumentoSQL() {
  return `
SET NOCOUNT ON;
SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED;

SELECT TOP 1
  doc.DETALLED AS nro_documento,
  doc.CODTIPOD AS cod_tipod,
  per.CODPERSO AS cod_perso,
  per.PRINOMBR AS prinombr,
  per.SEGNOMBR AS segnombr,
  per.APEPATER AS apepater,
  per.APEMATER AS apemater,
  LTRIM(RTRIM(
    ISNULL(per.PRINOMBR,'') + ' ' +
    ISNULL(per.SEGNOMBR,'') + ' ' +
    ISNULL(per.APEPATER,'') + ' ' +
    ISNULL(per.APEMATER,'')
  )) AS paciente,
  per.TELFCELU AS nro_cel,
  per.FECHANAC AS fechanac
FROM SIGEHOV2GENE.GENE.DOCXPER doc WITH (NOLOCK)
INNER JOIN SIGEHOV2GENE.GENE.PERSONA per WITH (NOLOCK)
  ON per.CODPERSO = doc.CODPERSO
 AND per.ESTADORG = '1'
WHERE doc.DETALLED = @nroDocumento
  AND doc.ESTADOAD = '1'
ORDER BY per.CODPERSO DESC;
`;
}

async function obtenerPacientePorDocumento(nroDocumento) {
  const pool = await getMssql();

  try {
    const rs = await pool.request()
      .input('nroDocumento', String(nroDocumento || '').trim())
      .query(selectPacientePorDocumentoSQL());

    const x = rs.recordset?.[0];
    if (!x) return null;

    return {
      nro_documento: String(x.nro_documento || '').trim(),
      cod_perso: String(x.cod_perso || '').trim(),
      cod_tipod: String(x.cod_tipod || '').trim(),
      paciente: String(x.paciente || '').trim(),
      prinombr: String(x.prinombr || '').trim(),
      segnombr: String(x.segnombr || '').trim(),
      apepater: String(x.apepater || '').trim(),
      apemater: String(x.apemater || '').trim(),
      nro_cel: x.nro_cel ? String(x.nro_cel).trim() : null,
      fechanac: x.fechanac,
    };
  } catch (e) {
    console.error('[SIGEHO][pacientePorDocumento] error MSSQL:', e?.message || e);
    return null;
  }
}

async function contarPersonasActivasPorCelular(celular) {
  const pool = await getMssql();

  try {
    const rs = await pool.request()
      .input('celular', String(celular || '').trim())
      .query(`
        SET NOCOUNT ON;
        SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED;

        SELECT COUNT(*) AS total
        FROM SIGEHOV2GENE.GENE.PERSONA WITH (NOLOCK)
        WHERE ESTADORG = '1'
          AND LTRIM(RTRIM(TELFCELU)) = LTRIM(RTRIM(@celular));
      `);

    return Number(rs.recordset?.[0]?.total || 0);
  } catch (e) {
    console.error('[SIGEHO][contarCelular] error MSSQL:', e?.message || e);
    return 0;
  }
}

module.exports = {
  obtenerPacientePorDocumento,
  contarPersonasActivasPorCelular,
};