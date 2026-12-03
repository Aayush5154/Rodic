const mongoose = require('mongoose');
const { connectDatabase } = require('../../src/config/database');
const { seedDatabase } = require('../../src/seed/seed-database');
const {
  User,
  Package,
  LayerConfiguration,
  RFI,
  RfiLayerState,
  MonthlyPlan,
  AuditLog,
} = require('../../src/models');

const APPLICATION_MODELS = [
  User,
  Package,
  LayerConfiguration,
  RFI,
  RfiLayerState,
  MonthlyPlan,
  AuditLog,
];

async function connectTestDatabase() {
  await connectDatabase();
  if (mongoose.connection.name !== 'rodic_test') {
    throw new Error('Integration tests must use the isolated rodic_test database.');
  }
}

async function resetTestDatabase() {
  await mongoose.connection.db.dropDatabase();
  await Promise.all(APPLICATION_MODELS.map((Model) => Model.syncIndexes()));
}

async function disconnectTestDatabase() {
  await mongoose.connection.db.dropDatabase();
  await mongoose.disconnect();
}

async function seedTestDatabase() {
  await seedDatabase();
}

module.exports = {
  APPLICATION_MODELS,
  connectTestDatabase,
  resetTestDatabase,
  disconnectTestDatabase,
  seedTestDatabase,
};
