// Configuración de Swagger para el dashboard
const swaggerUi = require('swagger-ui-express');
const swaggerJSDoc = require('swagger-jsdoc');

const swaggerDefinition = {
  openapi: '3.0.0',
  info: {
    title: 'Dashboard Chatbot HNCH',
    version: '1.0.0',
    description: 'API de reportes, KPIs y estado del sistema'
  },
  servers: [
    {
      url: `http://localhost:${process.env.PORT || 3600}`,
      description: 'Servidor local'
    }
  ],
  components: {
    schemas: {
      PingResponse: {
        type: 'object',
        properties: {
          ok: { type: 'boolean', example: true },
          name: { type: 'string', example: 'dashboard-chatbot-t' },
          env: { type: 'string', example: 'development' },
          version: { type: 'string', example: '1.0.0' },
          db: { type: 'string', example: 'ok' },
          uptime: { type: 'number', example: 123.45 },
          time: { type: 'string', example: '2026-04-26T18:49:47.445Z' }
        }
      },

      CitaDetalle: {
        type: 'object',
        properties: {
          cod_cita: { type: 'string', example: '1234567' },
          fecha_cita: { type: 'string', example: '2026-04-26' },
          hora: { type: 'string', example: '08:30' },
          especialidad: { type: 'string', example: 'CARDIOLOGÍA' },
          actividad: { type: 'string', example: 'CONSULTA EXTERNA' },
          medico: { type: 'string', example: 'JUAN PÉREZ' },
          paciente: { type: 'string', example: 'MARÍA LÓPEZ' },
          nro_documento: { type: 'string', example: '44041498' },
          nro_cel: { type: 'string', example: '961796166' },
          detalle_entrega: { type: 'string', example: 'ENVIADO' },
          respuesta: { type: 'string', example: 'PENDIENTE' }
        }
      },

      ReporteCitasResponse: {
        type: 'object',
        properties: {
          total: { type: 'integer', example: 10 },
          rows: {
            type: 'array',
            items: {
              $ref: '#/components/schemas/CitaDetalle'
            }
          }
        }
      }
    }
  }
};

const swaggerOptions = {
  definition: swaggerDefinition,
  apis: ['./src/app/routes/*.js']
};

const swaggerSpec = swaggerJSDoc(swaggerOptions);

module.exports = { swaggerUi, swaggerSpec };