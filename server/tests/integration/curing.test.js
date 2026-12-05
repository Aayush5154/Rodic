const request = require('supertest');
const {
  connectTestDatabase,
  resetTestDatabase,
  disconnectTestDatabase,
  seedTestDatabase,
} = require('../helpers/db');
const { app, auth, loginDemoUsers } = require('../helpers/auth');
const { getSeedContext } = require('../helpers/seed-context');
const {
  RFI,
  LayerConfiguration,
  AuditLog,
  APPROVED_RFI_STATUSES,
} = require('../../src/models');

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

const HOUR_MS = 60 * 60 * 1000;

async function setApprovedAt(layerName, fromM, toM, approvedAt) {
  const { layerByName } = await getSeedContext();
  const rfis = await RFI.find({
    layerId: layerByName[layerName]._id,
    status: { $in: APPROVED_RFI_STATUSES },
  });

  for (const rfi of rfis) {
    let changed = false;
    for (const range of rfi.approvedRanges) {
      if (range.fromM === fromM && range.toM === toM) {
        range.approvedAt = approvedAt;
        changed = true;
      }
    }
    if (changed) await rfi.save();
  }
}

function rfiBody(context, layerName, fromM, toM) {
  return {
    packageId: context.roadPackage._id,
    layerId: context.layerByName[layerName]._id,
    fromM,
    toM,
  };
}

describe('Variant A curing eligibility', () => {
  test('blocks only the stretches whose lower-layer approval is still curing', async () => {
    const tokens = await loginDemoUsers();
    const context = await getSeedContext();
    const now = Date.now();

    await setApprovedAt('GSB', 10000, 10500, new Date(now - 1 * HOUR_MS));
    await setApprovedAt('GSB', 10700, 11000, new Date(now - 25 * HOUR_MS));

    const blocked = await request(app)
      .post('/api/rfis')
      .set(auth(tokens.contractor))
      .send(rfiBody(context, 'WMM', 10000, 10500));

    expect(blocked.status).toBe(422);
    expect(blocked.body.error.code).toBe('LAYER_CURING_IN_PROGRESS');
    expect(blocked.body.error.details).toMatchObject({
      lowerLayer: 'GSB',
      curingHours: 24,
      missingRanges: ['10+000 to 10+500'],
    });

    const allowed = await request(app)
      .post('/api/rfis')
      .set(auth(tokens.contractor))
      .send(rfiBody(context, 'WMM', 10700, 11000));

    expect(allowed.status).toBe(201);
    expect(allowed.body.data.status).toBe('Draft');
  });

  test('reports missing lower-layer approval before curing status', async () => {
    const tokens = await loginDemoUsers();
    const context = await getSeedContext();

    const response = await request(app)
      .post('/api/rfis')
      .set(auth(tokens.contractor))
      .send(rfiBody(context, 'WMM', 10000, 11000));

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('LAYER_DEPENDENCY_FAILED');
    expect(response.body.error.details.missingRanges).toEqual(['10+500 to 10+700']);
  });

  test('applies curing configuration changes immediately in both directions', async () => {
    const tokens = await loginDemoUsers();
    const context = await getSeedContext();
    const now = Date.now();

    await setApprovedAt('GSB', 10000, 10500, new Date(now - 25 * HOUR_MS));
    await LayerConfiguration.updateOne(
      { _id: context.layerByName.GSB._id },
      { $set: { curingHours: 48 } },
    );

    const blocked = await request(app)
      .post('/api/rfis')
      .set(auth(tokens.contractor))
      .send(rfiBody(context, 'WMM', 10000, 10500));

    expect(blocked.status).toBe(422);
    expect(blocked.body.error.code).toBe('LAYER_CURING_IN_PROGRESS');
    expect(blocked.body.error.details.curingHours).toBe(48);

    await LayerConfiguration.updateOne(
      { _id: context.layerByName.GSB._id },
      { $set: { curingHours: 0 } },
    );

    const allowed = await request(app)
      .post('/api/rfis')
      .set(auth(tokens.contractor))
      .send(rfiBody(context, 'WMM', 10000, 10500));

    expect(allowed.status).toBe(201);
  });

  test('allows a request once the configured curing duration has elapsed', async () => {
    const tokens = await loginDemoUsers();
    const context = await getSeedContext();

    await setApprovedAt(
      'GSB',
      10000,
      10500,
      new Date(Date.now() - 24 * HOUR_MS - 5 * 60 * 1000),
    );

    const response = await request(app)
      .post('/api/rfis')
      .set(auth(tokens.contractor))
      .send(rfiBody(context, 'WMM', 10000, 10500));

    expect(response.status).toBe(201);
  });

  test('revalidates curing on draft update and submit', async () => {
    const tokens = await loginDemoUsers();
    const context = await getSeedContext();

    const created = await request(app)
      .post('/api/rfis')
      .set(auth(tokens.contractor))
      .send(rfiBody(context, 'WMM', 10000, 10500));
    expect(created.status).toBe(201);

    await setApprovedAt('GSB', 10000, 10500, new Date(Date.now() - 1 * HOUR_MS));

    const updated = await request(app)
      .patch(`/api/rfis/${created.body.data._id}`)
      .set(auth(tokens.contractor))
      .send({ expectedVersion: created.body.data.version, description: 'Rechecked' });

    expect(updated.status).toBe(422);
    expect(updated.body.error.code).toBe('LAYER_CURING_IN_PROGRESS');

    const submitted = await request(app)
      .post(`/api/rfis/${created.body.data._id}/submit`)
      .set(auth(tokens.contractor))
      .send({ expectedVersion: created.body.data.version });

    expect(submitted.status).toBe(422);
    expect(submitted.body.error.code).toBe('LAYER_CURING_IN_PROGRESS');

    const stored = await RFI.findById(created.body.data._id).lean();
    expect(stored.status).toBe('Draft');
    expect(stored.version).toBe(created.body.data.version);
  });
});

describe('curing configuration API', () => {
  test('Admin can persist curing hours and the change is audited', async () => {
    const tokens = await loginDemoUsers();
    const context = await getSeedContext();

    const response = await request(app)
      .patch(`/api/packages/${context.roadPackage._id}/layers/${context.layerByName.GSB._id}`)
      .set(auth(tokens.admin))
      .send({ curingHours: 36 });

    expect(response.status).toBe(200);
    expect(response.body.data.curingHours).toBe(36);

    const stored = await LayerConfiguration.findById(context.layerByName.GSB._id).lean();
    expect(stored.curingHours).toBe(36);

    const audit = await AuditLog.findOne({
      action: 'CURING_CONFIGURATION_CHANGED',
      entityId: context.layerByName.GSB._id,
    }).lean();
    expect(audit).toMatchObject({
      oldValue: { curingHours: 24 },
      newValue: { curingHours: 36 },
    });
  });

  test('Admin can change a layer position and the two layers swap', async () => {
    const tokens = await loginDemoUsers();
    const context = await getSeedContext();

    const response = await request(app)
      .patch(`/api/packages/${context.roadPackage._id}/layers/${context.layerByName.GSB._id}`)
      .set(auth(tokens.admin))
      .send({ order: 2 });

    expect(response.status).toBe(200);
    expect(response.body.data.order).toBe(2);

    const layers = await LayerConfiguration.find({ packageId: context.roadPackage._id })
      .sort({ order: 1 })
      .lean();

    expect(layers.map((layer) => layer.order)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(layers[1].name).toBe('GSB');
    expect(layers[2].name).toBe('Subgrade');

    const audit = await AuditLog.findOne({
      action: 'LAYER_ORDER_CHANGED',
      entityId: context.layerByName.GSB._id,
    }).lean();
    expect(audit.newValue).toMatchObject({
      order: 2,
      swappedWith: { name: 'Subgrade', order: 3 },
    });
  });

  test('rejects negative curing hours and non-admin changes', async () => {
    const tokens = await loginDemoUsers();
    const context = await getSeedContext();

    const invalid = await request(app)
      .patch(`/api/packages/${context.roadPackage._id}/layers/${context.layerByName.GSB._id}`)
      .set(auth(tokens.admin))
      .send({ curingHours: -1 });
    expect(invalid.status).toBe(422);

    const badOrder = await request(app)
      .patch(`/api/packages/${context.roadPackage._id}/layers/${context.layerByName.GSB._id}`)
      .set(auth(tokens.admin))
      .send({ order: 9 });
    expect(badOrder.status).toBe(422);

    const empty = await request(app)
      .patch(`/api/packages/${context.roadPackage._id}/layers/${context.layerByName.GSB._id}`)
      .set(auth(tokens.admin))
      .send({});
    expect(empty.status).toBe(422);

    const forbidden = await request(app)
      .patch(`/api/packages/${context.roadPackage._id}/layers/${context.layerByName.GSB._id}`)
      .set(auth(tokens.engineer1))
      .send({ curingHours: 12 });
    expect(forbidden.status).toBe(403);
  });
});
