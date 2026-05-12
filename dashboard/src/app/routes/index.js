// src/app/routes/index.js
const express = require('express');
const router = express.Router();

const estadoSistema = require('../controllers/estadoSistema');

/**
 * @swagger
 * /api/ping:
 *   get:
 *     summary: Verificar estado del sistema
 *     description: Comprueba que el backend esté activo y que MySQL responda correctamente.
 *     tags:
 *       - Sistema
 *     responses:
 *       200:
 *         description: Estado del sistema obtenido correctamente
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PingResponse'
 */
router.get('/ping', estadoSistema.ping);

module.exports = router;