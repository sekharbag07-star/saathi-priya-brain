'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { DatabaseSync } = require('node:sqlite');

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'saathi-m23-batch2-'));
process.env.SAATHI_DB_PATH = path.join(tempDir, 'unit.sqlite');
process.env.SAATHI_AUDIT_LOG_PATH = path.join(tempDir, 'audit.log');
process.env.DOTENV_CONFIG_PATH = path.join(tempDir, 'intentionally-absent-env-file');

const database = require('../../src/storage/database');
const brainRoutes = require('../../src/routes/brain_routes');
const passwordRoute = require('../../src/routes/malik_password_routes');
const passwordService = require('../../src/security/malik_password');

function runMiddleware(middleware, req) {
  let nextCalled = false;
  let statusCode = null;
  const res = {
    set() { return this; },
    status(code) { statusCode = code; return this; },
    json() { return this; }
  };
  middleware(req, res, () => { nextCalled = true; });
  return { nextCalled, statusCode };
}

async function invokeRoute(router, req) {
  const layer = router.stack.find(item => item.route && item.route.path === '/brain/request' && item.route.methods.post);
  assert.ok(layer);
  const res = {
    statusCode: 200, body: undefined,
    set() { return this; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
  const handlers = layer.route.stack.map(item => item.handle);
  let index = 0;
  async function next() {
    if (index >= handlers.length || res.body !== undefined) return;
    const handler = handlers[index++];
    let nextCalled = false;
    let nextError = null;
    await Promise.resolve(handler(req, res, error => { nextCalled = true; nextError = error || null; }));
    if (nextError) throw nextError;
    if (nextCalled) await next();
  }
  await next();
  return res;
}

function brainRequest(scopes, body, { withSession = true } = {}) {
  const req = {
    appIdentity: { authenticated: true, appId: 'isolated-brain-test', scopes },
    headers: { 'content-type': 'application/json' },
    body,
    is: type => type === 'application/json'
  };
  if (withSession) {
    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    database.db.prepare('INSERT INTO malik_sessions(session_id,token_hash,created_at,expires_at) VALUES(?,?,?,?)')
      .run(crypto.randomUUID(), tokenHash, new Date().toISOString(), new Date(Date.now() + 60_000).toISOString());
    req.headers['x-malik-session'] = token;
  }
  return req;
}

test('brain request ignores memory consent, plans without stored memory, and remains non-executing', async () => {
  const source = fs.readFileSync(path.resolve(__dirname, '../../src/routes/brain_routes.js'), 'utf8');
  assert.doesNotMatch(source, /memory_retrieval|\bretrieve\s*\(|\blistMemories\s*\(|cleanup/i);

  for (const memoryConsent of [true, false]) {
    const req = brainRequest(['brain:request'], { message: 'Plan a safe morning routine', memoryConsent });
    const res = await invokeRoute(brainRoutes, req);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.executed, false);
    assert.equal(res.body.memoryUsed, false);
    assert.ok(res.body.plan);
    assert.equal(JSON.stringify(res.body).includes('stored memory fixture'), false);
  }
});

test('brain request still requires app scope and Malik session', async () => {
  const missingScope = await invokeRoute(brainRoutes, brainRequest([], { message: 'fixture' }));
  assert.equal(missingScope.statusCode, 403);
  const missingSession = await invokeRoute(brainRoutes, brainRequest(['brain:request'], { message: 'fixture' }, { withSession: false }));
  assert.equal(missingSession.statusCode, 401);
});

test('database status does not expose the local SQLite file path', () => {
  const info = database.getDatabaseInfo();
  assert.equal(Object.hasOwn(info, 'databaseFile'), false);
});

test('password change restores the old hash if session revocation fails', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'saathi-m23-password-rollback-'));
  const envPath = path.join(dir, '.env');
  const oldPassword = 'Saathi!OldPass2026';
  const oldHash = await passwordService.hashPassword(oldPassword);
  fs.writeFileSync(envPath, `MALIK_PASSWORD_HASH=${oldHash}\nKEEP_THIS=value\n`, 'utf8');

  const express = require('express');
  const { createServer } = require('node:http');
  const app = express();
  app.use(express.json());
  app.use('/api/malik', passwordRoute.createMalikPasswordRouter({
    envPath,
    processEnv: {},
    sessionMiddleware: (req, res, next) => next(),
    credentials: { getMalikPasswordHash: () => oldHash },
    passwordService,
    sessions: { revokeAllMalikSessions() { throw new Error('simulated session-store failure'); } },
    audit: { recordSecurityEvent() { assert.fail('Failed password changes must not emit a success event.'); } }
  }));
  const server = createServer(app);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/malik/password/change`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ currentPassword: oldPassword, newPassword: 'Saathi!NewPass2026', confirmPassword: 'Saathi!NewPass2026' })
  });
  assert.equal(response.status, 500);
  const saved = fs.readFileSync(envPath, 'utf8');
  assert.match(saved, new RegExp(`^MALIK_PASSWORD_HASH=${oldHash.replaceAll('$', '\\$')}$`, 'm'));
  assert.match(saved, /^KEEP_THIS=value$/m);
});

test('successful password change records a privacy-safe audit event', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'saathi-m23-password-audit-'));
  const envPath = path.join(dir, '.env');
  const oldPassword = 'Saathi!OldPass2026';
  const oldHash = await passwordService.hashPassword(oldPassword);
  fs.writeFileSync(envPath, `MALIK_PASSWORD_HASH=${oldHash}\n`, 'utf8');
  const events = [];
  const express = require('express');
  const { createServer } = require('node:http');
  const app = express();
  app.use(express.json());
  app.use('/api/malik', passwordRoute.createMalikPasswordRouter({
    envPath,
    processEnv: {},
    sessionMiddleware: (req, res, next) => next(),
    credentials: { getMalikPasswordHash: () => oldHash },
    passwordService,
    sessions: { revokeAllMalikSessions: () => 1 },
    audit: { recordSecurityEvent: (event, details) => events.push({ event, details }) }
  }));
  const server = createServer(app);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/malik/password/change`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ currentPassword: oldPassword, newPassword: 'Saathi!NewPass2026', confirmPassword: 'Saathi!NewPass2026' })
  });
  assert.equal(response.status, 200);
  assert.deepEqual(events, [{ event: 'malik_password_change_success', details: { reason: 'credential_updated' } }]);
  assert.equal(JSON.stringify(events).includes(oldPassword), false);
});

test('backup removes its plaintext snapshot when encryption setup fails', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'saathi-m23-backup-cleanup-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const source = path.join(dir, 'source.sqlite');
  const db = new DatabaseSync(source);
  db.exec('CREATE TABLE sample(value TEXT); INSERT INTO sample(value) VALUES (\'private fixture\');');
  db.close();
  const output = path.join(dir, 'backup.spa');
  const script = path.resolve(__dirname, '../../scripts/backup-db.js');
  const result = spawnSync(process.execPath, [script, output], {
    cwd: path.resolve(__dirname, '../..'),
    env: { ...process.env, SAATHI_DB_PATH: source, BACKUP_ENCRYPTION_KEY: 'invalid', TMPDIR: dir, TEMP: dir },
    encoding: 'utf8'
  });
  assert.notEqual(result.status, 0);
  assert.deepEqual(fs.readdirSync(dir).sort(), ['source.sqlite']);
});

test.after(() => {
  try { database.closeDatabase(); } catch { /* database may not have opened */ }
  fs.rmSync(tempDir, { recursive: true, force: true });
});
