const assert = require('node:assert/strict');
const { after, before, test } = require('node:test');
const { app } = require('../server');

let server;
let baseUrl;

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  server.closeAllConnections();
  await new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
});

test('health endpoint reports database readiness and optional integrations', async () => {
  const response = await fetch(`${baseUrl}/api/health`);
  const body = await response.json();

  assert.equal(response.status, 503);
  assert.equal(body.status, 'error');
  assert.ok(['connected', 'disconnected'].includes(body.database));
  assert.equal(body.database, 'disconnected');
  assert.equal(typeof body.features.googleAuth, 'boolean');
  assert.equal(typeof body.features.imageUploads, 'boolean');
});

test('production frontend origin is allowed through CORS', async () => {
  const response = await fetch(`${baseUrl}/api/health`, {
    headers: { Origin: 'https://s68-divya-singh-capstone-interest-i-lime.vercel.app' }
  });

  assert.equal(response.headers.get('access-control-allow-origin'), 'https://s68-divya-singh-capstone-interest-i-lime.vercel.app');
});

test('CORS preflight allows authorization headers from the production frontend', async () => {
  const response = await fetch(`${baseUrl}/api/stories`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'https://s68-divya-singh-capstone-interest-i-lime.vercel.app',
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'authorization,content-type'
    }
  });

  assert.equal(response.status, 204);
  assert.equal(response.headers.get('access-control-allow-origin'), 'https://s68-divya-singh-capstone-interest-i-lime.vercel.app');
  assert.match(response.headers.get('access-control-allow-headers'), /authorization/i);
});

test('authentication endpoints reject missing required fields', async () => {
  const register = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}'
  });
  const login = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}'
  });

  assert.equal(register.status, 400);
  assert.equal(login.status, 400);
});

test('private resources require a bearer token', async () => {
  const privateRequests = [
    fetch(`${baseUrl}/api/notes`),
    fetch(`${baseUrl}/api/stories`, { method: 'POST' }),
    fetch(`${baseUrl}/api/circles`, { method: 'POST' }),
    fetch(`${baseUrl}/api/circles/any-id/posts`, { method: 'POST' }),
    fetch(`${baseUrl}/api/challenges/current/join`, { method: 'POST' }),
    fetch(`${baseUrl}/api/challenges/current/updates`, { method: 'POST' })
  ];
  const responses = await Promise.all(privateRequests);

  assert.deepEqual(responses.map((response) => response.status), [401, 401, 401, 401, 401, 401]);
});

test('unknown API routes return a JSON 404', async () => {
  const response = await fetch(`${baseUrl}/api/not-a-route`);
  const body = await response.json();

  assert.equal(response.status, 404);
  assert.equal(body.error, 'Route not found');
});
