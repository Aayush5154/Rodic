const mongoose = require('mongoose');

function getHealth(req, res) {
  res.json({
    status: 'ok',
    service: 'rodic-rfi-api',
    timestamp: new Date().toISOString(),
  });
}

async function getReadiness(req, res) {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      status: 'not_ready',
      error: { code: 'DATABASE_NOT_CONNECTED', message: 'Database is not connected.' },
    });
  }

  const admin = mongoose.connection.db.admin();
  const [, hello] = await Promise.all([
    admin.command({ ping: 1 }),
    admin.command({ hello: 1 }),
  ]);

  if (!hello.isWritablePrimary || !hello.setName) {
    return res.status(503).json({
      status: 'not_ready',
      error: { code: 'REPLICA_SET_NOT_READY', message: 'MongoDB replica set has no writable primary.' },
    });
  }

  return res.json({
    status: 'ready',
    service: 'rodic-rfi-api',
    database: 'connected',
    replicaSet: hello.setName,
    timestamp: new Date().toISOString(),
  });
}

module.exports = { getHealth, getReadiness };
