const mongoose = require('mongoose');
const app = require('./app');
const { port, seedDemoData } = require('./config/env');
const { connectDatabase } = require('./config/database');
const { seedDatabase } = require('./seed/seed-database');

process.env.BOOTED_AT = new Date().toISOString();

async function startServer() {
  try {
    await connectDatabase();

    if (seedDemoData) {
      const seedResult = await seedDatabase();
      console.log(seedResult.message);
    }

    const server = app.listen(port, () => {
      console.log(`Rodic API listening on port ${port}.`);
    });

    async function shutdown(signal) {
      console.log(`${signal} received. Shutting down gracefully.`);
      server.close(async () => {
        await mongoose.disconnect();
        process.exit(0);
      });
    }

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (error) {
    console.error('Unable to start Rodic API:', error);
    process.exit(1);
  }
}

startServer();
