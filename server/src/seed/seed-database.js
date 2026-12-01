const mongoose = require('mongoose');
const config = require('../config/env');
const {
  User,
  Package,
  LayerConfiguration,
  RFI,
  MonthlyPlan,
  AuditLog,
} = require('../models');
const { insertDemoData } = require('./demo-data');

const APPLICATION_MODELS = [User, Package, LayerConfiguration, RFI, MonthlyPlan, AuditLog];

async function seedDatabase({ reset = false } = {}) {
  if (reset && !config.allowDbReset) {
    throw new Error('Database reset requires ALLOW_DB_RESET=true and must only be used for development.');
  }

  const session = await mongoose.startSession();
  let result = { seeded: false, message: 'Existing application data found; seed skipped.' };

  try {
    await session.withTransaction(async () => {
      if (reset) {
        for (const Model of APPLICATION_MODELS) {
          await Model.deleteMany({}, { session });
        }
      } else {
        for (const Model of APPLICATION_MODELS) {
          const count = await Model.countDocuments({}, { session });
          if (count > 0) return;
        }
      }

      const counts = await insertDemoData(session);
      result = { seeded: true, message: 'Demonstration data seeded successfully.', ...counts };
    });

    return result;
  } finally {
    await session.endSession();
  }
}

module.exports = { seedDatabase };
