require('dotenv').config();

const crypto = require('crypto');

const port = Number(process.env.PORT || 5000);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535.');
}

const nodeEnv = process.env.NODE_ENV || 'development';
const configuredJwtSecret = process.env.JWT_SECRET;

// A generated secret keeps the demo runnable without committing a secret.
// Set JWT_SECRET in real deployments so sessions survive backend restarts.
const jwtSecret =
  configuredJwtSecret || crypto.randomBytes(48).toString('hex');

if (!configuredJwtSecret && nodeEnv !== 'test') {
  console.warn(
    'JWT_SECRET is not set. Using an ephemeral secret; existing tokens will be invalid after a restart.',
  );
}

module.exports = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  port,
  mongoUri:
    process.env.MONGO_URI ||
    'mongodb://127.0.0.1:27017/rodic?replicaSet=rs0&directConnection=true',
  seedDemoData: process.env.SEED_DEMO_DATA !== 'false',
  seedDemoPassword: process.env.SEED_DEMO_PASSWORD || 'RodicDemo@123',
  allowDbReset: process.env.ALLOW_DB_RESET === 'true',
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',
  loginRateLimitMax: Number(process.env.LOGIN_RATE_LIMIT_MAX || 10),
  stuckLowerLayerDays: Number(process.env.STUCK_LOWER_LAYER_DAYS || 30),
  inspectionWaitHours: Number(process.env.INSPECTION_WAIT_HOURS || 48),
};
