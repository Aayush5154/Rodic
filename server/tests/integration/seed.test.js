const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { connectDatabase } = require('../../src/config/database');
const config = require('../../src/config/env');
const { seedDatabase } = require('../../src/seed/seed-database');
const {
  User,
  Package,
  LayerConfiguration,
  RFI,
  RfiLayerState,
  MonthlyPlan,
  AuditLog,
  RFI_STATUS_VALUES,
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

beforeAll(async () => {
  await connectDatabase();
  if (mongoose.connection.name !== 'rodic_test') {
    throw new Error('Integration tests must use the isolated rodic_test database.');
  }
}, 60000);

beforeEach(async () => {
  await mongoose.connection.db.dropDatabase();
  await Promise.all(APPLICATION_MODELS.map((Model) => Model.syncIndexes()));
  config.allowDbReset = false;
}, 60000);

afterAll(async () => {
  await mongoose.connection.db.dropDatabase();
  await mongoose.disconnect();
});

test('seeds all required demo data and securely hashes passwords', async () => {
  const result = await seedDatabase();

  expect(result).toMatchObject({ seeded: true, users: 5, layers: 6, rfis: 11, monthlyPlans: 18 });
  expect(await User.countDocuments()).toBe(5);
  expect(await Package.findOne({ code: 'PKG-1' })).toMatchObject({ lengthM: 20000 });
  expect(await LayerConfiguration.countDocuments()).toBe(6);
  expect(await MonthlyPlan.countDocuments()).toBe(18);
  expect(await RfiLayerState.countDocuments()).toBe(6);
  expect(await AuditLog.countDocuments()).toBeGreaterThan(0);

  const gsbLayer = await LayerConfiguration.findOne({ name: 'GSB' });
  const dbmLayer = await LayerConfiguration.findOne({ name: 'DBM' });
  expect(gsbLayer.curingHours).toBe(24);
  expect(dbmLayer.curingHours).toBe(72);

  const gsbApprovals = await RFI.find({ layerId: gsbLayer._id, status: 'Approved' }).sort({ fromM: 1 });
  expect(gsbApprovals.map((rfi) => ({ fromM: rfi.fromM, toM: rfi.toM }))).toEqual([
    { fromM: 10000, toM: 10500 },
    { fromM: 10700, toM: 11000 },
  ]);

  const statuses = await RFI.distinct('status');
  expect(statuses).toEqual(expect.arrayContaining(RFI_STATUS_VALUES));

  const revision = await RFI.findOne({ number: 'PKG-1/EMB/0007/R1' });
  const partial = await RFI.findById(revision.parentRfiId);
  expect(revision.rootRfiId).toEqual(partial.rootRfiId);
  expect(partial.rejectedRanges[0].revisionRfiId).toEqual(revision._id);

  const contractor = await User.findOne({ email: 'contractor@rodic.demo' }).select('+passwordHash');
  expect(contractor.passwordHash).not.toBe(config.seedDemoPassword);
  expect(await bcrypt.compare(config.seedDemoPassword, contractor.passwordHash)).toBe(true);
}, 60000);

test('skips seeding when application data exists without overwriting changes', async () => {
  await seedDatabase();
  await User.findOneAndUpdate({ email: 'contractor@rodic.demo' }, { name: 'User Changed Name' });

  const result = await seedDatabase();

  expect(result.seeded).toBe(false);
  expect(await User.findOne({ email: 'contractor@rodic.demo' })).toMatchObject({ name: 'User Changed Name' });
  expect(await RFI.countDocuments()).toBe(11);
}, 60000);

test('refuses to reset without explicit development authorization', async () => {
  await expect(seedDatabase({ reset: true })).rejects.toThrow('ALLOW_DB_RESET=true');
  expect(await User.countDocuments()).toBe(0);
});

test('authorized reset restores known demo data', async () => {
  await seedDatabase();
  await User.findOneAndUpdate({ email: 'contractor@rodic.demo' }, { name: 'Temporary Change' });
  config.allowDbReset = true;

  const result = await seedDatabase({ reset: true });

  expect(result.seeded).toBe(true);
  expect(await User.countDocuments()).toBe(5);
  expect(await User.findOne({ email: 'contractor@rodic.demo' })).toMatchObject({ name: 'Demo Contractor' });
}, 60000);

test('enforces unique user, plan, and RFI constraints', async () => {
  await seedDatabase();
  const contractor = await User.findOne({ email: 'contractor@rodic.demo' });
  const plan = await MonthlyPlan.findOne();
  const rfi = await RFI.findOne({ number: 'PKG-1/GSB/0001' });

  await expect(User.create({
    name: 'Duplicate',
    email: contractor.email,
    passwordHash: 'hash',
    role: contractor.role,
  })).rejects.toMatchObject({ code: 11000 });

  await expect(MonthlyPlan.create({
    packageId: plan.packageId,
    layerId: plan.layerId,
    month: plan.month,
    plannedM: 100,
    createdBy: plan.createdBy,
  })).rejects.toMatchObject({ code: 11000 });

  const duplicateRfi = rfi.toObject();
  delete duplicateRfi._id;
  delete duplicateRfi.createdAt;
  delete duplicateRfi.updatedAt;
  await expect(RFI.create(duplicateRfi)).rejects.toMatchObject({ code: 11000 });
}, 60000);
