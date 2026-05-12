const express = require('express');
const router = express.Router();

router.get('/rendimiento', async (req, res) => {
  const start = Date.now();

  // trabajo liviano controlado
  const data = {
    ok: true,
    servicio: 'chatbot_t',
    endpoint: '/api/test/rendimiento',
    pid: process.pid,
    uptime: process.uptime(),
    memoria: process.memoryUsage(),
    time: new Date().toISOString(),
    ms: Date.now() - start,
  };

  res.json(data);
});

module.exports = router;