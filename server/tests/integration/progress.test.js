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

const DAY_MS = 24 * 60 * 60 * 1000;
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

function layerByName(progress, name) {
  return progress.layers.find((layer) => layer.name === name);
}

function segmentAt(layer, fromM, toM) {
  return layer.segments.find(
    (segment) => segment.fromM === fromM && segment.toM === toM,
  );
}

describe('approved-only layer and package progress', () => {
  test('counts only approved ranges and excludes every unapproved status', async () => {
    const tokens = await loginDemoUsers();
    const context = await getSeedContext();

    const response = await request(app)
      .get(`/api/progress/packages/${context.roadPackage._id}`)
      .set(auth(tokens.projectManager));

    expect(response.status).toBe(200);
    const progress = response.body.data;

    expect(progress.package).toMatchObject({
      code: 'PKG-1',
      lengthM: 20000,
    });
    expect(layerByName(progress, 'Embankment')).toMatchObject({
      approvedM: 1300,
      progressPercent: 6.5,
    });
    expect(layerByName(progress, 'Subgrade').approvedM).toBe(1000);
    expect(layerByName(progress, 'GSB').approvedM).toBe(800);
    expect(layerByName(progress, 'WMM').approvedM).toBe(0);
    expect(layerByName(progress, 'DBM').approvedM).toBe(0);
    expect(layerByName(progress, 'BC').approvedM).toBe(0);

    expect(layerByName(progress, 'GSB').approvedRanges.map((range) => ({
      fromM: range.fromM,
      toM: range.toM,
    }))).toEqual([
      { fromM: 10000, toM: 10500 },
      { fromM: 10700, toM: 11000 },
    ]);
  });

  test('enforces package access for progress', async () => {
    const tokens = await loginDemoUsers();

    const created = await request(app)
      .post('/api/packages')
      .set(auth(tokens.admin))
      .send({ code: 'PKG-2', name: 'Second package' });
    expect(created.status).toBe(201);

    const response = await request(app)
      .get(`/api/progress/packages/${created.body.data._id}`)
      .set(auth(tokens.contractor));

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('PACKAGE_ACCESS_DENIED');
  });
});

describe('monthly planned versus actual progress', () => {
  test('returns cumulative planned and actual series and days behind', async () => {
    const tokens = await loginDemoUsers();
    const context = await getSeedContext();

    const response = await request(app)
      .get(`/api/progress/packages/${context.roadPackage._id}/monthly`)
      .set(auth(tokens.projectManager));

    expect(response.status).toBe(200);
    const monthly = response.body.data;
    expect(monthly.months).toEqual(['2026-01', '2026-02', '2026-03']);

    const embankment = layerByName(monthly, 'Embankment');
    expect(embankment.series).toHaveLength(3);
    expect(embankment.series[0]).toMatchObject({
      month: '2026-01',
      plannedM: 4000,
      cumulativePlannedM: 4000,
      cumulativeActualM: 1300,
      cumulativePlannedKm: 4,
      cumulativeActualKm: 1.3,
    });
    expect(embankment.series[1].cumulativePlannedM).toBe(8000);
    expect(embankment.series[1].cumulativeActualM).toBe(1300);
    expect(embankment.series[2].cumulativePlannedM).toBe(12000);
    expect(embankment.approvedM).toBe(1300);
    expect(embankment.missedMonth).toBe('2026-01');
    expect(embankment.behindByM).toBe(2700);
    expect(embankment.daysBehind).toBeGreaterThan(0);

    const gsb = layerByName(monthly, 'GSB');
    expect(gsb.series[0].cumulativePlannedM).toBe(2000);
    expect(gsb.series[0].cumulativeActualM).toBe(800);
    expect(gsb.missedMonth).toBe('2026-01');

    const wmm = layerByName(monthly, 'WMM');
    expect(wmm.series[0].cumulativeActualM).toBe(0);
    expect(wmm.missedMonth).toBe('2026-01');
  });

  test('reports zero days behind when the plan target is met', async () => {
    const tokens = await loginDemoUsers();
    const context = await getSeedContext();

    const response = await request(app)
      .put(`/api/packages/${context.roadPackage._id}/plans`)
      .set(auth(tokens.projectManager))
      .send({
        plans: [
          { layerId: context.layerByName.BC._id, month: '2026-01', plannedM: 0 },
          { layerId: context.layerByName.BC._id, month: '2026-02', plannedM: 0 },
          { layerId: context.layerByName.BC._id, month: '2026-03', plannedM: 0 },
        ],
      });
    expect(response.status).toBe(200);

    const monthly = await request(app)
      .get(`/api/progress/packages/${context.roadPackage._id}/monthly`)
      .set(auth(tokens.projectManager));

    const bc = layerByName(monthly.body.data, 'BC');
    expect(bc.daysBehind).toBe(0);
    expect(bc.missedMonth).toBeNull();
  });
});

describe('monthly plan management', () => {
  test('Project Manager can load a plan and the change is audited', async () => {
    const tokens = await loginDemoUsers();
    const context = await getSeedContext();

    const existing = await request(app)
      .get(`/api/packages/${context.roadPackage._id}/plans`)
      .set(auth(tokens.projectManager));
    expect(existing.status).toBe(200);
    expect(existing.body.data).toHaveLength(18);
    expect(existing.body.data[0]).toMatchObject({
      layerName: 'Embankment',
      month: '2026-01',
      plannedM: 4000,
    });

    const updated = await request(app)
      .put(`/api/packages/${context.roadPackage._id}/plans`)
      .set(auth(tokens.projectManager))
      .send({
        plans: [
          {
            layerId: context.layerByName.Embankment._id,
            month: '2026-01',
            plannedM: 1500,
          },
          {
            layerId: context.layerByName.Embankment._id,
            month: '2026-04',
            plannedM: 1000,
          },
        ],
      });

    expect(updated.status).toBe(200);
    expect(updated.body.data).toHaveLength(2);

    const after = await request(app)
      .get(`/api/packages/${context.roadPackage._id}/plans`)
      .set(auth(tokens.projectManager));
    const embankmentPlans = after.body.data.filter(
      (plan) => plan.layerName === 'Embankment',
    );
    expect(embankmentPlans).toHaveLength(4);
    expect(embankmentPlans.find((plan) => plan.month === '2026-01').plannedM).toBe(1500);
    expect(embankmentPlans.find((plan) => plan.month === '2026-04').plannedM).toBe(1000);

    const audit = await AuditLog.findOne({
      action: 'MONTHLY_PLAN_UPDATED',
      entityId: context.roadPackage._id,
    }).lean();
    expect(audit).not.toBeNull();
    expect(audit.newValue.plans).toHaveLength(2);
  });

  test('only Project Manager and Admin can load plans', async () => {
    const tokens = await loginDemoUsers();
    const context = await getSeedContext();

    for (const token of [tokens.contractor, tokens.engineer1]) {
      const response = await request(app)
        .put(`/api/packages/${context.roadPackage._id}/plans`)
        .set(auth(token))
        .send({
          plans: [
            {
              layerId: context.layerByName.Embankment._id,
              month: '2026-01',
              plannedM: 1000,
            },
          ],
        });
      expect(response.status).toBe(403);
    }

    const admin = await request(app)
      .put(`/api/packages/${context.roadPackage._id}/plans`)
      .set(auth(tokens.admin))
      .send({
        plans: [
          {
            layerId: context.layerByName.Embankment._id,
            month: '2026-01',
            plannedM: 1000,
          },
        ],
      });
    expect(admin.status).toBe(200);
  });

  test('validates month format, duplicate pairs, and layer ownership', async () => {
    const tokens = await loginDemoUsers();
    const context = await getSeedContext();

    const invalidMonth = await request(app)
      .put(`/api/packages/${context.roadPackage._id}/plans`)
      .set(auth(tokens.projectManager))
      .send({
        plans: [
          {
            layerId: context.layerByName.Embankment._id,
            month: '2026-13',
            plannedM: 1000,
          },
        ],
      });
    expect(invalidMonth.status).toBe(422);

    const duplicate = await request(app)
      .put(`/api/packages/${context.roadPackage._id}/plans`)
      .set(auth(tokens.projectManager))
      .send({
        plans: [
          {
            layerId: context.layerByName.Embankment._id,
            month: '2026-01',
            plannedM: 1000,
          },
          {
            layerId: context.layerByName.Embankment._id,
            month: '2026-01',
            plannedM: 2000,
          },
        ],
      });
    expect(duplicate.status).toBe(422);

    const second = await request(app)
      .post('/api/packages')
      .set(auth(tokens.admin))
      .send({ code: 'PKG-2', name: 'Second package' });
    const secondLayers = await request(app)
      .get(`/api/packages/${second.body.data._id}/layers`)
      .set(auth(tokens.admin));

    const wrongLayer = await request(app)
      .put(`/api/packages/${context.roadPackage._id}/plans`)
      .set(auth(tokens.projectManager))
      .send({
        plans: [
          {
            layerId: secondLayers.body.data[0]._id,
            month: '2026-01',
            plannedM: 1000,
          },
        ],
      });
    expect(wrongLayer.status).toBe(422);
    expect(wrongLayer.body.error.code).toBe('LAYER_NOT_FOUND');
  });
});

describe('chainage strip', () => {
  test('covers every layer end to end with the four statuses and clickable RFIs', async () => {
    const tokens = await loginDemoUsers();
    const context = await getSeedContext();

    const response = await request(app)
      .get(`/api/progress/packages/${context.roadPackage._id}/strip`)
      .set(auth(tokens.projectManager));

    expect(response.status).toBe(200);
    const strip = response.body.data;
    expect(strip.layers).toHaveLength(6);

    for (const layer of strip.layers) {
      expect(layer.segments[0].fromM).toBe(0);
      expect(layer.segments.at(-1).toM).toBe(20000);
      for (let index = 0; index < layer.segments.length - 1; index += 1) {
        expect(layer.segments[index].toM).toBe(layer.segments[index + 1].fromM);
      }
    }

    const embankment = layerByName(strip, 'Embankment');
    expect(segmentAt(embankment, 10000, 11000)).toMatchObject({
      status: 'approved',
    });
    expect(segmentAt(embankment, 1000, 1500)).toMatchObject({
      status: 'under_inspection',
    });
    expect(segmentAt(embankment, 4000, 4500)).toMatchObject({
      status: 'rejected',
    });
    expect(segmentAt(embankment, 11000, 20000)).toMatchObject({
      status: 'not_started',
    });

    const approved = segmentAt(embankment, 10000, 11000);
    expect(approved.rfiNumbers).toContain('PKG-1/EMB/0001');
    expect(approved.rfiIds.length).toBeGreaterThan(0);

    const rejected = segmentAt(embankment, 5300, 6000);
    expect(rejected.status).toBe('rejected');
    expect(rejected.rfiNumbers).toContain('PKG-1/EMB/0007');

    const statuses = new Set(strip.layers.flatMap((layer) =>
      layer.segments.map((segment) => segment.status)));
    expect(statuses).toEqual(
      new Set(['approved', 'under_inspection', 'rejected', 'not_started']),
    );

    const gsb = layerByName(strip, 'GSB');
    expect(segmentAt(gsb, 10500, 10700)).toMatchObject({ status: 'not_started' });
  });
});

describe('stuck stretches and delayed inspections', () => {
  test('lists old approvals without next-layer coverage and RFIs waiting over 48 hours', async () => {
    const tokens = await loginDemoUsers();
    const context = await getSeedContext();

    const response = await request(app)
      .get(`/api/progress/packages/${context.roadPackage._id}/stuck`)
      .set(auth(tokens.projectManager));

    expect(response.status).toBe(200);
    const stuck = response.body.data;

    expect(stuck.stuckStretches).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          layerName: 'Embankment',
          nextLayerName: 'Subgrade',
          fromM: 5000,
          toM: 5300,
        }),
        expect.objectContaining({
          layerName: 'Subgrade',
          nextLayerName: 'GSB',
          fromM: 10500,
          toM: 10700,
        }),
        expect.objectContaining({
          layerName: 'GSB',
          nextLayerName: 'WMM',
          fromM: 10000,
          toM: 10500,
        }),
        expect.objectContaining({
          layerName: 'GSB',
          nextLayerName: 'WMM',
          fromM: 10700,
          toM: 11000,
        }),
      ]),
    );
    for (const stretch of stuck.stuckStretches) {
      expect(stretch.daysSinceApproval).toBeGreaterThanOrEqual(30);
    }

    const delayed = stuck.delayedInspections.find(
      (inspection) => inspection.number === 'PKG-1/EMB/0003',
    );
    expect(delayed).toMatchObject({
      layerName: 'Embankment',
      fromM: 1000,
      toM: 1500,
    });
    expect(delayed.hoursWaiting).toBeGreaterThan(48);
  });

  test('applies the 30-day and 48-hour boundaries', async () => {
    const tokens = await loginDemoUsers();
    const context = await getSeedContext();
    const now = Date.now();

    await setApprovedAt('GSB', 10000, 10500, new Date(now - 29 * DAY_MS));
    await setApprovedAt('GSB', 10700, 11000, new Date(now - 29 * DAY_MS));

    let response = await request(app)
      .get(`/api/progress/packages/${context.roadPackage._id}/stuck`)
      .set(auth(tokens.projectManager));
    expect(
      response.body.data.stuckStretches.filter(
        (stretch) => stretch.layerName === 'GSB',
      ),
    ).toHaveLength(0);

    await setApprovedAt('GSB', 10000, 10500, new Date(now - 31 * DAY_MS));
    response = await request(app)
      .get(`/api/progress/packages/${context.roadPackage._id}/stuck`)
      .set(auth(tokens.projectManager));
    const gsbStretches = response.body.data.stuckStretches.filter(
      (stretch) => stretch.layerName === 'GSB',
    );
    expect(gsbStretches).toHaveLength(1);
    expect(gsbStretches[0]).toMatchObject({ fromM: 10000, toM: 10500 });

    await RFI.updateOne(
      { number: 'PKG-1/EMB/0003' },
      { $set: { submittedAt: new Date(now - 47 * HOUR_MS) } },
    );
    response = await request(app)
      .get(`/api/progress/packages/${context.roadPackage._id}/stuck`)
      .set(auth(tokens.projectManager));
    expect(
      response.body.data.delayedInspections.some(
        (inspection) => inspection.number === 'PKG-1/EMB/0003',
      ),
    ).toBe(false);

    await RFI.updateOne(
      { number: 'PKG-1/EMB/0003' },
      { $set: { submittedAt: new Date(now - 49 * HOUR_MS) } },
    );
    response = await request(app)
      .get(`/api/progress/packages/${context.roadPackage._id}/stuck`)
      .set(auth(tokens.projectManager));
    expect(
      response.body.data.delayedInspections.some(
        (inspection) => inspection.number === 'PKG-1/EMB/0003',
      ),
    ).toBe(true);
  });
});
