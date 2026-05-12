const swaggerUi = require('swagger-ui-express');
const swaggerJSDoc = require('swagger-jsdoc');

const swaggerDefinition = {
  openapi: '3.0.0',
  info: {
    title: 'Bot Telegram HNCH',
    version: '1.0.0',
    description: 'Documentación de la API interna del bot de Telegram HNCH'
  },
  servers: [
    {
      url: `http://localhost:${process.env.PORT || 3001}`,
      description: 'Servidor local'
    }
  ],
  components: {
    securitySchemes: {
      ApiKeyAuth: {
        type: 'apiKey',
        in: 'header',
        name: 'x-api-key'
      }
    },
    schemas: {
      EnviarMensajeRequest: {
        type: 'object',
        required: ['chat_id', 'mensaje'],
        properties: {
          chat_id: { type: 'string', example: '8563817908' },
          mensaje: { type: 'string', example: 'Hola desde API protegida' }
        }
      },
      EnviarArchivoRequest: {
        type: 'object',
        required: ['chat_id', 'file_path'],
        properties: {
          chat_id: { type: 'string', example: '8563817908' },
          file_path: { type: 'string', example: 'public/documentos/archivo.pdf' },
          file_name: { type: 'string', example: 'archivo.pdf' },
          caption: { type: 'string', example: 'Se adjunta documento' }
        }
      },
      EnviarRecordatorioRequest: {
        type: 'object',
        required: ['chat_id', 'texto'],
        properties: {
          chat_id: { type: 'string', example: '8563817908' },
          texto: { type: 'string', example: 'Le recordamos su cita médica' },
          nro_documento: { type: 'string', example: '44041498' },
cod_perso: { type: 'string', example: '123456' },
          coProgci: { type: 'string', example: '1234567' },
          codEpicb: { type: 'string', example: '1' }
        }
      },
VincularDocumentoRequest: {
  type: 'object',
  required: ['nro_documento', 'chat_id'],
  properties: {
    nro_documento: { type: 'string', example: '44041498' },
    cod_perso: { type: 'string', example: '123456' },
    cod_tipod: { type: 'string', example: '1' },
    chat_id: { type: 'string', example: '8563817908' },
    first_name: { type: 'string', example: 'JOSE' }
  }
},
      OkQueuedResponse: {
        type: 'object',
        properties: {
          ok: { type: 'boolean', example: true },
          queued: { type: 'boolean', example: true }
        }
      },
      OkResponse: {
        type: 'object',
        properties: {
          ok: { type: 'boolean', example: true }
        }
      }
    }
  },
  security: [
    {
      ApiKeyAuth: []
    }
  ]
};

const swaggerOptions = {
  definition: swaggerDefinition,
  apis: ['./src/routes/*.js']
};

const swaggerSpec = swaggerJSDoc(swaggerOptions);

module.exports = { swaggerUi, swaggerSpec };