// src/modules/notificacionesRepo.js
// Archivo puente: reúne todos los repos separados

module.exports = {
  ...require('./repos/tablasRepo'),
  ...require('./repos/pacientesRepo'),
  ...require('./repos/entrantesRepo'),
  ...require('./repos/enviosRepo'),
  ...require('./repos/pendientesRepo'),
};