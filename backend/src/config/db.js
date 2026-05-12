// src/config/db.js
// Manejo de pools (MSSQL + MySQL) robusto para evitar "Connection is closed"

require('dotenv').config();
const mssql = require('mssql');
const mysql = require('mysql2/promise');

let logger;
try { logger = require('../shared/logger'); } catch { logger = console; }

/* =========================
 *  MSSQL (SIGEHO / LABCORE)
 * ========================= */

const SIGEHO_CONFIG = {
  server: process.env.DB_SIGEHO_SERVER,
  port: Number(process.env.DB_SIGEHO_PORT || 1433),
  user: process.env.DB_SIGEHO_USER,
  password: process.env.DB_SIGEHO_PASSWORD,
  database: process.env.DB_SIGEHO_DATABASE, // SIGEHOV2HCE (tu DB "contexto")
   requestTimeout: Number(process.env.DB_SIGEHO_REQUEST_TIMEOUT || 60000),
  connectionTimeout: Number(process.env.DB_SIGEHO_CONNECTION_TIMEOUT || 30000),
  
  options: {
    encrypt: String(process.env.DB_ENCRYPT || 'false') === 'true',
    trustServerCertificate: String(process.env.DB_TRUST_SERVER_CERTIFICATE || 'true') === 'true',
    enableArithAbort: true,
    appName: 'chatbot_t',
  },
  pool: {
    max: 10,
    min: 1,
    idleTimeoutMillis: 30000
  }
};

let _mssqlPool = null;
let _mssqlConnecting = null;

function isPoolUsable(pool) {
  // mssql v9 expone pool.connected; si no, validamos con simple flag
  return !!(pool && pool.connected);
}

async function _connectMssql() {
  if (_mssqlConnecting) return _mssqlConnecting;
  _mssqlConnecting = (async () => {
    try {
      const pool = new mssql.ConnectionPool(SIGEHO_CONFIG);
      pool.on('error', err => {
        (logger || console).error('[MSSQL] pool error:', err?.message || err);
      });
      await pool.connect();
      (logger || console).info(`[MSSQL] conectado a ${SIGEHO_CONFIG.server} ${SIGEHO_CONFIG.database}`);
      _mssqlPool = pool;
      return _mssqlPool;
    } catch (e) {
      _mssqlPool = null;
      throw e;
    } finally {
      _mssqlConnecting = null;
    }
  })();
  return _mssqlConnecting;
}

async function getMssql() {
  try {
    if (isPoolUsable(_mssqlPool)) return _mssqlPool;
    return await _connectMssql();
  } catch (e) {
    (logger || console).error('[MSSQL] connect fallo:', e?.message || e);
    // reintento simple
    try {
      await new Promise(r => setTimeout(r, 1000));
      return await _connectMssql();
    } catch (e2) {
      (logger || console).error('[MSSQL] reintento fallo:', e2?.message || e2);
      throw e2;
    }
  }
}

// alias de compatibilidad (hay módulos tuyos que usan getPool)
const getPool = getMssql;

// Nunca llames mssql.close() global; rompería el pool compartido
// Exportamos el namespace para tipos (sql.VarChar, etc.)
const sql = mssql;

/* =================
 *  MySQL (chatbot)
 * ================= */

const MYSQL_CONFIG = {
  host: process.env.MYSQL_HOST || '127.0.0.1',
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.MYSQL_USER || 'root',
  password: process.env.MYSQL_PASSWORD || '',
  database: process.env.MYSQL_DATABASE || 'chatbot_hnch',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4'
};

let _mysqlPool = null;

async function getMysql() {
  if (_mysqlPool) return _mysqlPool;
  _mysqlPool = await mysql.createPool(MYSQL_CONFIG);
  (logger || console).info(`[MySQL] pool creado en ${MYSQL_CONFIG.host} ${MYSQL_CONFIG.database}`);
  return _mysqlPool;
}

module.exports = {
  // MSSQL
  sql,
  getMssql,
  getPool,   // alias compat

  // MySQL
  getMysql
};
