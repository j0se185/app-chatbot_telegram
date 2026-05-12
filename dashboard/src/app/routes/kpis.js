// C:\apps\reportes\src\app\routes\kpis.js
const express = require('express');
const router = express.Router();

const {
  citasPorEspecialidadTurno,

} = require('../controllers/kpis');

/**
 * @swagger
 * /api/kpis/citas-por-especialidad-turno:
 *   get:
 *     summary: KPIs por especialidad y turno
 *     description: Retorna métricas agrupadas por especialidad y turno.
 *     tags:
 *       - KPIs
 *     responses:
 *       200:
 *         description: KPIs generados correctamente
 */
router.get('/citas-por-especialidad-turno', citasPorEspecialidadTurno);



module.exports = router;