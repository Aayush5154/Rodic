const request = require('supertest');
const {
  connectTestDatabase,
  resetTestDatabase,
  disconnectTestDatabase,
  seedTestDatabase,
} = require('../helpers/db');
const { app, auth, loginDemoUsers } = require('../helpers/auth');
const { getSeedContext } = require('../helpers/seed-context');
const { moveToInspected } = require('../helpers/rfi');
const { RFI } = require('../../src/models');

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
  const { roadPackage, layerByName } = await getSeedContext();
  return moveToInspected(tokens.contractor, tokens.engineer1, {
    packageId: roadPackage._id,
    layerId: layerByName.Embankment._id,
    fromM,
    toM,
  });
}

describe('partial approval', () => {
  test('approves 300 m of a 500 m request and creates one Draft revision for the rejected 200 m', async () => {
    const tokens = await loginDemoUsers();
    const inspected = await inspectedRfi(tokens, 16000, 16500);

    const response = await request(app)
      .post(`/api/rfis/${inspected._id}/partial-approve`)
      .set(auth(tokens.engineer1))
      .send({
        expectedVersion: inspected.version,
        approvedRanges: [{ fromM: 16000, toM: 16300 }],
        decisionRemarks: 'Accepted the first 300 m only.',
      });

    expect(response.status).toBe(200);
    const { rfi, revisions } = response.body.data;

    expect(rfi.status).toBe('Partly Approved');
    expect(rfi.version).toBe(inspected.version + 1);
    expect(rfi.decisionRemarks).toBe('Accepted the first 300 m only.');
    expect(rfi.approvedRanges).toHaveLength(1);
    expect(rfi.approvedRanges[0]).toMatchObject({ fromM: 16000, toM: 16300 });
    expect(rfi.approvedRanges[0].approvedAt).toEqual(expect.any(String));
    expect(rfi.approvedRanges[0].approvedBy).toEqual(expect.any(String));

    expect(rfi.rejectedRanges).toHaveLength(1);
    expect(rfi.rejectedRanges[0]).toMatchObject({ fromM: 16300, toM: 16500 });
    expect(rfi.rejectedRanges[0].revisionRfiId).toEqual(expect.any(String));

    expect(revisions).toHaveLength(1);
    const revision = revisions[0];
    expect(revision.status).toBe('Draft');
    expect(revision.number).toBe(`${rfi.baseNumber}/R1`);
    expect(revision.revisionNumber).toBe(1);
    expect(revision.parentRfiId).toBe(rfi._id);
    expect(revision.rootRfiId).toBe(rfi.rootRfiId);
    expect(revision.fromM).toBe(16300);
    expect(revision.toM).toBe(16500);
    expect(rfi.rejectedRanges[0].revisionRfiId).toBe(revision._id);

    const revisionList = await request(app)
      .get(`/api/rfis/${rfi._id}/revisions`)
      .set(auth(tokens.contractor));
    expect(revisionList.status).toBe(200);
    expect(revisionList.body.data.map((item) => item.number)).toEqual([
      rfi.baseNumber,
      `${rfi.baseNumber}/R1`,
    ]);
  });

  test('panel Scenario 2: WMM 10+000–10+500 approved only to 10+300 shows 300 m', async () => {
    const tokens = await loginDemoUsers();
    const context = await getSeedContext();

    const inspected = await moveToInspected(tokens.contractor, tokens.engineer1, {
      packageId: context.roadPackage._id,
      layerId: context.layerByName.WMM._id,
      fromM: 10000,
      toM: 10500,
    });

    const response = await request(app)
      .post(`/api/rfis/${inspected._id}/partial-approve`)
      .set(auth(tokens.engineer1))
      .send({
        expectedVersion: inspected.version,
        approvedRanges: [{ fromM: 10000, toM: 10300 }],
      });

    expect(response.status).toBe(200);
    const { rfi, revisions } = response.body.data;
    expect(rfi.status).toBe('Partly Approved');
    expect(rfi.approvedRanges[0]).toMatchObject({ fromM: 10000, toM: 10300 });
    expect(rfi.rejectedRanges[0]).toMatchObject({ fromM: 10300, toM: 10500 });
    expect(revisions).toHaveLength(1);
    expect(revisions[0].number).toBe(`${rfi.baseNumber}/R1`);

    const { getLayerApprovedMetres } = require('../../src/services/progress.service');
    expect(
      await getLayerApprovedMetres(
        context.roadPackage._id,
        context.layerByName.WMM._id,
      ),
    ).toBe(300);
  });

  test('creates one revision per contiguous rejected stretch, merged and ordered', async () => {
    const tokens = await loginDemoUsers();
    const inspected = await inspectedRfi(tokens, 16000, 17000);

    const response = await request(app)
      .post(`/api/rfis/${inspected._id}/partial-approve`)
      .set(auth(tokens.engineer1))
      .send({
        expectedVersion: inspected.version,
        approvedRanges: [
          { fromM: 16500, toM: 16700 },
          { fromM: 16000, toM: 16200 },
          { fromM: 16900, toM: 17000 },
        ],
      });

    expect(response.status).toBe(200);
    const { rfi, revisions } = response.body.data;

    expect(rfi.approvedRanges.map(({ fromM, toM }) => ({ fromM, toM }))).toEqual([
      { fromM: 16000, toM: 16200 },
      { fromM: 16500, toM: 16700 },
      { fromM: 16900, toM: 17000 },
    ]);
    expect(rfi.rejectedRanges.map(({ fromM, toM }) => ({ fromM, toM }))).toEqual([
      { fromM: 16200, toM: 16500 },
      { fromM: 16700, toM: 16900 },
    ]);

    expect(revisions).toHaveLength(2);
    expect(revisions.map((item) => item.number)).toEqual([
      `${rfi.baseNumber}/R1`,
      `${rfi.baseNumber}/R2`,
    ]);
    expect(
      revisions.map(({ fromM, toM }) => ({ fromM, toM })),
    ).toEqual([
      { fromM: 16200, toM: 16500 },
      { fromM: 16700, toM: 16900 },
    ]);
    expect(revisions.map((item) => item.status)).toEqual(['Draft', 'Draft']);
  });

  test('merges overlapping approved ranges before computing rejected stretches', async () => {
    const tokens = await loginDemoUsers();
    const inspected = await inspectedRfi(tokens, 16000, 17000);

    const response = await request(app)
      .post(`/api/rfis/${inspected._id}/partial-approve`)
      .set(auth(tokens.engineer1))
      .send({
        expectedVersion: inspected.version,
        approvedRanges: [
          { fromM: 16000, toM: 16500 },
          { fromM: 16400, toM: 16800 },
        ],
      });

    expect(response.status).toBe(200);
    const { rfi, revisions } = response.body.data;
    expect(rfi.approvedRanges).toHaveLength(1);
    expect(rfi.approvedRanges[0]).toMatchObject({ fromM: 16000, toM: 16800 });
    expect(rfi.rejectedRanges[0]).toMatchObject({ fromM: 16800, toM: 17000 });
    expect(revisions).toHaveLength(1);
  });

  test('rejects a partial approval that covers the whole request', async () => {
    const tokens = await loginDemoUsers();
    const inspected = await inspectedRfi(tokens, 16000, 17000);

    const response = await request(app)
      .post(`/api/rfis/${inspected._id}/partial-approve`)
      .set(auth(tokens.engineer1))
      .send({
        expectedVersion: inspected.version,
        approvedRanges: [
          { fromM: 16000, toM: 16500 },
          { fromM: 16500, toM: 17000 },
        ],
      });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('USE_FULL_APPROVAL');

    const stored = await RFI.findById(inspected._id).lean();
    expect(stored.status).toBe('Inspected');
    expect(stored.approvedRanges).toHaveLength(0);
    expect(await RFI.countDocuments({ rootRfiId: stored.rootRfiId })).toBe(1);
  });

  test('rejects approved ranges outside the requested range and rolls back', async () => {
    const tokens = await loginDemoUsers();
    const inspected = await inspectedRfi(tokens, 16000, 17000);

    const response = await request(app)
      .post(`/api/rfis/${inspected._id}/partial-approve`)
      .set(auth(tokens.engineer1))
      .send({
        expectedVersion: inspected.version,
        approvedRanges: [{ fromM: 15000, toM: 16000 }],
      });

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('APPROVED_RANGE_OUTSIDE_REQUEST');

    const stored = await RFI.findById(inspected._id).lean();
    expect(stored.status).toBe('Inspected');
    expect(stored.approvedRanges).toHaveLength(0);
    expect(await RFI.countDocuments({ rootRfiId: stored.rootRfiId })).toBe(1);
  });

  test('stale partial approval returns a version conflict', async () => {
    const tokens = await loginDemoUsers();
    const inspected = await inspectedRfi(tokens, 16000, 17000);

    const response = await request(app)
      .post(`/api/rfis/${inspected._id}/partial-approve`)
      .set(auth(tokens.engineer1))
      .send({
        expectedVersion: inspected.version - 1,
        approvedRanges: [{ fromM: 16000, toM: 16600 }],
      });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('VERSION_CONFLICT');
    expect(await RFI.countDocuments({ parentRfiId: inspected._id })).toBe(0);
  });
});
