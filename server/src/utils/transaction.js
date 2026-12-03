const mongoose = require('mongoose');

function isTransientTransactionError(error) {
  if (!error) return false;
  if (typeof error.hasErrorLabel === 'function') {
    if (error.hasErrorLabel('TransientTransactionError')) return true;
  }
  // MongoDB write conflict.
  return error.code === 112;
}

async function runInTransaction(work, { retries = 3 } = {}) {
  let lastError;

  for (let attempt = 1; attempt <= retries; attempt += 1) {
    const session = await mongoose.startSession();

    try {
      let result;
      await session.withTransaction(
        async () => {
          result = await work(session);
        },
        {
          readPreference: 'primary',
          readConcern: { level: 'local' },
          writeConcern: { w: 'majority' },
        },
      );
      return result;
    } catch (error) {
      lastError = error;
      if (!isTransientTransactionError(error) || attempt === retries) {
        throw error;
      }
    } finally {
      await session.endSession();
    }
  }

  throw lastError;
}

module.exports = { runInTransaction, isTransientTransactionError };
