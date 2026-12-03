const request = require('supertest');
const {
  connectTestDatabase,
  resetTestDatabase,
  disconnectTestDatabase,
  seedTestDatabase,
} = require('../helpers/db');
const { app, login, auth, loginDemoUsers } = require('../helpers/auth');
const { getSeedContext } = require('../helpers/seed-context');
const { User } = require('../../src/models');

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

describe('authentication', () => {
  test('logs in with demo credentials and returns a safe user', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'contractor@rodic.demo', password: 'RodicDemo@123' });

    expect(response.status).toBe(200);
    expect(response.body.data.token).toEqual(expect.any(String));
    expect(response.body.data.user).toMatchObject({
      email: 'contractor@rodic.demo',
      role: 'Contractor',
    });
    expect(response.body.data.user.passwordHash).toBeUndefined();

    const me = await request(app)
      .get('/api/auth/me')
      .set(auth(response.body.data.token));

    expect(me.status).toBe(200);
    expect(me.body.data.email).toBe('contractor@rodic.demo');
    expect(me.body.data.passwordHash).toBeUndefined();
  });

  test('rejects wrong credentials, unknown emails, and missing tokens', async () => {
    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: 'contractor@rodic.demo', password: 'wrong-password' });
    expect(wrongPassword.status).toBe(401);
    expect(wrongPassword.body.error.code).toBe('INVALID_CREDENTIALS');

    const unknown = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@rodic.demo', password: 'RodicDemo@123' });
    expect(unknown.status).toBe(401);

    const noToken = await request(app).get('/api/packages');
    expect(noToken.status).toBe(401);
    expect(noToken.body.error.code).toBe('UNAUTHENTICATED');

    const invalidToken = await request(app)
      .get('/api/packages')
      .set(auth('not-a-jwt'));
    expect(invalidToken.status).toBe(401);
  });

  test('logout is authenticated and returns no content', async () => {
    const tokens = await loginDemoUsers();
    const response = await request(app)
      .post('/api/auth/logout')
      .set(auth(tokens.contractor));

    expect(response.status).toBe(204);
  });

  test('deactivated users cannot log in or keep using an old token', async () => {
    const tokens = await loginDemoUsers();
    const contractor = await User.findOne({ email: 'contractor@rodic.demo' });

    const deactivate = await request(app)
      .patch(`/api/users/${contractor._id}`)
      .set(auth(tokens.admin))
      .send({ isActive: false });

    expect(deactivate.status).toBe(200);
    expect(deactivate.body.data.isActive).toBe(false);

    const loginAttempt = await request(app)
      .post('/api/auth/login')
      .send({ email: 'contractor@rodic.demo', password: 'RodicDemo@123' });
    expect(loginAttempt.status).toBe(403);
    expect(loginAttempt.body.error.code).toBe('INACTIVE_ACCOUNT');

    const oldTokenAttempt = await request(app)
      .get('/api/auth/me')
      .set(auth(tokens.contractor));
    expect(oldTokenAttempt.status).toBe(401);
  });
});

describe('role-based access control', () => {
  test('blocks role-inappropriate actions on the backend', async () => {
    const tokens = await loginDemoUsers();

    const contractorCreatesUser = await request(app)
      .post('/api/users')
      .set(auth(tokens.contractor))
      .send({
        name: 'Not Allowed',
        email: 'not-allowed@rodic.demo',
        password: 'password123',
        role: 'Engineer',
      });
    expect(contractorCreatesUser.status).toBe(403);

    const engineerCreatesPackage = await request(app)
      .post('/api/packages')
      .set(auth(tokens.engineer1))
      .send({ code: 'PKG-9', name: 'Not Allowed' });
    expect(engineerCreatesPackage.status).toBe(403);

    const pmRaisesRfi = await request(app)
      .post('/api/rfis')
      .set(auth(tokens.projectManager))
      .send({});
    expect(pmRaisesRfi.status).toBe(403);

    const adminReadsAudit = await request(app)
      .get('/api/audit-logs')
      .set(auth(tokens.admin));
    expect(adminReadsAudit.status).toBe(200);

    const contractorReadsAudit = await request(app)
      .get('/api/audit-logs')
      .set(auth(tokens.contractor));
    expect(contractorReadsAudit.status).toBe(403);
  });

  test('scopes package access to assigned packages', async () => {
    const tokens = await loginDemoUsers();
    const created = await request(app)
      .post('/api/packages')
      .set(auth(tokens.admin))
      .send({ code: 'PKG-2', name: 'Second Package' });

    expect(created.status).toBe(201);
    const secondPackage = created.body.data;
    const layers = await request(app)
      .get(`/api/packages/${secondPackage._id}/layers`)
      .set(auth(tokens.admin));
    expect(layers.status).toBe(200);

    const packages = await request(app)
      .get('/api/packages')
      .set(auth(tokens.contractor));
    expect(packages.body.data).toHaveLength(1);
    expect(packages.body.data[0].code).toBe('PKG-1');

    const raiseOutsidePackage = await request(app)
      .post('/api/rfis')
      .set(auth(tokens.contractor))
      .send({
        packageId: secondPackage._id,
        layerId: layers.body.data[0]._id,
        fromM: 0,
        toM: 500,
      });
    expect(raiseOutsidePackage.status).toBe(403);
    expect(raiseOutsidePackage.body.error.code).toBe('PACKAGE_ACCESS_DENIED');
  });

  test('admin-created users can log in and get hashed passwords', async () => {
    const tokens = await loginDemoUsers();
    const { roadPackage } = await getSeedContext();

    const created = await request(app)
      .post('/api/users')
      .set(auth(tokens.admin))
      .send({
        name: 'Second Contractor',
        email: 'contractor2@rodic.demo',
        password: 'Contractor2@123',
        role: 'Contractor',
        assignedPackages: [roadPackage._id],
      });

    expect(created.status).toBe(201);
    expect(created.body.data.passwordHash).toBeUndefined();

    const stored = await User.findOne({ email: 'contractor2@rodic.demo' }).select('+passwordHash');
    expect(stored.passwordHash).not.toBe('Contractor2@123');

    const token = await login('contractor2@rodic.demo', 'Contractor2@123');
    expect(token).toEqual(expect.any(String));
  });

  test('contractors cannot read another contractor RFI', async () => {
    const tokens = await loginDemoUsers();
    const { roadPackage, layerByName } = await getSeedContext();

    const created = await request(app)
      .post('/api/rfis')
      .set(auth(tokens.contractor))
      .send({
        packageId: roadPackage._id,
        layerId: layerByName.Embankment._id,
        fromM: 12000,
        toM: 12500,
      });
    expect(created.status).toBe(201);

    const adminCreated = await request(app)
      .post('/api/users')
      .set(auth(tokens.admin))
      .send({
        name: 'Second Contractor',
        email: 'contractor2@rodic.demo',
        password: 'Contractor2@123',
        role: 'Contractor',
        assignedPackages: [roadPackage._id],
      });
    expect(adminCreated.status).toBe(201);

    const secondToken = await login('contractor2@rodic.demo', 'Contractor2@123');
    const read = await request(app)
      .get(`/api/rfis/${created.body.data._id}`)
      .set(auth(secondToken));

    expect(read.status).toBe(403);
    expect(read.body.error.code).toBe('RFI_ACCESS_DENIED');
  });
});
