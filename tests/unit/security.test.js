'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'saathi-test-'));
process.env.SAATHI_DB_PATH = path.join(tempDir, 'test.sqlite');
process.env.SAATHI_AUDIT_LOG_PATH = path.join(tempDir, 'security-audit.log');

const { hashPassword, verifyPassword, validatePassword } = require('../../src/security/malik_password');
const { db, closeDatabase } = require('../../src/storage/database');
const limiter = require('../../src/security/malik_login_limiter');
const { issueAppKey, rotateAppKey, rollbackAppKeyRotation, verifyAppKey, revokeAppKey } = require('../../src/identity/app_credentials');

test('strong password policy and scrypt verification', async () => {
  assert.throws(() => validatePassword('A7b2'));
  assert.throws(() => validatePassword('NoNumber!Long'));
  const password = 'Saathi!Priya2026';
  const hash = await hashPassword(password);
  assert.equal(await verifyPassword(password, hash), true);
  assert.equal(await verifyPassword('Wrong!Password1', hash), false);
});

test('login limiter persists and blocks the sixth attempt', () => {
  function invoke() {
    let nextCalled = false; let statusCode = 200; let body;
    const req = { ip: '192.0.2.55' };
    const res = { set() {}, status(code) { statusCode = code; return this; }, json(value) { body = value; return this; } };
    limiter(req, res, () => { nextCalled = true; });
    return { nextCalled, statusCode, body };
  }
  for (let i = 0; i < 5; i++) assert.equal(invoke().nextCalled, true);
  assert.equal(invoke().statusCode, 429);
});



test('audit log accepts only allowlisted privacy-safe event reasons', () => {
  const audit = require('../../src/security/security_audit_log');
  assert.throws(() => audit.recordSecurityEvent('malik_login_failure', { reason: 'password=secret' }));
  audit.recordSecurityEvent('malik_login_failure', { reason: 'incorrect_password' });
  const log = fs.readFileSync(process.env.SAATHI_AUDIT_LOG_PATH, 'utf8');
  assert.match(log, /incorrect_password/);
  assert.doesNotMatch(log, /password=secret/);
  const event = db.prepare(`SELECT event_name, reason FROM security_events
    WHERE event_name = 'malik_login_failure' ORDER BY recorded_at DESC LIMIT 1`).get();
  assert.equal(event.event_name, 'malik_login_failure');
  assert.equal(event.reason, 'incorrect_password');
  assert.throws(() => db.prepare('UPDATE security_events SET reason=? WHERE event_name=?').run('changed', 'malik_login_failure'));
  assert.throws(() => db.prepare('DELETE FROM security_events WHERE event_name=?').run('malik_login_failure'));
});

test('API authentication resolves app identity and enforces its granted scope', () => {
  const apiAuth = require('../../src/middleware/api_auth');
  const requireAppScope = require('../../src/middleware/require_app_scope');
  db.prepare(`INSERT OR IGNORE INTO registered_apps(id,name,status,permissions_json,approved_by,registered_at) VALUES(?,?,?,?,?,?)`)
    .run('demo_app', 'Demo App', 'approved', JSON.stringify(['read:tasks']), 'Malik', new Date().toISOString());
  const issued = issueAppKey('demo_app', ['read:tasks']);
  const req = { headers: { authorization: `Bearer ${issued.apiKey}` } };
  let authNext = false;
  apiAuth(req, { set() { return this; }, status() { return this; }, json() {} }, () => { authNext = true; });
  assert.equal(authNext, true);
  assert.equal(req.appIdentity.appId, 'demo_app');
  let scopeNext = false;
  requireAppScope('read:tasks')(req, { set() { return this; }, status() { return this; }, json() {} }, () => { scopeNext = true; });
  assert.equal(scopeNext, true);
  let denied = false;
  requireAppScope('write:tasks')(req, { set() { return this; }, status(code) { denied = code === 403; return this; }, json() {} }, () => {});
  assert.equal(denied, true);
});

test('app API keys are hashed, scoped to approved app and revocable', () => {
  db.prepare(`INSERT OR IGNORE INTO registered_apps(id,name,status,permissions_json,approved_by,registered_at) VALUES(?,?,?,?,?,?)`)
    .run('demo_app', 'Demo App', 'approved', JSON.stringify(['read:tasks']), 'Malik', new Date().toISOString());
  const issued = issueAppKey('demo_app', ['read:tasks']);
  assert.equal(verifyAppKey(issued.apiKey).authenticated, true);
  assert.throws(() => issueAppKey('demo_app', ['admin:tools']));
  assert.equal(revokeAppKey(issued.credentialId, 'demo_app'), true);
  assert.equal(verifyAppKey(issued.apiKey).authenticated, false);
});

test('app key rotation atomically replaces an active credential without widening scopes', () => {
  const fixture = createScopeCeilingFixture(['read:tasks', 'read:status']);
  const rotated = rotateAppKey(fixture.credentialId, fixture.appId);

  assert.equal(rotated.rotatedFrom, fixture.credentialId);
  assert.equal(rotated.shownOnce, true);
  assert.deepEqual(rotated.scopes, ['read:tasks', 'read:status']);
  assert.equal(verifyAppKey(fixture.apiKey).authenticated, false);
  assert.deepEqual(verifyAppKey(rotated.apiKey).scopes, ['read:tasks', 'read:status']);
  assert.throws(() => rotateAppKey(rotated.credentialId, fixture.appId, { scopes: ['admin:apps'] }));
  assert.equal(verifyAppKey(rotated.apiKey).authenticated, true);
});

test('key-rotation compensation revokes the replacement and restores the prior active key', () => {
  const fixture = createScopeCeilingFixture(['read:tasks']);
  const rotated = rotateAppKey(fixture.credentialId, fixture.appId);
  const rollback = rollbackAppKeyRotation(fixture.credentialId, rotated.credentialId, fixture.appId);

  assert.deepEqual(rollback, { rolledBack: true, restoredPrevious: true });
  assert.deepEqual(verifyAppKey(fixture.apiKey).scopes, ['read:tasks']);
  assert.equal(verifyAppKey(rotated.apiKey).authenticated, false);
});

test('key-rotation audit event accepts only the fixed Malik-session reason', () => {
  const audit = require('../../src/security/security_audit_log');
  assert.doesNotThrow(() => audit.recordSecurityEvent('app_api_key_rotated', { reason: 'malik_session_verified' }));
  assert.throws(() => audit.recordSecurityEvent('app_api_key_rotated', { reason: 'key=private' }));
});

function createScopeCeilingFixture(scopes = ['read:tasks', 'read:status']) {
  const appId = `ceiling_${require('crypto').randomUUID().replace(/-/g, '')}`;
  db.prepare(`INSERT INTO registered_apps(id,name,status,permissions_json,approved_by,registered_at) VALUES(?,?,?,?,?,?)`)
    .run(appId, 'Isolated scope ceiling fixture', 'approved', JSON.stringify(scopes), 'Malik', new Date().toISOString());
  const issued = issueAppKey(appId, scopes);
  return { appId, ...issued };
}

test('app credentials retain only scopes in the current approved app permission ceiling', () => {
  const fixture = createScopeCeilingFixture();
  assert.deepEqual(verifyAppKey(fixture.apiKey).scopes, ['read:tasks', 'read:status']);
  db.prepare('UPDATE registered_apps SET permissions_json=? WHERE id=?')
    .run(JSON.stringify(['read:tasks']), fixture.appId);
  const verification = verifyAppKey(fixture.apiKey);
  assert.equal(verification.authenticated, true);
  assert.deepEqual(verification.scopes, ['read:tasks']);
  assert.equal(verification.scopes.includes('read:status'), false);
});

test('removed credential scopes cannot survive in effective scopes and may leave no grants', () => {
  const fixture = createScopeCeilingFixture(['read:tasks']);
  db.prepare('UPDATE registered_apps SET permissions_json=? WHERE id=?')
    .run(JSON.stringify(['read:status']), fixture.appId);
  const verification = verifyAppKey(fixture.apiKey);
  assert.equal(verification.authenticated, true);
  assert.deepEqual(verification.scopes, []);
});

test('unknown credential scopes and missing or malformed current permission sets fail closed', () => {
  const fixture = createScopeCeilingFixture(['read:tasks']);
  db.prepare('UPDATE app_api_credentials SET scopes_json=? WHERE credential_id=?')
    .run(JSON.stringify(['admin:*']), fixture.credentialId);
  assert.equal(verifyAppKey(fixture.apiKey).authenticated, false);

  const malformedApp = createScopeCeilingFixture(['read:tasks']);
  db.prepare('UPDATE registered_apps SET permissions_json=? WHERE id=?')
    .run('null', malformedApp.appId);
  assert.equal(verifyAppKey(malformedApp.apiKey).authenticated, false);
});

test('revoked, expired and unapproved app credentials fail closed', () => {
  const revoked = createScopeCeilingFixture(['read:tasks']);
  assert.equal(revokeAppKey(revoked.credentialId, revoked.appId), true);
  assert.equal(verifyAppKey(revoked.apiKey).authenticated, false);

  const expired = createScopeCeilingFixture(['read:tasks']);
  db.prepare('UPDATE app_api_credentials SET expires_at=? WHERE credential_id=?')
    .run(new Date(Date.now() - 60_000).toISOString(), expired.credentialId);
  assert.equal(verifyAppKey(expired.apiKey).authenticated, false);

  const unapproved = createScopeCeilingFixture(['read:tasks']);
  db.exec('PRAGMA ignore_check_constraints = ON');
  try {
    db.prepare("UPDATE registered_apps SET status='pending' WHERE id=?").run(unapproved.appId);
  } finally {
    db.exec('PRAGMA ignore_check_constraints = OFF');
  }
  assert.equal(verifyAppKey(unapproved.apiKey).authenticated, false);
});

test('nullable credential expiry preserves the existing non-expiring schema behavior', () => {
  const fixture = createScopeCeilingFixture(['read:tasks']);
  db.prepare('UPDATE app_api_credentials SET expires_at=NULL WHERE credential_id=?')
    .run(fixture.credentialId);
  assert.deepEqual(verifyAppKey(fixture.apiKey).scopes, ['read:tasks']);
});

test.after(() => {
  closeDatabase();
  fs.rmSync(tempDir, { recursive: true, force: true });
});


test('legacy shared API key is denied by default even when configured', () => {
  const apiAuth = require('../../src/middleware/api_auth');
  const previousKey = process.env.BRAIN_API_KEY;
  const previousFlag = process.env.BRAIN_ALLOW_LEGACY_SHARED_KEY;
  const key = 'legacy-test-key-that-is-not-a-production-secret';
  process.env.BRAIN_API_KEY = key;
  delete process.env.BRAIN_ALLOW_LEGACY_SHARED_KEY;
  let statusCode = 200;
  let nextCalled = false;
  const req = { headers: { authorization: `Bearer ${key}` } };
  const res = { set() { return this; }, status(code) { statusCode = code; return this; }, json() { return this; } };
  apiAuth(req, res, () => { nextCalled = true; });
  assert.equal(nextCalled, false);
  assert.equal(statusCode, 401);
  if (previousKey === undefined) delete process.env.BRAIN_API_KEY; else process.env.BRAIN_API_KEY = previousKey;
  if (previousFlag === undefined) delete process.env.BRAIN_ALLOW_LEGACY_SHARED_KEY; else process.env.BRAIN_ALLOW_LEGACY_SHARED_KEY = previousFlag;
});

test('legacy shared API key works only with explicit migration opt-in', () => {
  const apiAuth = require('../../src/middleware/api_auth');
  const previousKey = process.env.BRAIN_API_KEY;
  const previousFlag = process.env.BRAIN_ALLOW_LEGACY_SHARED_KEY;
  const key = 'legacy-test-key-that-is-not-a-production-secret';
  process.env.BRAIN_API_KEY = key;
  process.env.BRAIN_ALLOW_LEGACY_SHARED_KEY = 'true';
  let nextCalled = false;
  const req = { headers: { authorization: `Bearer ${key}` } };
  const res = { set() { return this; }, status() { return this; }, json() { return this; } };
  apiAuth(req, res, () => { nextCalled = true; });
  assert.equal(nextCalled, true);
  assert.equal(req.appIdentity.legacy, true);
  assert.equal(req.appIdentity.appId, 'legacy_shared_key');
  if (previousKey === undefined) delete process.env.BRAIN_API_KEY; else process.env.BRAIN_API_KEY = previousKey;
  if (previousFlag === undefined) delete process.env.BRAIN_ALLOW_LEGACY_SHARED_KEY; else process.env.BRAIN_ALLOW_LEGACY_SHARED_KEY = previousFlag;
});
