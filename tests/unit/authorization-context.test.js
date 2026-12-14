'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'saathi-auth-context-'));
process.env.SAATHI_DB_PATH = path.join(tempDir, 'auth-context.sqlite');
process.env.DOTENV_CONFIG_PATH = path.join(tempDir, 'intentionally-absent-env-file');

const { db, closeDatabase } = require('../../src/storage/database');
const { issueAppKey } = require('../../src/identity/app_credentials');
const malikSessionStore = require('../../src/security/malik_session_store');
const apiAuth = require('../../src/middleware/api_auth');
const malikSessionMiddleware = require('../../src/security/malik_session_middleware');
const { buildAuthorizationContext, isAuthorizationContext } = require('../../src/security/permission_service');

function responseState() {
  return {
    statusCode: 200,
    body: null,
    set() { return this; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

function makeSession(expiresAt = new Date(Date.now() + 60_000).toISOString(), sessionId = crypto.randomUUID()) {
  const token = crypto.randomBytes(32).toString('hex');
  const createdAt = new Date().toISOString();
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  db.prepare('INSERT INTO malik_sessions(session_id,token_hash,created_at,expires_at) VALUES(?,?,?,?)')
    .run(sessionId, tokenHash, createdAt, expiresAt);
  return { token, sessionId, createdAt, expiresAt };
}

function makeApp(scopes = ['read:brain', 'brain:request']) {
  const appId = `app_${crypto.randomUUID().replace(/-/g, '')}`;
  db.prepare(`INSERT INTO registered_apps(id,name,status,permissions_json,approved_by,registered_at) VALUES(?,?,?,?,?,?)`)
    .run(appId, 'Isolated authorization context fixture', 'approved', JSON.stringify(scopes), 'Malik', new Date().toISOString());
  return { appId, apiKey: issueAppKey(appId, scopes).apiKey };
}

function authenticate(req, options = {}) {
  const res = responseState();
  let apiNext = false;
  apiAuth(req, res, () => { apiNext = true; });
  if (!apiNext) return { ok: false, res };
  if (options.session === false) return { ok: true, res };
  let sessionNext = false;
  malikSessionMiddleware(req, res, () => { sessionNext = true; });
  return { ok: sessionNext, res };
}

function makeAuthenticatedRequest({ appScopes, sessionExpiresAt } = {}) {
  const app = makeApp(appScopes);
  const session = makeSession(sessionExpiresAt);
  const req = {
    headers: {
      authorization: `Bearer ${app.apiKey}`,
      'x-malik-session': session.token
    },
    body: {}, query: {}
  };
  const result = authenticate(req);
  assert.equal(result.ok, true);
  return { req, app, session };
}

test('real authentication middleware issues provenance and produces frozen unresolved context', () => {
  const { req, app, session } = makeAuthenticatedRequest();
  const context = buildAuthorizationContext(req);
  assert.equal(context.user.userId, 'Malik');
  assert.equal(context.user.sessionId, session.sessionId);
  assert.equal(context.user.permissions, null);
  assert.equal(context.user.authorizationResolved, false);
  assert.equal(context.app.appId, app.appId);
  assert.deepEqual(context.app.permissions, ['read:brain', 'brain:request']);
  assert.equal(context.app.legacy, false);
  assert.deepEqual(context.device, { authenticated: false, deviceId: null, permissions: [] });
  assert.equal(context.executionAllowed, false);
  assert.equal(isAuthorizationContext(context), true);
});

test('fabricated session identity alone is rejected without session provenance', () => {
  const req = { malikSession: { status: 'active', sessionId: crypto.randomUUID(), expiresAt: new Date(Date.now() + 60_000).toISOString() } };
  assert.throws(() => buildAuthorizationContext(req), { code: 'AUTH_CONTEXT_PROVENANCE_REQUIRED' });
});

test('fabricated app identity alone is rejected without app provenance', () => {
  const req = { appIdentity: { authenticated: true, appId: 'app_fake_01', scopes: ['read:brain'], legacy: false } };
  assert.throws(() => buildAuthorizationContext(req), { code: 'AUTH_CONTEXT_PROVENANCE_REQUIRED' });
});

test('fabricated session and app identities together are rejected', () => {
  const req = {
    malikSession: { status: 'active', sessionId: crypto.randomUUID(), expiresAt: new Date(Date.now() + 60_000).toISOString() },
    appIdentity: { authenticated: true, appId: 'app_fake_01', scopes: ['read:brain'], legacy: false }
  };
  assert.throws(() => buildAuthorizationContext(req), { code: 'AUTH_CONTEXT_PROVENANCE_REQUIRED' });
});

test('copied authenticated request does not inherit middleware provenance', () => {
  const { req } = makeAuthenticatedRequest();
  const copied = { ...req };
  assert.throws(() => buildAuthorizationContext(copied), { code: 'AUTH_CONTEXT_PROVENANCE_REQUIRED' });
});

test('missing session provenance and missing app provenance each fail closed', () => {
  const app = makeApp();
  const appOnly = { headers: { authorization: `Bearer ${app.apiKey}` } };
  assert.equal(authenticate(appOnly, { session: false }).ok, true);
  assert.throws(() => buildAuthorizationContext(appOnly), { code: 'AUTH_CONTEXT_PROVENANCE_REQUIRED' });

  const session = makeSession();
  const sessionOnly = { headers: { 'x-malik-session': session.token } };
  const res = responseState();
  let next = false;
  malikSessionMiddleware(sessionOnly, res, () => { next = true; });
  assert.equal(next, true);
  assert.throws(() => buildAuthorizationContext(sessionOnly), { code: 'AUTH_CONTEXT_PROVENANCE_REQUIRED' });
});

test('incorrect middleware order fails closed when session verification precedes app verification', () => {
  const app = makeApp();
  const session = makeSession();
  const req = { headers: { authorization: `Bearer ${app.apiKey}`, 'x-malik-session': session.token } };
  let sessionNext = false;
  malikSessionMiddleware(req, responseState(), () => { sessionNext = true; });
  assert.equal(sessionNext, true);
  let appNext = false;
  apiAuth(req, responseState(), () => { appNext = true; });
  assert.equal(appNext, true);
  assert.throws(() => buildAuthorizationContext(req), { code: 'AUTH_CONTEXT_PROVENANCE_REQUIRED' });
});

test('pre-existing and duplicate identity state is rejected by middleware', () => {
  const app = makeApp();
  const req = { headers: { authorization: `Bearer ${app.apiKey}` }, appIdentity: { authenticated: true } };
  const res = responseState();
  let next = false;
  apiAuth(req, res, () => { next = true; });
  assert.equal(next, false);
  assert.equal(res.statusCode, 401);

  const authenticated = makeAuthenticatedRequest().req;
  const duplicateRes = responseState();
  let duplicateNext = false;
  apiAuth(authenticated, duplicateRes, () => { duplicateNext = true; });
  assert.equal(duplicateNext, false);
  assert.equal(duplicateRes.statusCode, 401);
});

test('client identity and permission fields cannot influence a genuine context', () => {
  const { req, app } = makeAuthenticatedRequest();
  req.body = { userId: 'client', appId: 'client', userPermissions: ['admin:users'], appPermissions: ['admin:tools'], devicePermissions: ['admin:tools'] };
  req.query = { userPermissions: ['admin:users'] };
  req.headers['x-user-permissions'] = 'admin:users';
  const context = buildAuthorizationContext(req);
  assert.equal(context.user.userId, 'Malik');
  assert.equal(context.user.permissions, null);
  assert.equal(context.app.appId, app.appId);
  assert.deepEqual(context.app.permissions, ['read:brain', 'brain:request']);
  assert.deepEqual(context.device.permissions, []);
});

test('legacy authentication receives no app grants and never permits execution', () => {
  const previousKey = process.env.BRAIN_API_KEY;
  const previousFlag = process.env.BRAIN_ALLOW_LEGACY_SHARED_KEY;
  process.env.BRAIN_API_KEY = 'isolated-legacy-fixture-key';
  process.env.BRAIN_ALLOW_LEGACY_SHARED_KEY = 'true';
  const session = makeSession();
  const req = { headers: { authorization: 'Bearer isolated-legacy-fixture-key', 'x-malik-session': session.token } };
  const result = authenticate(req);
  if (previousKey === undefined) delete process.env.BRAIN_API_KEY; else process.env.BRAIN_API_KEY = previousKey;
  if (previousFlag === undefined) delete process.env.BRAIN_ALLOW_LEGACY_SHARED_KEY; else process.env.BRAIN_ALLOW_LEGACY_SHARED_KEY = previousFlag;
  assert.equal(result.ok, true);
  const context = buildAuthorizationContext(req);
  assert.equal(context.app.legacy, true);
  assert.deepEqual(context.app.permissions, []);
  assert.equal(context.user.permissions, null);
  assert.equal(context.device.authenticated, false);
  assert.equal(context.executionAllowed, false);
});

test('session verifier accepts a valid stored session and rejects expired, revoked, malformed and invalid-token sessions', () => {
  const valid = makeSession();
  assert.equal(malikSessionStore.verifyMalikSession(valid.token).authenticated, true);

  const expired = makeSession(new Date(Date.now() - 60_000).toISOString());
  assert.equal(malikSessionStore.verifyMalikSession(expired.token).authenticated, false);

  const revoked = makeSession();
  assert.equal(malikSessionStore.revokeMalikSession(revoked.token), true);
  assert.equal(malikSessionStore.verifyMalikSession(revoked.token).authenticated, false);

  const malformed = makeSession('not-a-date');
  assert.equal(malikSessionStore.verifyMalikSession(malformed.token).authenticated, false);
  const invalidId = makeSession(new Date(Date.now() + 60_000).toISOString(), 'not-a-session-id');
  assert.equal(malikSessionStore.verifyMalikSession(invalidId.token).authenticated, false);
  assert.equal(malikSessionStore.verifyMalikSession('short-token').authenticated, false);
});

test('context and all nested permission collections are immutable; copied context is unauthentic', () => {
  const { req } = makeAuthenticatedRequest();
  const context = buildAuthorizationContext(req);
  assert.equal(isAuthorizationContext(context), true);
  assert.equal(isAuthorizationContext({ ...context }), false);
  assert.throws(() => context.app.permissions.push('admin:users'), TypeError);
  assert.throws(() => context.device.permissions.push('read:brain'), TypeError);
  assert.throws(() => { context.executionAllowed = true; }, TypeError);
  assert.throws(() => { context.user.permissions = ['admin:users']; }, TypeError);
});

test.after(() => {
  closeDatabase();
  fs.rmSync(tempDir, { recursive: true, force: true });
});
