// src/bot/adaptador.js
// adaptador simple sobre node-telegram-bot-api para homogenizar envíos y eventos
// todo en español, comentarios en minúsculas

const fs = require('fs');
const path = require('path');
const TelegramBot = require('node-telegram-bot-api');

function createTelegramAdapter({ token, polling = true, logger = console }) {
  if (!token || !String(token).trim()) {
    throw new Error('TELEGRAM_BOT_TOKEN no definido en .env');
  }

  const bot = new TelegramBot(token, { polling });

  async function sendText(chatId, text, extra = {}) {
    try {
      return await bot.sendMessage(chatId, text, {
        parse_mode: extra.parse_mode || 'HTML',
        disable_web_page_preview: extra.disable_web_page_preview ?? true,
        reply_markup: extra.reply_markup || undefined,
      });
    } catch (err) {
      logger.error('[TG][sendText] error:', err?.message || err);
      throw err;
    }
  }


  async function sendInlineButtons(chatId, text, rows = []) {
    return sendText(chatId, text, {
      reply_markup: {
        inline_keyboard: rows,
      },
    });
  }

  async function pedirContacto(
    chatId,
    text = '📲 Para validar su identidad, presione el botón de abajo:'
  ) {
    return sendText(chatId, text, {
      reply_markup: {
        keyboard: [
          [{ text: '📲 COMPARTIR MI CELULAR Y VALIDAR', request_contact: true }],
        ],
        resize_keyboard: true,
        one_time_keyboard: true,
      },
    });
  }

  async function sendButtons(chatId, text, rows = []) {
    return sendText(chatId, text, { reply_markup: { inline_keyboard: rows } });
  }

  // envío genérico de archivo: si es imagen usa photo, si no document
  async function sendFile(chatId, filePath, fileName = null, caption = null) {
    try {
      const abs = path.isAbsolute(filePath) ? filePath : path.join(process.cwd(), filePath);
      if (!fs.existsSync(abs)) throw new Error('archivo no existe: ' + abs);

      const stat = fs.statSync(abs);
      if (!stat.isFile()) throw new Error('la ruta no corresponde a un archivo: ' + abs);
      if (stat.size <= 0) throw new Error('archivo vacío: ' + abs);

      const lower = abs.toLowerCase();
      const isImage = /\.(png|jpe?g|gif|webp)$/i.test(lower);

      const stream = fs.createReadStream(abs);
      const nombre = fileName || path.basename(abs);

      if (isImage) {
        return await bot.sendPhoto(
          chatId,
          stream,
          {
            caption: caption || undefined,
            parse_mode: 'HTML',
          },
          {
            filename: nombre,
            contentType: undefined,
          }
        );
      }

      return await bot.sendDocument(
        chatId,
        stream,
        {
          caption: caption || undefined,
          parse_mode: 'HTML',
        },
        {
          filename: nombre,
          contentType: 'application/pdf',
        }
      );

    } catch (err) {
      logger.error('[TG][sendFile] error:', err?.message || err);
      throw err;
    }
  }

  function onText(regex, handler) { bot.onText(regex, handler); }
  function onMessage(handler) { bot.on('message', handler); }
  function onCallbackQuery(handler) { bot.on('callback_query', handler); }
  async function quitarBotones(chatId, messageId) {
  try {
    return await bot.editMessageReplyMarkup(
      { inline_keyboard: [] },
      {
        chat_id: chatId,
        message_id: messageId,
      }
    );
  } catch (err) {
    logger.warn('[TG][quitarBotones] no se pudo quitar botones:', err?.message || err);
    return null;
  }
}
  function getBotInstance() { return bot; }

  logger.info(`[TG] adaptador inicializado. modo=${polling ? 'polling' : 'webhook'}`);

  return {
    bot,
    sendText,
    sendButtons,
    sendFile,
    quitarBotones,
    onText,
    onMessage,
    onCallbackQuery,
    getBotInstance,
  };
}

module.exports = {
  createTelegramAdapter,
};