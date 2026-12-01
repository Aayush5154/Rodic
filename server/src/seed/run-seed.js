const mongoose = require('mongoose');
const { connectDatabase } = require('../config/database');
const { seedDatabase } = require('./seed-database');

async function run() {
  try {
    await connectDatabase();
    const result = await seedDatabase({ reset: process.argv.includes('--reset') });
    console.log(result.message, result.seeded ? JSON.stringify(result) : '');
  } catch (error) {
    console.error('Database seed operation failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

run();
