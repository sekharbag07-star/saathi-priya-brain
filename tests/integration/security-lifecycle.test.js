'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { hashPassword } = require('../../src/security/malik_password');
const { reserveLoopbackPort, startIsolatedServer } = require('../helpers/isolated-server');

async function login(baseUrl, password) {
  const response = await fetch(`${baseUrl}/api/malik/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ password })
  });
  return { response, body: await response.json() };
}

test('Malik sessions survive restart, expire, and revoke after logout', async t => {
  const projectRoot = path.resolve(__dirname, '../..');
  const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'saathi-session-lifecycle-'));
  const port = await reserveLoopbackPort();
  const password = 'Isolated!Malik2026';
  const passwordHash = await hashPassword(password);
  let server;

  t.after(async () => {
    if (server) await server.stop();
    fs.rmSync(temporaryDirectory, { recursive: true, force: true });
  });

  const environment = { MALIK_PASSWORD_HASH: passwordHash };
  server = await startIsolatedServer({ projectRoot, temporaryDirectory, port, environment });
  const firstLogin = await login(server.baseUrl, password);
  const secondLogin = await login(server.baseUrl, password);
  assert.equal(firstLogin.response.status, 200);
  assert.equal(secondLogin.response.status, 200);
  const firstToken = firstLogin.body.session.token;
  const secondToken = secondLogin.body.session.token;
  const secondSessionId = secondLogin.body.session.sessionId;

  await server.stop();
  server = await startIsolatedServer({ projectRoot, temporaryDirectory, port, environment });

  const persisted = await fetch(`${server.baseUrl}/api/malik/session`, { headers: { 'x-malik-session': firstToken } });
  assert.equal(persisted.status, 200);

  const logout = await fetch(`${server.baseUrl}/api/malik/logout`, {
    method: 'POST',
    headers: { 'x-malik-session': firstToken }
  });
  assert.equal(logout.status, 200);
  const revoked = await fetch(`${server.baseUrl}/api/malik/session`, { headers: { 'x-malik-session': firstToken } });
  assert.equal(revoked.status, 401);

  await server.stop();
  server = null;
  const database = new DatabaseSync(path.join(temporaryDirectory, 'server.sqlite'));
  try {
    database.prepare('UPDATE malik_sessions SET expires_at = ? WHERE session_id = ?')
      .run(new Date(Date.now() - 1000).toISOString(), secondSessionId);
  } finally {
    database.close();
  }

  server = await startIsolatedServer({ projectRoot, temporaryDirectory, port, environment });
  const expired = await fetch(`${server.baseUrl}/api/malik/session`, { headers: { 'x-malik-session': secondToken } });
  assert.equal(expired.status, 401);
});

test('app-key rotation route revokes its old key and cannot widen its scopes', async t => {
  const projectRoot = path.resolve(__dirname, '../..');
  const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'saathi-key-rotation-'));
  const port = await reserveLoopbackPort();
  const password = 'Isolated!Malik2026';
  const passwordHash = await hashPassword(password);
  const legacyTestKey = 'saathi-isolated-legacy-test-key';
  const environment = {
    MALIK_PASSWORD_HASH: passwordHash,
    BRAIN_API_KEY: legacyTestKey,
    BRAIN_ALLOW_LEGACY_SHARED_KEY: 'true'
  };
  let server;

  t.after(async () => {
    if (server) await server.stop();
    fs.rmSync(temporaryDirectory, { recursive: true, force: true });
  });

  server = await startIsolatedServer({ projectRoot, temporaryDirectory, port, environment });
  const database = new DatabaseSync(path.join(temporaryDirectory, 'server.sqlite'));
  try {
    database.prepare(`INSERT INTO registered_apps(id, name, status, permissions_json, approved_by, registered_at)
      VALUES(?, ?, 'approved', ?, 'Malik', ?)`)
      .run('rotation_app', 'Rotation Test App', JSON.stringify(['read:brain']), new Date().toISOString());
  } finally {
    database.close();
  }

  const loginResult = await login(server.baseUrl, password);
  assert.equal(loginResult.response.status, 200);
  const sessionToken = loginResult.body.session.token;
  const headers = {
    authorization: `Bearer ${legacyTestKey}`,
    'x-malik-session': sessionToken,
    'content-type': 'application/json'
  };

  const issuedResponse = await fetch(`${server.baseUrl}/api/apps/rotation_app/keys`, {
    method: 'POST', headers, body: JSON.stringify({ scopes: ['read:brain'] })
  });
  assert.equal(issuedResponse.status, 201);
  const issued = (await issuedResponse.json()).credential;

  const rotationResponse = await fetch(`${server.baseUrl}/api/apps/rotation_app/keys/${issued.credentialId}/rotate`, {
    method: 'POST', headers, body: JSON.stringify({})
  });
  assert.equal(rotationResponse.status, 201);
  const rotated = (await rotationResponse.json()).credential;

  const oldKeyResponse = await fetch(`${server.baseUrl}/brain`, { headers: { authorization: `Bearer ${issued.apiKey}` } });
  assert.equal(oldKeyResponse.status, 401);
  const newKeyResponse = await fetch(`${server.baseUrl}/brain`, { headers: { authorization: `Bearer ${rotated.apiKey}` } });
  assert.equal(newKeyResponse.status, 200);

  const wideningResponse = await fetch(`${server.baseUrl}/api/apps/rotation_app/keys/${rotated.credentialId}/rotate`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ scopes: ['admin:apps'] })
  });
  assert.equal(wideningResponse.status, 400);
  const replacementStillWorks = await fetch(`${server.baseUrl}/brain`, { headers: { authorization: `Bearer ${rotated.apiKey}` } });
  assert.equal(replacementStillWorks.status, 200);
});
