'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const express = require('express');
const { createServer } = require('node:http');
const passwordService = require('../../src/security/malik_password');
const passwordRoute = require('../../src/routes/malik_password_routes');

async function withPasswordRoute(t, configure = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'saathi-malik-password-'));
  const envPath = path.join(dir, '.env');
  fs.writeFileSync(envPath, 'APP_MODE=test\nKEEP_THIS=value\nMALIK_PASSWORD_HASH=old-placeholder\nMALIK_PASSWORD_HASH=duplicate\n', 'utf8');
  const oldPassword = 'Saathi!OldPass2026';
  const oldHash = await passwordService.hashPassword(oldPassword);
  const processEnv = {};
  let revoked = 0;
  const app = express();
  app.use(express.json());
  const router = passwordRoute.createMalikPasswordRouter({
    envPath,
    processEnv,
    sessionMiddleware: configure.sessionMiddleware || ((req, res, next) => next()),
    credentials: { getMalikPasswordHash: () => oldHash },
    passwordService,
    sessions: { revokeAllMalikSessions: () => { revoked += 1; return 1; } }
  });
  app.use('/api/malik', router);
  const server = createServer(app);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    fs.rmSync(dir, { recursive: true, force: true });
  });
  return {
    url: `http://127.0.0.1:${address.port}/api/malik/password/change`,
    envPath,
    processEnv,
    oldPassword,
    getRevoked: () => revoked
  };
}

test('password change requires matching confirmation and rejects unknown fields', async t => {
  const ctx = await withPasswordRoute(t);
  const mismatch = await fetch(ctx.url, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ currentPassword: ctx.oldPassword, newPassword: 'Saathi!NewPass2026', confirmPassword: 'Different!Pass2026' })
  });
  assert.equal(mismatch.status, 400);
  assert.equal(ctx.getRevoked(), 0);

  const extra = await fetch(ctx.url, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ currentPassword: ctx.oldPassword, newPassword: 'Saathi!NewPass2026', confirmPassword: 'Saathi!NewPass2026', unexpected: true })
  });
  assert.equal(extra.status, 400);
  assert.equal(ctx.getRevoked(), 0);
});

test('password change rejects an incorrect current password without changing configuration', async t => {
  const ctx = await withPasswordRoute(t);
  const before = fs.readFileSync(ctx.envPath, 'utf8');
  const response = await fetch(ctx.url, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ currentPassword: 'Wrong!Current2026', newPassword: 'Saathi!NewPass2026', confirmPassword: 'Saathi!NewPass2026' })
  });
  assert.equal(response.status, 401);
  assert.equal(fs.readFileSync(ctx.envPath, 'utf8'), before);
  assert.equal(ctx.getRevoked(), 0);
});

test('successful password change stores only a scrypt hash, preserves other env values and revokes sessions', async t => {
  const ctx = await withPasswordRoute(t);
  const newPassword = 'Saathi!NewPass2026';
  const response = await fetch(ctx.url, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ currentPassword: ctx.oldPassword, newPassword, confirmPassword: newPassword })
  });
  assert.equal(response.status, 200);
  assert.match(response.headers.get('cache-control') || '', /no-store/i);
  const saved = fs.readFileSync(ctx.envPath, 'utf8');
  assert.match(saved, /^APP_MODE=test$/m);
  assert.match(saved, /^KEEP_THIS=value$/m);
  const hashes = saved.split(/\r?\n/).filter(line => line.startsWith('MALIK_PASSWORD_HASH='));
  assert.equal(hashes.length, 1);
  const newHash = hashes[0].slice('MALIK_PASSWORD_HASH='.length);
  assert.match(newHash, /^scrypt\$16384\$8\$1\$/);
  assert.equal(await passwordService.verifyPassword(newPassword, newHash), true);
  assert.equal(saved.includes(newPassword), false);
  assert.equal(ctx.processEnv.MALIK_PASSWORD_HASH, newHash);
  assert.equal(ctx.getRevoked(), 1);
});

test('password change route rejects requests without an authenticated Malik session', async t => {
  const ctx = await withPasswordRoute(t, {
    sessionMiddleware: (req, res) => res.status(401).json({ success: false, message: 'Malik authentication required hai.' })
  });
  const response = await fetch(ctx.url, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ currentPassword: ctx.oldPassword, newPassword: 'Saathi!NewPass2026', confirmPassword: 'Saathi!NewPass2026' })
  });
  assert.equal(response.status, 401);
  assert.equal(ctx.getRevoked(), 0);
});
