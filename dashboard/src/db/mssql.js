// src/db/mssql.js
// Pool único MSSQL (SIGEHO/LABCORE) con mssql + timeouts y slow query log.

const mssql = require('mssql');

// Lee envs con ambos prefijos para compatibilidad (chatbot usa DB_SIGEHO_*, reportes usa MSSQL_*)
const HOST = process.env.DB_SIGEHO_SERVER || process.env.MSSQL_HOST;
const PORT = +(process.env.DB_SIGEHO_PORT || process.env.MSSQL_PORT || 1433);
const USER = process.env.DB_SIGEHO_USER || process.env.MSSQL_USER;
const PASS = process.env.DB_SIGEHO_PASSWORD || process.env.MSSQL_PASSWORD;
const DB   = process.env.DB_SIGEHO_DATABASE || process.env.MSSQL_DATABASE;

const OPT_ENCRYPT = String(process.env.DB_ENCRYPT ?? process.env.MSSQL_ENCRYPT ?? 'false').toLowerCase() === 'true';
const OPT_TRUST   = String(process.env.DB_TRUST_SERVER_CERTIFICATE ?? process.env.MSSQL_TRUST_SERVER_CERTIFICATE ?? 'true').toLowerCase() === 'true';

const MSSQL_POOL_MAX  = +(process.env.MSSQL_POOL_MAX || 15);
const MSSQL_POOL_MIN  = +(process.env.MSSQL_POOL_MIN || 2);
const MSSQL_POOL_IDLE = +(process.env.MSSQL_POOL_IDLE || 30000);
const MSSQL_CONN_TIMEOUT = +(process.env.MSSQL_CONN_TIMEOUT || 15000);
const MSSQL_REQ_TIMEOUT  = +(process.env.MSSQL_REQ_TIMEOUT  || 30000);

if (!globalThis.__MSSQL_SINGLETON__) {
  globalThis.__MSSQL_SINGLETON__ = { pool: null };
}

async function getPool() {
  if (globalThis.__MSSQL_SINGLETON__.pool) return globalThis.__MSSQL_SINGLETON__.pool;

  const config = {
    server: HOST,
    port: PORT,
    user: USER,
    password: PASS,
    database: DB,
    options: {
      encrypt: OPT_ENCRYPT,
      trustServerCertificate: OPT_TRUST,
      enableArithAbort: true,
      connectionTimeout: MSSQL_CONN_TIMEOUT,
      requestTimeout: MSSQL_REQ_TIMEOUT,
    },
    pool: {
      max: MSSQL_POOL_MAX,
      min: MSSQL_POOL_MIN,
      idleTimeoutMillis: MSSQL_POOL_IDLE,
    }
  };

  const pool = new mssql.ConnectionPool(config);
  pool.on('error', err => console.error('[MSSQL] pool error', err));
  await pool.connect();
  console.info('[DB] MSSQL pool conectado');
  globalThis.__MSSQL_SINGLETON__.pool = pool;
  return pool;
}

// Reemplaza ? por @p0, @p1... (para reusar SQL parametrizado estilo MySQL)
function replacePlaceholders(sql) {
  let count = 0;
  return sql.replace(/\?/g, () => `@p${count++}`);
}

function withTimeout(promise, ms, label = 'DB query timeout') {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(label)), ms);
    promise.then(v => { clearTimeout(t); resolve(v); },
                 e => { clearTimeout(t); reject(e); });
  });
}

async function query(sqlText, params = []) {
  const pool = await getPool();
  const t0 = Date.now();
  try {
    const request = pool.request();
    params.forEach((val, i) => request.input(`p${i}`, val));
    request.timeout = MSSQL_REQ_TIMEOUT;
    const q = replacePlaceholders(sqlText);
    const res = await withTimeout(request.query(q), MSSQL_REQ_TIMEOUT + 2000, 'MSSQL query timeout');
    const rows = res?.recordset || [];
    const ms = Date.now() - t0;
    if (ms > 1000) console.warn(`[MSSQL] Slow query (${ms} ms): ${q}`);
    return rows;
  } catch (err) {
    console.error('[MSSQL] Query error:', err?.message || err);
    throw err;
  }
}

module.exports = { getPool, query };
