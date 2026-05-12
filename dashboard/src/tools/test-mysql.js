// Script de prueba para validar conexión a MySQL
// y verificar tablas reales del sistema (no vistas)

const mysql = require('mysql2/promise');
require('dotenv').config();

(async () => {
  try {
    const pool = mysql.createPool({
      host: process.env.DB_HOST,
      port: +(process.env.DB_PORT || 3306),
      user: process.env.DB_USER,
      password: process.env.DB_PASS,
      database: process.env.DB_NAME,
      timezone: process.env.DB_TZ || 'Z'
    });

    const conn = await pool.getConnection();
    console.log('✅ Conexión OK');

    // Listar tablas
    const [tables] = await conn.query(`SHOW TABLES`);
    console.log('📊 Tablas en BD:', tables.map(t => Object.values(t)[0]));

    // Conteos reales
    const [p1] = await conn.query(`SELECT COUNT(*) AS total FROM pendientes`);
    console.log('pendientes total =', p1[0]?.total);

    const [p2] = await conn.query(`SELECT COUNT(*) AS total FROM citas_cache`);
    console.log('citas_cache total =', p2[0]?.total);

    const [p3] = await conn.query(`SELECT COUNT(*) AS total FROM pacientes`);
    console.log('pacientes total =', p3[0]?.total);

    const [p4] = await conn.query(`SELECT COUNT(*) AS total FROM sesiones_telegram`);
    console.log('sesiones_telegram total =', p4[0]?.total);

    conn.release();
    await pool.end();
  } catch (e) {
    console.error('❌ Error MySQL:', e.message);
    console.error(e.stack);
    process.exit(1);
  }
})();