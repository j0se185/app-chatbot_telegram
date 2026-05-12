// src/bot/manejadores/botones.js
// Maneja botones/callbacks inline de Telegram.

const { procesarConfirmacionTelegram } = require('../../modules/confirmaciones');

function parseConfirmData(data) {
  const partes = String(data || '').split(':');

  if (partes.length !== 6) return null;

  const [tipo, cod_perso, coProgci, codEpicb, nroPeriodo, resp] = partes;

  if (tipo !== 'confirm') return null;
  if (!coProgci) return null;
  if (!['SI', 'NO'].includes(resp)) return null;

  return {
    cod_perso,
    coProgci,
    codEpicb,
    nroPeriodo,
    resp,
  };
}

async function responderCallback(tg, callbackQueryId, texto) {
  try {
    if (typeof tg.answerCallbackQuery === 'function') {
      await tg.answerCallbackQuery(callbackQueryId, texto);
      return;
    }

    if (tg.bot && typeof tg.bot.answerCallbackQuery === 'function') {
      await tg.bot.answerCallbackQuery(callbackQueryId, { text: texto });
      return;
    }

    if (tg.client && typeof tg.client.answerCallbackQuery === 'function') {
      await tg.client.answerCallbackQuery(callbackQueryId, { text: texto });
    }
  } catch (e) {
    console.warn('[BOTONES] no se pudo responder callback:', e.message);
  }
}

function attach(deps) {
  const { tg } = deps;
  if (!tg) throw new Error('no se recibió tg adapter');

    const handler = async (query) => {
    const data = query?.data;
    const chatId = query?.message?.chat?.id;
    const callbackQueryId = query?.id;

    if (!chatId) {
      console.error('[BOTONES] callback sin chatId:', data);
      return;
    }



    const parsed = parseConfirmData(data);

    if (!parsed) return;

    const username = query?.from?.username || null;

    try {
      await responderCallback(tg, callbackQueryId, 'Procesando respuesta...');

      const messageId = query?.message?.message_id;

      if (messageId && typeof tg.quitarBotones === 'function') {
        await tg.quitarBotones(chatId, messageId);
      }

      const result = await procesarConfirmacionTelegram({
        cod_perso: parsed.cod_perso,
        nro_documento: null,
        chatId: String(chatId),
        username,
        coProgci: parsed.coProgci,
        codEpicb: parsed.codEpicb,
        nroPeriodo: parsed.nroPeriodo,
        resp: parsed.resp,
      });

      await tg.sendText(String(chatId), result.texto);

      console.log(
        '[BOTONES] confirmación procesada -> chat',
        chatId,
        'coProgci',
        parsed.coProgci,
        'resp',
        parsed.resp
      );

    } catch (e) {
      console.error('[BOTONES] error procesando confirmación:', e.message);

      await tg.sendText(
        String(chatId),
        '⚠️ No se pudo registrar su respuesta en este momento. Por favor, intente nuevamente.'
      );
    }
  };

  if (typeof tg.onCallbackQuery === 'function') {
    tg.onCallbackQuery(handler);
    return;
  }

  if (tg.bot && typeof tg.bot.on === 'function') {
    tg.bot.on('callback_query', handler);
    return;
  }

  if (tg.client && typeof tg.client.on === 'function') {
    tg.client.on('callback_query', handler);
    return;
  }

  throw new Error('El adapter tg no expone onCallbackQuery, bot.on ni client.on');
}

module.exports = {
  attach,
};