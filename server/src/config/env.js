require('dotenv').config();

const port = Number(process.env.PORT || 5000);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535.');
}

module.exports = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port,
  mongoUri:
    process.env.MONGO_URI ||
    'mongodb://127.0.0.1:27017/rodic?replicaSet=rs0&directConnection=true',
  seedDemoData: process.env.SEED_DEMO_DATA !== 'false',
  seedDemoPassword: process.env.SEED_DEMO_PASSWORD || 'RodicDemo@123',
  allowDbReset: process.env.ALLOW_DB_RESET === 'true',
};
