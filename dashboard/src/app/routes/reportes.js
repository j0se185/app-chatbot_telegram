// src/app/routes/reportes.js
const express = require('express');
const router = express.Router();

const reports = require('../controllers/reportes');

/**
 * @swagger
 * /api/reportes/citas-detalle:
 *   get:
 *     summary: Obtener reporte de citas
 *     description: Retorna el listado de citas con filtros y paginación.
 *     tags:
 *       - Reportes
 *     parameters:
 *       - in: query
 *         name: desde
 *         schema:
 *           type: string
 *           example: 2026-04-01
 *         description: Fecha inicial en formato YYYY-MM-DD
 *       - in: query
 *         name: hasta
 *         schema:
 *           type: string
 *           example: 2026-04-30
 *         description: Fecha final en formato YYYY-MM-DD
 *       - in: query
 *         name: especialidad
 *         schema:
 *           type: string
 *           example: CARDIOLOGÍA
 *       - in: query
 *         name: medico
 *         schema:
 *           type: string
 *           example: PEREZ
 *       - in: query
 *         name: respuesta
 *         schema:
 *           type: string
 *           example: PENDIENTE
 *       - in: query
 *         name: estado_entrega
 *         schema:
 *           type: string
 *           example: ENVIADO
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *           example: 44041498
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           example: 100
 *       - in: query
 *         name: offset
 *         schema:
 *           type: integer
 *           example: 0
 *     responses:
 *       200:
 *         description: Reporte obtenido correctamente
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ReporteCitasResponse'
 */
router.get('/citas-detalle', reports.citasDetalle);



/**
 * @swagger
 * /api/reportes/citas-detalle.xlsx:
 *   get:
 *     summary: Exportar reporte en Excel
 *     description: Genera un archivo Excel con el detalle de citas.
 *     tags:
 *       - Reportes
 *     responses:
 *       200:
 *         description: Archivo Excel generado correctamente
 */
router.get('/citas-detalle.xlsx', reports.citasDetalleXlsx);

/**
 * @swagger
 * /api/reportes/citas-sin-notificar:
 *   get:
 *     summary: Obtener citas sin notificar
 *     description: Retorna citas que aún no han sido enviadas al paciente.
 *     tags:
 *       - Reportes
 *     responses:
 *       200:
 *         description: Datos obtenidos correctamente
 */
router.get('/citas-sin-notificar', reports.citasSinNotificar);

/**
 * @swagger
 * /api/reportes/stream-pendientes:
 *   get:
 *     summary: Flujo en tiempo real de citas pendientes
 *     description: Devuelve actualizaciones en vivo de citas pendientes mediante streaming.
 *     tags:
 *       - Reportes
 *     responses:
 *       200:
 *         description: Streaming activo
 */
router.get('/stream-pendientes', reports.streamPendientes);

/**
 * @swagger
 * /api/reportes/sample:
 *   get:
 *     summary: Endpoint de prueba
 *     description: Endpoint de prueba para validar funcionamiento del servicio.
 *     tags:
 *       - Reportes
 *     responses:
 *       200:
 *         description: Respuesta de prueba
 */
router.get('/sample', reports.sample);

router.get('/cobertura-telegram', reports.coberturaTelegram);

module.exports = router;