const request = require('supertest');
const {
  connectTestDatabase,
  resetTestDatabase,
  disconnectTestDatabase,
  seedTestDatabase,
} = require('../helpers/db');
const { app, auth, loginDemoUsers } = require('../helpers/auth');
const { getSeedContext } = require('../helpers/seed-context');
const { createRfi } = require('../helpers/rfi');
const { recordAudit } = require('../../src/services/audit.service');
const { runInTransaction } = require('../../src/utils/transaction');
const { AuditLog, User } = require('../../src/models');

beforeAll(async () => {
  await connectTestDatabase();
}, 60000);

beforeEach(async () => {
  await resetTestDatabase();
  await seedTestDatabase();
}, 60000);

afterAll(async () => {
  await disconnectTestDatabase();
}, 60000);

describe('audit log', () => {
  test('records actor details, old/new values, and is readable by the admin API', async () => {
    const tokens = await loginDemoUsers();
    const context = await getSeedContext();

    const created = await createRfi(tokens.contractor, {
      packageId: context.roadPackage._id,
      layerId: context.layerByName.Embankment._id,
      fromM: 16000,
      toM: 16500,
      description: 'Audited RFI',
    });

    const response = await request(app)
      .get(`/api/rfis/${created._id}/audit`)
      .set(auth(tokens.contractor));

    expect(response.status).toBe(200);
    const [entry] = response.body.data;
    expect(entry.action).toBe('RFI_CREATED');
    expect(entry.entityType).toBe('RFI');
    expect(entry.entityId).toBe(created._id);
    expect(entry.oldValue).toBeNull();
    expect(entry.newValue).toMatchObject({ status: 'Draft', fromM: 16000, toM: 16500 });
    expect(entry.userId).toMatchObject({
      email: 'contractor@rodic.demo',
      role: 'Contractor',
    });
    expect(entry.userRole).toBe('Contractor');
    expect(entry.timestamp).toEqual(expect.any(String));

    const adminList = await request(app)
      .get('/api/audit-logs')
      .query({ entityType: 'RFI', entityId: created._id })
      .set(auth(tokens.admin));

    expect(adminList.status).toBe(200);
    expect(adminList.body.meta.total).toBe(1);
    expect(adminList.body.data[0].action).toBe('RFI_CREATED');
  });

  test('is append-only for model updates and deletes', async () => {
    const existing = await AuditLog.findOne().lean();

    await expect(
      AuditLog.updateOne({ _id: existing._id }, { $set: { action: 'TAMPERED' } }),
    ).rejects.toThrow(/append-only/i);

    await expect(
      AuditLog.updateMany({}, { $set: { action: 'TAMPERED' } }),
    ).rejects.toThrow(/append-only/i);

    await expect(
      AuditLog.findOneAndUpdate({ _id: existing._id }, { $set: { action: 'TAMPERED' } }),
    ).rejects.toThrow(/append-only/i);

    await expect(AuditLog.deleteOne({ _id: existing._id })).rejects.toThrow(
      /append-only/i,
    );

    await expect(AuditLog.deleteMany({})).rejects.toThrow(/append-only/i);

    await expect(
      AuditLog.findOneAndDelete({ _id: existing._id }),
    ).rejects.toThrow(/append-only/i);

    const stored = await AuditLog.findById(existing._id).lean();
    expect(stored).not.toBeNull();
    expect(stored.action).toBe(existing.action);
  });

  test('cannot save changes to an existing audit document', async () => {
    const existing = await AuditLog.findOne();
    existing.newValue = { status: 'Tampered' };

    await expect(existing.save()).rejects.toThrow(/immutable/i);

    const stored = await AuditLog.findById(existing._id).lean();
    expect(stored.newValue).not.toEqual({ status: 'Tampered' });
  });

  test('audit writes roll back with their transaction', async () => {
    const admin = await User.findOne({ email: 'admin@rodic.demo' });
    const before = await AuditLog.countDocuments();

    await expect(
      runInTransaction(async (session) => {
        await recordAudit(
          {
            actor: admin,
            action: 'RFI_CREATED',
            entityType: 'RFI',
            entityId: admin._id,
            oldValue: null,
            newValue: { reason: 'rollback check' },
          },
          session,
        );
        throw new Error('Force transaction rollback.');
      }),
    ).rejects.toThrow('Force transaction rollback.');

    expect(await AuditLog.countDocuments()).toBe(before);
  });

  test('contractors cannot read the global audit log', async () => {
    const tokens = await loginDemoUsers();

    const response = await request(app)
      .get('/api/audit-logs')
      .set(auth(tokens.contractor));

    expect(response.status).toBe(403);
  });
});
