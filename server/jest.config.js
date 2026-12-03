module.exports = {
  testEnvironment: 'node',
  setupFiles: ['<rootDir>/tests/setup-env.js'],
  // Integration tests reset and seed MongoDB; slower CI/container disks need
  // more than Jest's 5-second default.
  testTimeout: 60000,
};
