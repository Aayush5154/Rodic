const request = require('supertest');
const { app, auth } = require('./auth');

async function createRfi(token, overrides = {}) {
  const response = await request(app)
    .post('/api/rfis')
    .set(auth(token))
    .send({
      packageId: overrides.packageId,
      layerId: overrides.layerId,
      fromM: overrides.fromM,
      toM: overrides.toM,
      description: overrides.description || 'Test RFI',
    });

  if (response.status !== 201) {
    throw new Error(`RFI create failed: ${response.status} ${JSON.stringify(response.body)}`);
  }

  return response.body.data;
}

async function submitRfi(token, rfi) {
  const response = await request(app)
    .post(`/api/rfis/${rfi._id}/submit`)
    .set(auth(token))
    .send({ expectedVersion: rfi.version });

  if (response.status !== 200) {
    throw new Error(`RFI submit failed: ${response.status} ${JSON.stringify(response.body)}`);
  }

  return response.body.data;
}

async function scheduleRfi(token, rfi, scheduledFor = new Date(Date.now() + 60 * 60 * 1000)) {
  const response = await request(app)
    .post(`/api/rfis/${rfi._id}/schedule`)
    .set(auth(token))
    .send({ expectedVersion: rfi.version, scheduledFor: scheduledFor.toISOString() });

  if (response.status !== 200) {
    throw new Error(`RFI schedule failed: ${response.status} ${JSON.stringify(response.body)}`);
  }

  return response.body.data;
}

async function inspectRfi(token, rfi, inspectionRemarks = 'Inspected on site.') {
  const response = await request(app)
    .post(`/api/rfis/${rfi._id}/inspect`)
    .set(auth(token))
    .send({ expectedVersion: rfi.version, inspectionRemarks });

  if (response.status !== 200) {
    throw new Error(`RFI inspect failed: ${response.status} ${JSON.stringify(response.body)}`);
  }

  return response.body.data;
}

async function moveToInspected(contractorToken, engineerToken, base, overrides = {}) {
  const created = await createRfi(contractorToken, { ...base, ...overrides });
  const submitted = await submitRfi(contractorToken, created);
  const scheduled = await scheduleRfi(engineerToken, submitted);
  return inspectRfi(engineerToken, scheduled);
}

module.exports = {
  createRfi,
  submitRfi,
  scheduleRfi,
  inspectRfi,
  moveToInspected,
};
