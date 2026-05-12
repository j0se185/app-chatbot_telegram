function isNonEmptyString(v) {
  return typeof v === 'string' && v.trim().length > 0;
}

function isDigitsOnly(v) {
  return typeof v === 'string' && /^\d+$/.test(v.trim());
}

function validateEnviarMensaje(req, res, next) {
  const { chat_id, mensaje } = req.body || {};

  if (!isNonEmptyString(String(chat_id || ''))) {
    return res.status(400).json({ ok: false, error: 'chat_id es obligatorio' });
  }

  if (!isNonEmptyString(String(mensaje || ''))) {
    return res.status(400).json({ ok: false, error: 'mensaje es obligatorio' });
  }

  next();
}

function validateEnviarArchivo(req, res, next) {
  const { chat_id, file_path, file_name, caption } = req.body || {};

  if (!isNonEmptyString(String(chat_id || ''))) {
    return res.status(400).json({ ok: false, error: 'chat_id es obligatorio' });
  }

  if (!isNonEmptyString(String(file_path || ''))) {
    return res.status(400).json({ ok: false, error: 'file_path es obligatorio' });
  }

  if (String(file_path).includes('\0')) {
    return res.status(400).json({ ok: false, error: 'file_path inválido' });
  }

  if (file_name != null && typeof file_name !== 'string') {
    return res.status(400).json({ ok: false, error: 'file_name debe ser texto' });
  }

  if (caption != null && typeof caption !== 'string') {
    return res.status(400).json({ ok: false, error: 'caption debe ser texto' });
  }

  next();
}

function validateEnviarRecordatorio(req, res, next) {
  const { chat_id, texto, nro_documento, cod_perso, coProgci, codEpicb } = req.body || {};

  if (!isNonEmptyString(String(chat_id || ''))) {
    return res.status(400).json({ ok: false, error: 'chat_id es obligatorio' });
  }

  if (!isNonEmptyString(String(texto || ''))) {
    return res.status(400).json({ ok: false, error: 'texto es obligatorio' });
  }

  if (nro_documento != null && String(nro_documento).trim() !== '' && !isDigitsOnly(String(nro_documento))) {
    return res.status(400).json({ ok: false, error: 'nro_documento debe contener solo números' });
  }

  if (cod_perso != null && String(cod_perso).trim() !== '' && !isDigitsOnly(String(cod_perso))) {
    return res.status(400).json({ ok: false, error: 'cod_perso debe contener solo números' });
  }

  if (coProgci != null && String(coProgci).trim() !== '' && !isDigitsOnly(String(coProgci))) {
    return res.status(400).json({ ok: false, error: 'coProgci debe contener solo números' });
  }

  if (codEpicb != null && String(codEpicb).trim() !== '' && !isDigitsOnly(String(codEpicb))) {
    return res.status(400).json({ ok: false, error: 'codEpicb debe contener solo números' });
  }

  next();
}

function validateVincularDocumento(req, res, next) {
  const { nro_documento, cod_perso, chat_id, first_name } = req.body || {};

  if (!isDigitsOnly(String(nro_documento || ''))) {
    return res.status(400).json({ ok: false, error: 'nro_documento es obligatorio y debe contener solo números' });
  }

  if (cod_perso != null && String(cod_perso).trim() !== '' && !isDigitsOnly(String(cod_perso))) {
    return res.status(400).json({ ok: false, error: 'cod_perso debe contener solo números' });
  }

  if (!isNonEmptyString(String(chat_id || ''))) {
    return res.status(400).json({ ok: false, error: 'chat_id es obligatorio' });
  }

  if (first_name != null && typeof first_name !== 'string') {
    return res.status(400).json({ ok: false, error: 'first_name debe ser texto' });
  }

  next();
}

module.exports = {
  validateEnviarMensaje,
  validateEnviarArchivo,
  validateEnviarRecordatorio,
  validateVincularDocumento
};