// src/db/index.js
// Pool único MySQL/MariaDB con mysql2/promise + timeouts, slow-query log
// y verbosidad opcional controlada por variables de entorno.

const mysql = require('mysql2/promise');

const MYSQL_HOST = process.env.MYSQL_HOST || process.env.DB_HOST || '127.0.0.1';
const MYSQL_PORT = +(process.env.MYSQL_PORT || process.env.DB_PORT || 3306);
const MYSQL_USER = process.env.MYSQL_USER || process.env.DB_USER || 'root';
const MYSQL_PASSWORD = process.env.MYSQL_PASSWORD || process.env.DB_PASS || '';
const MYSQL_DATABASE = process.env.MYSQL_DATABASE || process.env.DB_NAME || 'chatbot_hnch';
const MYSQL_CONN_LIMIT = +(process.env.MYSQL_CONN_LIMIT || 10);
const MYSQL_CONNECT_TIMEOUT = +(process.env.MYSQL_CONNECT_TIMEOUT || 15000); // ms
const MYSQL_REQ_TIMEOUT = +(process.env.MYSQL_REQ_TIMEOUT || 15000);         // ms
const DB_TZ = process.env.DB_TZ || 'Z';

// Control de logs del pool y umbral de slow query
const MYSQL_POOL_VERBOSE = String(process.env.MYSQL_POOL_VERBOSE || 'false').toLowerCase() === 'true';
const MYSQL_SLOW_QUERY_MS = +(process.env.MYSQL_SLOW_QUERY_MS || 500);

// Singleton global (evita múltiples pools dentro del mismo proceso)
if (!globalThis.__MYSQL_SINGLETON__) {
  globalThis.__MYSQL_SINGLETON__ = { pool: null };
}

async function getPool() {
  if (globalThis.__MYSQL_SINGLETON__.pool) return globalThis.__MYSQL_SINGLETON__.pool;

  const pool = await mysql.createPool({
    host: MYSQL_HOST,
    port: MYSQL_PORT,
    user: MYSQL_USER,
    password: MYSQL_PASSWORD,
    database: MYSQL_DATABASE,
    waitForConnections: true,
    connectionLimit: MYSQL_CONN_LIMIT,
    queueLimit: 0,
    connectTimeout: MYSQL_CONNECT_TIMEOUT,
    timezone: DB_TZ,
  });

  // Solo loguea eventos si lo pides por .env
  if (MYSQL_POOL_VERBOSE) {
    pool.on?.('connection', () => console.debug?.('[MySQL] connection'));
    pool.on?.('acquire', () => console.debug?.('[MySQL] acquire'));
    pool.on?.('release', () => console.debug?.('[MySQL] release'));
  }

  console.info('[DB] MySQL/MariaDB pool conectado');
  globalThis.__MYSQL_SINGLETON__.pool = pool;
  return pool;
}

// Helper de timeout por consulta
function withTimeout(promise, ms, label = 'DB query timeout') {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(label)), ms);
    promise.then(
      v => { clearTimeout(t); resolve(v); },
      e => { clearTimeout(t); reject(e); }
    );
  });
}

/**
 * query(sqlText, params) -> devuelve siempre "rows" (array)
 * Ej: const rows = await query('SELECT * FROM tabla WHERE id=?', [1]);
 */
async function query(sqlText, params = []) {
  const pool = await getPool();
  const t0 = Date.now();
  try {
    const [rows] = await withTimeout(pool.execute(sqlText, params), MYSQL_REQ_TIMEOUT, 'DB query timeout');
    const ms = Date.now() - t0;
    if (ms > MYSQL_SLOW_QUERY_MS) {
      console.warn(`[MySQL] Slow query (${ms} ms): ${sqlText}`);
    }
    return rows;
  } catch (err) {
    console.error('[DB] Query error:', err?.message || err);
    throw err;
  }
}

module.exports = { getPool, query };
