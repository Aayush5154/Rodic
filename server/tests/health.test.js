const request = require('supertest');
const app = require('../src/app');

describe('Phase 1 API', () => {
  test('GET /api/health reports that the API is running', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      status: 'ok',
      service: 'rodic-rfi-api',
    });
    expect(response.body.timestamp).toEqual(expect.any(String));
  });

  test('unknown routes use the consistent error response', async () => {
    const response = await request(app).get('/api/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: {
        code: 'ROUTE_NOT_FOUND',
        message: 'Route GET /api/does-not-exist was not found.',
      },
    });
  });
});
