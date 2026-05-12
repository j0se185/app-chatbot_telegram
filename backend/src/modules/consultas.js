const { obtenerCitasCachePorCodPerso } = require('./citasCache');
const { construirMensajeRecordatorio } = require('./citasMensajes');

async function consultarCitasFuturas({ cod_perso, nro_documento }) {
  const documento = nro_documento || '-';

  try {
    if (!cod_perso) {
      return [
        '📅 <b>Citas pendientes</b>',
        `Documento: ${documento}`,
        '',
        'No se pudo identificar al paciente.'
      ].join('\n');
    }

    const citas = await obtenerCitasCachePorCodPerso(cod_perso);

    citas.sort((a, b) => {
      const fa = `${a.fecha_cita || ''} ${a.hora_cita || ''}`;
      const fb = `${b.fecha_cita || ''} ${b.hora_cita || ''}`;
      return fa.localeCompare(fb);
    });

    if (!citas.length) {
      return [
        '📅 <b>Citas pendientes</b>',
        `Documento: ${documento}`,
        '',
        'No se encontraron citas pendientes.'
      ].join('\n');
    }

    const partes = [];
    let actual = '';

    for (const cita of citas) {
      const bloque = construirMensajeRecordatorio(cita);

      const candidato = actual
        ? `${actual}\n\n━━━━━━━━━━━━━━━\n\n${bloque}`
        : bloque;

      if (candidato.length > 3500) {
        if (actual) partes.push(actual);
        actual = bloque;
      } else {
        actual = candidato;
      }
    }

    if (actual) partes.push(actual);

    return partes;
  } catch (e) {
    console.error('[CONSULTAS][citas futuras] error:', e?.message || e);

    return [
      '📅 <b>Citas pendientes</b>',
      `Documento: ${documento}`,
      '',
      'Ocurrió un error al consultar sus citas.'
    ].join('\n');
  }
}

async function consultarHistorialCitas(nro_documento) {
  return [
    '📋 *Historial de citas*',
    `Documento: ${nro_documento}`,
    '',
    'Función en preparación.'
  ].join('\n');
}

module.exports = {
  consultarCitasFuturas,
  consultarHistorialCitas
};