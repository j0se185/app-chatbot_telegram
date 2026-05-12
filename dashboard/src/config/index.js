// Configuración central del backend del dashboard.
// Carga variables de entorno desde .env y define los parámetros
// de ejecución de la app, conexión a SQL Server/SIGEHOV2 y MySQL.

require('dotenv').config();

const cfg = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3600', 10),
  appName: process.env.APP_NAME || 'reportes-chatbot',

  db: {
    client: process.env.DB_CLIENT || 'sqlserver',
    mssql: {
      server: process.env.MSSQL_HOST || 'localhost',
      port: parseInt(process.env.MSSQL_PORT || '1433', 10),
      user: process.env.MSSQL_USER || 'sa',
      password: process.env.MSSQL_PASSWORD || '',
      database: process.env.MSSQL_DATABASE || 'master',
      options: {
        encrypt: (process.env.MSSQL_ENCRYPT || 'false') === 'true',
        trustServerCertificate: (process.env.MSSQL_TRUST_SERVER_CERTIFICATE || 'true') === 'true'
      },
      pool: { max: 10, min: 0, idleTimeoutMillis: 30000 }
    },
    mysql: {
      host: process.env.MYSQL_HOST || 'localhost',
      port: parseInt(process.env.MYSQL_PORT || '3306', 10),
      user: process.env.MYSQL_USER || 'root',
      password: process.env.MYSQL_PASSWORD || '',
      database: process.env.MYSQL_DATABASE || 'test',
      waitForConnections: true,
      connectionLimit: parseInt(process.env.MYSQL_CONN_LIMIT || '10', 10),
      queueLimit: 0
    }
  }
};

module.exports = cfg;
