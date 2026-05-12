const { getMysql } = require('../../config/db');
const { ensureTables, TB_ENTR } = require('./tablasRepo');

async function registrarEntrante({ canal = 'TG', chat_id, texto, username = '' }) {
  try {
    await ensureTables();
    const my = await getMysql();

    const [sesionRows] = await my.execute(
      `SELECT nro_documento, cod_perso, cod_tipod
       FROM sesiones_telegram
       WHERE chat_id = ?
       LIMIT 1`,
      [String(chat_id)]
    );

    const sesion = sesionRows?.[0] || null;

    await my.execute(
      `INSERT INTO \`${TB_ENTR}\` (
        canal,
        chat_id,
        nro_documento,
        cod_perso,
        cod_tipod,
        texto,
        username
      )
      VALUES (?,?,?,?,?,?,?)`,
      [
        canal,
        String(chat_id),
        sesion?.nro_documento ? String(sesion.nro_documento) : null,
        sesion?.cod_perso || null,
        sesion?.cod_tipod || null,
        texto || '',
        username || null
      ]
    );
  } catch (e) {
    console.error('[ENTRANTES] error registrando entrante:', e.message);
  }
}

module.exports = {
  registrarEntrante,
};