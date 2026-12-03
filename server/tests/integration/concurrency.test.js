const request = require('supertest');
const {
  connectTestDatabase,
  resetTestDatabase,
  disconnectTestDatabase,
  seedTestDatabase,
} = require('../helpers/db');
const { app, auth, loginDemoUsers } = require('../helpers/auth');
const { getSeedContext } = require('../helpers/seed-context');
const { createRfi, moveToInspected } = require('../helpers/rfi');
const { AuditLog, RFI } = require('../../src/models');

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

async function inspectedRfi(tokens, fromM, toM) {
  const context = await getSeedContext();
  return moveToInspected(tokens.contractor, tokens.engineer1, {
    packageId: context.roadPackage._id,
    layerId: context.layerByName.Embankment._id,
    fromM,
    toM,
  });
}

describe('optimistic concurrency', () => {
  test('two simultaneous approvals produce one success, one conflict, and one audit entry', async () => {
    const tokens = await loginDemoUsers();
    const inspected = await inspectedRfi(tokens, 16000, 16500);

    const [first, second] = await Promise.all([
      request(app)
        .post(`/api/rfis/${inspected._id}/approve`)
        .set(auth(tokens.engineer1))
        .send({ expectedVersion: inspected.version, decisionRemarks: 'Approved by engineer one.' }),
      request(app)
        .post(`/api/rfis/${inspected._id}/approve`)
        .set(auth(tokens.engineer2))
        .send({ expectedVersion: inspected.version, decisionRemarks: 'Approved by engineer two.' }),
    ]);

    expect([first.status, second.status].sort()).toEqual([200, 409]);
    const failed = first.status === 409 ? first : second;
    expect(['VERSION_CONFLICT', 'INVALID_TRANSITION']).toContain(
      failed.body.error.code,
    );

    const stored = await RFI.findById(inspected._id).lean();
    expect(stored.status).toBe('Approved');
    expect(stored.version).toBe(inspected.version + 1);
    expect(
      await AuditLog.countDocuments({
        entityId: inspected._id,
        action: 'RFI_APPROVED',
      }),
    ).toBe(1);
  });

  test('two simultaneous submissions of the same RFI produce one audit entry', async () => {
    const tokens = await loginDemoUsers();
    const context = await getSeedContext();
    const draft = await createRfi(tokens.contractor, {
      packageId: context.roadPackage._id,
      layerId: context.layerByName.Embankment._id,
      fromM: 17000,
      toM: 17500,
    });

    const [first, second] = await Promise.all([
      request(app)
        .post(`/api/rfis/${draft._id}/submit`)
        .set(auth(tokens.contractor))
        .send({ expectedVersion: draft.version }),
      request(app)
        .post(`/api/rfis/${draft._id}/submit`)
        .set(auth(tokens.contractor))
        .send({ expectedVersion: draft.version }),
    ]);

    expect([first.status, second.status].sort()).toEqual([200, 409]);
    expect(
      await AuditLog.countDocuments({
        entityId: draft._id,
        action: 'RFI_SUBMITTED',
      }),
    ).toBe(1);
  });

  test('a losing partial approval rolls back its revision and audit rows', async () => {
    const tokens = await loginDemoUsers();
    const inspected = await inspectedRfi(tokens, 16000, 17000);

    const send = (engineerToken) =>
      request(app)
        .post(`/api/rfis/${inspected._id}/partial-approve`)
        .set(auth(engineerToken))
        .send({
          expectedVersion: inspected.version,
          approvedRanges: [{ fromM: 16000, toM: 16600 }],
        });

    const [first, second] = await Promise.all([
      send(tokens.engineer1),
      send(tokens.engineer2),
    ]);

    expect([first.status, second.status].sort()).toEqual([200, 409]);
    expect(await RFI.countDocuments({ parentRfiId: inspected._id })).toBe(1);
    expect(
      await AuditLog.countDocuments({
        entityId: inspected._id,
        action: 'RFI_PARTLY_APPROVED',
      }),
    ).toBe(1);

    const revision = await RFI.findOne({ parentRfiId: inspected._id }).lean();
    expect(revision).not.toBeNull();
    expect(
      await AuditLog.countDocuments({
        entityId: revision._id,
        action: 'RFI_REVISION_CREATED',
      }),
    ).toBe(1);
  });

  test('a stale expectedVersion is rejected before any write', async () => {
    const tokens = await loginDemoUsers();
    const inspected = await inspectedRfi(tokens, 16000, 16500);

    const response = await request(app)
      .post(`/api/rfis/${inspected._id}/approve`)
      .set(auth(tokens.engineer1))
      .send({ expectedVersion: inspected.version + 1 });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('VERSION_CONFLICT');
    expect(await AuditLog.countDocuments({ entityId: inspected._id, action: 'RFI_APPROVED' })).toBe(0);
  });
});
