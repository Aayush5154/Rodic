const request = require('supertest');
const {
  connectTestDatabase,
  resetTestDatabase,
  disconnectTestDatabase,
  seedTestDatabase,
} = require('../helpers/db');
const { app, auth, loginDemoUsers } = require('../helpers/auth');
const { getSeedContext } = require('../helpers/seed-context');
const { createRfi, submitRfi } = require('../helpers/rfi');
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

function rfiBody(context, layerName, fromM, toM) {
  return {
    packageId: context.roadPackage._id,
    layerId: context.layerByName[layerName]._id,
    fromM,
    toM,
  };
}

describe('lower-layer dependency validation', () => {
  test('panel Scenario 1: WMM 10+000–11+000 is refused for the GSB gap', async () => {
    const tokens = await loginDemoUsers();
    const context = await getSeedContext();

    const response = await request(app)
      .post('/api/rfis')
      .set(auth(tokens.contractor))
      .send(rfiBody(context, 'WMM', 10000, 11000));

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('LAYER_DEPENDENCY_FAILED');
    expect(response.body.error.details.lowerLayer).toBe('GSB');
    expect(response.body.error.details.missingRanges).toEqual([
      '10+500 to 10+700',
    ]);
  });

  test('reports every gap when the lower layer is missing multiple stretches', async () => {
    const tokens = await loginDemoUsers();
    const context = await getSeedContext();

    const response = await request(app)
      .post('/api/rfis')
      .set(auth(tokens.contractor))
      .send(rfiBody(context, 'WMM', 9000, 12000));

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('LAYER_DEPENDENCY_FAILED');
    expect(response.body.error.details.missingRanges).toEqual([
      '9+000 to 10+000',
      '10+500 to 10+700',
      '11+000 to 12+000',
    ]);
  });

  test('allows an RFI where the lower layer is fully approved', async () => {
    const tokens = await loginDemoUsers();
    const context = await getSeedContext();

    const response = await request(app)
      .post('/api/rfis')
      .set(auth(tokens.contractor))
      .send(rfiBody(context, 'WMM', 10000, 10500));

    expect(response.status).toBe(201);
    expect(response.body.data.status).toBe('Draft');
  });

  test('does not require a lower layer for the bottom layer', async () => {
    const tokens = await loginDemoUsers();
    const context = await getSeedContext();

    const response = await request(app)
      .post('/api/rfis')
      .set(auth(tokens.contractor))
      .send(rfiBody(context, 'Embankment', 16000, 16500));

    expect(response.status).toBe(201);
  });
});

describe('overlap rules', () => {
  test('allows adjacent ranges for the same layer', async () => {
    const tokens = await loginDemoUsers();
    const context = await getSeedContext();

    // GSB is approved 10+000-10+500 and 10+700-11+000. The requested
    // 10+500-10+700 range touches both but overlaps neither.
    const response = await request(app)
      .post('/api/rfis')
      .set(auth(tokens.contractor))
      .send(rfiBody(context, 'GSB', 10500, 10700));

    expect(response.status).toBe(201);
  });

  test('rejects overlap with an open (Submitted) RFI', async () => {
    const tokens = await loginDemoUsers();
    const context = await getSeedContext();

    const submitted = await submitRfi(
      tokens.contractor,
      await createRfi(tokens.contractor, rfiBody(context, 'Embankment', 13000, 13500)),
    );
    expect(submitted.status).toBe('Submitted');

    const response = await request(app)
      .post('/api/rfis')
      .set(auth(tokens.contractor))
      .send(rfiBody(context, 'Embankment', 13200, 13800));

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('RFI_OVERLAP');
    expect(response.body.error.details.overlappingRanges).toEqual([
      '13+200 to 13+500',
    ]);
  });

  test('rejects overlap with an approved RFI on a touching boundary span', async () => {
    const tokens = await loginDemoUsers();
    const context = await getSeedContext();

    const response = await request(app)
      .post('/api/rfis')
      .set(auth(tokens.contractor))
      .send(rfiBody(context, 'Embankment', 10999, 11500));

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('RFI_OVERLAP');
    expect(response.body.error.details.overlappingRanges).toEqual([
      '10+999 to 11+000',
    ]);
  });

  test('excludes Draft RFIs from overlap checks', async () => {
    const tokens = await loginDemoUsers();
    const context = await getSeedContext();

    await createRfi(tokens.contractor, rfiBody(context, 'Embankment', 14000, 14500));
    const response = await request(app)
      .post('/api/rfis')
      .set(auth(tokens.contractor))
      .send(rfiBody(context, 'Embankment', 14000, 14500));

    expect(response.status).toBe(201);
  });

  test('excludes Rejected RFIs from overlap checks', async () => {
    const tokens = await loginDemoUsers();
    const context = await getSeedContext();

    const rejected = await RFI.findOne({ status: 'Rejected', fromM: 4000 });
    expect(rejected).not.toBeNull();

    const response = await request(app)
      .post('/api/rfis')
      .set(auth(tokens.contractor))
      .send(rfiBody(context, 'Embankment', 4000, 4500));

    expect(response.status).toBe(201);
  });

  test('serializes concurrent submissions so only one overlapping RFI is submitted', async () => {
    const tokens = await loginDemoUsers();
    const context = await getSeedContext();

    const first = await createRfi(
      tokens.contractor,
      rfiBody(context, 'Embankment', 18000, 18500),
    );
    const second = await createRfi(
      tokens.contractor,
      rfiBody(context, 'Embankment', 18300, 18800),
    );

    const [firstResponse, secondResponse] = await Promise.all([
      request(app)
        .post(`/api/rfis/${first._id}/submit`)
        .set(auth(tokens.contractor))
        .send({ expectedVersion: first.version }),
      request(app)
        .post(`/api/rfis/${second._id}/submit`)
        .set(auth(tokens.contractor))
        .send({ expectedVersion: second.version }),
    ]);

    const statuses = [firstResponse.status, secondResponse.status].sort();
    expect(statuses).toEqual([200, 409]);

    const failed =
      firstResponse.status === 409 ? firstResponse : secondResponse;
    expect(failed.body.error.code).toBe('RFI_OVERLAP');

    const submittedCount = await RFI.countDocuments({
      _id: { $in: [first._id, second._id] },
      status: 'Submitted',
    });
    expect(submittedCount).toBe(1);
  });
});
