// src/modules/mysqlPool.js
const mysql = require('mysql2/promise');

const MYSQL_TIMEZONE = process.env.MYSQL_TIMEZONE || '-05:00';

const pool = mysql.createPool({
  host: process.env.MYSQL_HOST || '127.0.0.1',
  port: parseInt(process.env.MYSQL_PORT || '3306', 10),
  user: process.env.MYSQL_USER || 'root',
  password: process.env.MYSQL_PASSWORD || '',
  database: process.env.MYSQL_DATABASE || 'chatbot_hnch',
  waitForConnections: true,
  connectionLimit: 10,
  charset: 'utf8mb4',
  timezone: MYSQL_TIMEZONE,
});

pool.on('connection', (conn) => {
  conn.query(`SET time_zone = '${MYSQL_TIMEZONE}'`);
});

module.exports = pool;