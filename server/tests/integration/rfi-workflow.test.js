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
  createRfi,
  submitRfi,
  scheduleRfi,
  inspectRfi,
  moveToInspected,
} = require('../helpers/rfi');
const { AuditLog } = require('../../src/models');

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

describe('RFI workflow state machine', () => {
  test('supports the full Draft to Approved flow with actors and timestamps', async () => {
    const tokens = await loginDemoUsers();
    const { roadPackage, layerByName } = await getSeedContext();

    const created = await createRfi(tokens.contractor, {
      packageId: roadPackage._id,
      layerId: layerByName.Embankment._id,
      fromM: 12000,
      toM: 12500,
    });

    expect(created.status).toBe('Draft');
    expect(created.version).toBe(0);
    expect(created.number).toMatch(/^PKG-1\/EMB\/\d{4}$/);
    expect(created.createdBy).toEqual(expect.any(String));

    const submitted = await submitRfi(tokens.contractor, created);
    expect(submitted.status).toBe('Submitted');
    expect(submitted.version).toBe(1);
    expect(submitted.submittedAt).toEqual(expect.any(String));

    const scheduled = await scheduleRfi(tokens.engineer1, submitted);
    expect(scheduled.status).toBe('Scheduled');
    expect(scheduled.version).toBe(2);
    expect(scheduled.scheduledFor).toEqual(expect.any(String));

    const inspected = await inspectRfi(tokens.engineer1, scheduled, 'Layer thickness verified.');
    expect(inspected.status).toBe('Inspected');
    expect(inspected.version).toBe(3);
    expect(inspected.inspectionRemarks).toBe('Layer thickness verified.');

    const approvedResponse = await request(app)
      .post(`/api/rfis/${inspected._id}/approve`)
      .set(auth(tokens.engineer1))
      .send({ expectedVersion: inspected.version, decisionRemarks: 'Approved.' });

    expect(approvedResponse.status).toBe(200);
    const approved = approvedResponse.body.data;
    expect(approved.status).toBe('Approved');
    expect(approved.version).toBe(4);
    expect(approved.approvedRanges).toHaveLength(1);
    expect(approved.approvedRanges[0]).toMatchObject({ fromM: 12000, toM: 12500 });
    expect(approved.decisionAt).toEqual(expect.any(String));
    expect(approved.decisionBy).toEqual(expect.any(String));

    const audit = await request(app)
      .get(`/api/rfis/${approved._id}/audit`)
      .set(auth(tokens.engineer1));
    expect(audit.status).toBe(200);
    expect(audit.body.data.map((log) => log.action)).toEqual(
      expect.arrayContaining([
        'RFI_CREATED',
        'RFI_SUBMITTED',
        'INSPECTION_SCHEDULED',
        'INSPECTION_COMPLETED',
        'RFI_APPROVED',
      ]),
    );
    expect(await AuditLog.countDocuments({ entityId: approved._id })).toBe(5);
  });

  test('rejects invalid transitions and role attempts', async () => {
    const tokens = await loginDemoUsers();
    const { roadPackage, layerByName } = await getSeedContext();

    const draft = await createRfi(tokens.contractor, {
      packageId: roadPackage._id,
      layerId: layerByName.Embankment._id,
      fromM: 13000,
      toM: 13300,
    });

    const approveDraft = await request(app)
      .post(`/api/rfis/${draft._id}/approve`)
      .set(auth(tokens.engineer1))
      .send({ expectedVersion: draft.version });
    expect(approveDraft.status).toBe(409);
    expect(approveDraft.body.error.code).toBe('INVALID_TRANSITION');

    const contractorSchedules = await request(app)
      .post(`/api/rfis/${draft._id}/schedule`)
      .set(auth(tokens.contractor))
      .send({ expectedVersion: draft.version, scheduledFor: new Date(Date.now() + 3600000).toISOString() });
    expect(contractorSchedules.status).toBe(403);

    const submitted = await submitRfi(tokens.contractor, draft);
    const submitAgain = await request(app)
      .post(`/api/rfis/${submitted._id}/submit`)
      .set(auth(tokens.contractor))
      .send({ expectedVersion: submitted.version });
    expect(submitAgain.status).toBe(409);
    expect(submitAgain.body.error.code).toBe('INVALID_TRANSITION');

    const editSubmitted = await request(app)
      .patch(`/api/rfis/${submitted._id}`)
      .set(auth(tokens.contractor))
      .send({ expectedVersion: submitted.version, description: 'Too late' });
    expect(editSubmitted.status).toBe(409);

    const inspectBeforeSchedule = await request(app)
      .post(`/api/rfis/${submitted._id}/inspect`)
      .set(auth(tokens.engineer1))
      .send({ expectedVersion: submitted.version, inspectionRemarks: 'Too early' });
    expect(inspectBeforeSchedule.status).toBe(409);
  });

  test('rejects a rejected RFI and creates a numbered contractor revision', async () => {
    const tokens = await loginDemoUsers();
    const { roadPackage, layerByName } = await getSeedContext();

    const inspected = await moveToInspected(
      tokens.contractor,
      tokens.engineer1,
      {
        packageId: roadPackage._id,
        layerId: layerByName.Embankment._id,
        fromM: 13500,
        toM: 14000,
      },
    );

    const rejectedResponse = await request(app)
      .post(`/api/rfis/${inspected._id}/reject`)
      .set(auth(tokens.engineer1))
      .send({ expectedVersion: inspected.version, decisionRemarks: 'Compaction failed.' });
    expect(rejectedResponse.status).toBe(200);
    const rejected = rejectedResponse.body.data;
    expect(rejected.status).toBe('Rejected');
    expect(rejected.decisionRemarks).toBe('Compaction failed.');
    expect(rejected.rejectedRanges[0]).toMatchObject({ fromM: 13500, toM: 14000 });

    const revisionResponse = await request(app)
      .post(`/api/rfis/${rejected._id}/revisions`)
      .set(auth(tokens.contractor))
      .send({ description: 'Reworked and ready for reinspection.' });

    expect(revisionResponse.status).toBe(201);
    const revision = revisionResponse.body.data;
    expect(revision.status).toBe('Draft');
    expect(revision.number).toBe(`${rejected.baseNumber}/R1`);
    expect(revision.revisionNumber).toBe(1);
    expect(revision.parentRfiId).toBe(rejected._id);
    expect(revision.rootRfiId).toBe(rejected.rootRfiId);
    expect(revision.version).toBe(0);

    const resubmitted = await submitRfi(tokens.contractor, revision);
    expect(resubmitted.status).toBe('Submitted');
  });

  test('lists only the contractor own RFIs but lets engineers see package RFIs', async () => {
    const tokens = await loginDemoUsers();
    const { roadPackage, layerByName } = await getSeedContext();
    const { login } = require('../helpers/auth');

    const ownRfi = await createRfi(tokens.contractor, {
      packageId: roadPackage._id,
      layerId: layerByName.Embankment._id,
      fromM: 14500,
      toM: 15000,
    });

    const secondContractor = await request(app)
      .post('/api/users')
      .set(auth(tokens.admin))
      .send({
        name: 'Second Contractor',
        email: 'contractor2@rodic.demo',
        password: 'Contractor2@123',
        role: 'Contractor',
        assignedPackages: [roadPackage._id],
      });
    expect(secondContractor.status).toBe(201);

    const secondToken = await login('contractor2@rodic.demo', 'Contractor2@123');
    const otherRfi = await createRfi(secondToken, {
      packageId: roadPackage._id,
      layerId: layerByName.Embankment._id,
      fromM: 15000,
      toM: 15500,
    });

    const contractorList = await request(app)
      .get('/api/rfis')
      .set(auth(tokens.contractor));
    expect(contractorList.status).toBe(200);
    expect(contractorList.body.data.some((rfi) => rfi._id === ownRfi._id)).toBe(true);
    expect(contractorList.body.data.some((rfi) => rfi._id === otherRfi._id)).toBe(false);

    const engineerList = await request(app)
      .get('/api/rfis')
      .set(auth(tokens.engineer1));
    expect(engineerList.status).toBe(200);
    expect(engineerList.body.data.some((rfi) => rfi._id === otherRfi._id)).toBe(true);
  });
});
