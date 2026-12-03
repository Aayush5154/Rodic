const request = require('supertest');
const app = require('../../src/app');
const { seedDemoPassword } = require('../../src/config/env');

async function login(email, password = seedDemoPassword) {
  const response = await request(app)
    .post('/api/auth/login')
    .send({ email, password });

  if (response.status !== 200) {
    throw new Error(`Login failed for ${email}: ${response.status} ${JSON.stringify(response.body)}`);
  }

  return response.body.data.token;
}

function auth(token) {
  return { Authorization: `Bearer ${token}` };
}

async function loginDemoUsers() {
  return {
    admin: await login('admin@rodic.demo'),
    contractor: await login('contractor@rodic.demo'),
    engineer1: await login('engineer1@rodic.demo'),
    engineer2: await login('engineer2@rodic.demo'),
    projectManager: await login('pm@rodic.demo'),
  };
}

module.exports = { app, login, auth, loginDemoUsers };
