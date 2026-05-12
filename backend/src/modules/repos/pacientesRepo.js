const { getMysql } = require('../../config/db');
const { ensureTables, TB_PAC } = require('./tablasRepo');

async function upsertPacienteTelegram({
  chat_id,
  username = '',
  nro_documento = null,
  cod_perso = null,
  cod_tipod = null,
  first_name = null,
  last_name = null,
  phone = null
}) {
  await ensureTables();
  const my = await getMysql();

  if (!nro_documento) return;

  await my.execute(
    `INSERT INTO \`${TB_PAC}\` (
      nro_documento,
      cod_perso,
      cod_tipod,
      chat_id,
      username,
      first_name,
      last_name,
      phone
    )
    VALUES (?,?,?,?,?,?,?,?)
 ON DUPLICATE KEY UPDATE
  cod_perso = COALESCE(VALUES(cod_perso), cod_perso),
  cod_tipod = COALESCE(VALUES(cod_tipod), cod_tipod),
  username = COALESCE(VALUES(username), username),
  first_name = COALESCE(VALUES(first_name), first_name),
  last_name = COALESCE(VALUES(last_name), last_name),
  phone = COALESCE(VALUES(phone), phone)`,
    [
      String(nro_documento),
      cod_perso ? String(cod_perso) : null,
      cod_tipod ? String(cod_tipod) : null,
      String(chat_id),
      username || null,
      first_name || null,
      last_name || null,
      phone || null
    ]
  );
}

async function getChatMapByChatId(chat_id) {
  await ensureTables();
  const my = await getMysql();

  const [rows] = await my.execute(
    `
    SELECT 
      chat_id,
      username,
      nro_documento,
      cod_perso,
      cod_tipod
    FROM \`${TB_PAC}\`
    WHERE chat_id = ?
    LIMIT 1
    `,
    [String(chat_id)]
  );

  return rows?.[0] || null;
}

async function getSesionValidadaByCodPerso(codPerso) {
  const my = await getMysql();

  const [rows] = await my.execute(`
    SELECT chat_id, telefono, nro_documento, cod_perso, cod_tipod, validado, fecha_validacion
    FROM sesiones_telegram
    WHERE cod_perso = ?
      AND validado = 1
    LIMIT 1
  `, [String(codPerso).trim()]);

  return rows?.[0] || null;
}

async function chatRecienValidado(chatId, segundos = 180) {
  const my = await getMysql();

  const [rows] = await my.execute(`
    SELECT 1
    FROM sesiones_telegram
    WHERE chat_id = ?
      AND validado = 1
      AND fecha_validacion IS NOT NULL
      AND TIMESTAMPDIFF(SECOND, fecha_validacion, NOW()) < ?
    LIMIT 1
  `, [String(chatId), Number(segundos)]);

  return rows.length > 0;
}

module.exports = {
  upsertPacienteTelegram,
  getChatMapByChatId,
  getSesionValidadaByCodPerso,
  chatRecienValidado,
};