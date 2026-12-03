process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'rodic-test-only-jwt-secret-please-change';

// Local integration tests should never touch the development database.
if (!process.env.MONGO_URI || !process.env.MONGO_URI.includes('rodic_test')) {
  process.env.MONGO_URI =
    'mongodb://127.0.0.1:27017/rodic_test?replicaSet=rs0&directConnection=true';
}
