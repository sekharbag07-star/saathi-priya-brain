'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'saathi-deny-only-'));
process.env.SAATHI_DB_PATH = path.join(tempDir, 'isolated.sqlite');
process.env.SAATHI_AUDIT_LOG_PATH = path.join(tempDir, 'audit.log');
process.env.DOTENV_CONFIG_PATH = path.join(tempDir, 'intentionally-absent-env-file');

const { db, closeDatabase } = require('../../src/storage/database');
const { issueAppKey } = require('../../src/identity/app_credentials');
const apiAuth = require('../../src/middleware/api_auth');
const malikSessionMiddleware = require('../../src/security/malik_session_middleware');
const { verifyMalikSession } = require('../../src/security/malik_session_store');
const { decideAuthorization } = require('../../src/security/authorization_decision');
const { ACTION_PERMISSIONS, getActionRule } = require('../../src/policy/action_rules');
const { evaluateAction } = require('../../src/policy/policy_engine');
const demoRoutes = require('../../src/routes/demo_app_routes');
const memoryRoutes = require('../../src/routes/memory_routes');
const connectorRegistry = require('../../src/connectors/connector_registry');
const memory = require('../../src/memory/memory_service');

function makeResponse() {
  return {
    statusCode: 200,
    body: undefined,
    headers: {},
    set(name, value) { this.headers[name] = value; return this; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

function createAuthenticatedRequest(scopes, { method = 'GET', body = {}, params = {} } = {}) {
  const appId = `deny_test_${crypto.randomUUID().replace(/-/g, '')}`;
  db.prepare(`INSERT INTO registered_apps(id,name,status,permissions_json,approved_by,registered_at) VALUES(?,?,?,?,?,?)`)
    .run(appId, 'Isolated deny-only fixture', 'approved', JSON.stringify(scopes), 'Malik', new Date().toISOString());
  const appKey = issueAppKey(appId, scopes).apiKey;
  const sessionToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(sessionToken).digest('hex');
  db.prepare('INSERT INTO malik_sessions(session_id,token_hash,created_at,expires_at) VALUES(?,?,?,?)')
    .run(crypto.randomUUID(), tokenHash, new Date().toISOString(), new Date(Date.now() + 60_000).toISOString());

  const req = {
    method,
    headers: { authorization: `Bearer ${appKey}`, 'x-malik-session': sessionToken },
    body,
    params,
    query: {},
    url: '/',
    originalUrl: '/',
    baseUrl: ''
  };
  const authRes = makeResponse();
  let authenticated = false;
  apiAuth(req, authRes, () => { authenticated = true; });
  assert.equal(authenticated, true);
  assert.equal(verifyMalikSession(sessionToken).authenticated, true);
  return req;
}

async function invokeRoute(router, method, routePath, req) {
  const layer = router.stack.find(item => item.route && item.route.path === routePath && item.route.methods[method.toLowerCase()]);
  assert.ok(layer, `route ${method} ${routePath} must exist`);
  const res = makeResponse();
  const handlers = layer.route.stack.map(item => item.handle);
  let index = 0;

  async function next() {
    if (index >= handlers.length || res.body !== undefined) return;
    const handler = handlers[index++];
    let nextCalled = false;
    let nextError = null;
    await Promise.resolve(handler(req, res, error => {
      nextCalled = true;
      nextError = error || null;
    }));
    if (nextError) throw nextError;
    if (nextCalled) await next();
  }

  await next();
  return res;
}

test('valid session and app scope still deny while user grants are unresolved', () => {
  const req = createAuthenticatedRequest(['write:tasks']);
  let sessionAuthenticated = false;
  malikSessionMiddleware(req, makeResponse(), () => { sessionAuthenticated = true; });
  assert.equal(sessionAuthenticated, true);
  const decision = decideAuthorization(req, { action: 'demo.add_task', target: 'demo.tasks' });
  assert.equal(decision.decision, 'deny');
  assert.equal(decision.allowed, false);
  assert.equal(decision.reason, 'user_permissions_unavailable');
  assert.equal(Object.isFrozen(decision), true);
});

test('missing and forged authorization context deny', () => {
  assert.equal(decideAuthorization({}, { action: 'memory.read', target: 'memory' }).allowed, false);
  const req = {
    malikSession: { status: 'active', sessionId: crypto.randomUUID() },
    appIdentity: { authenticated: true, appId: 'fake_app', scopes: ['read:profile'], legacy: false }
  };
  assert.equal(decideAuthorization(req, { action: 'memory.read', target: 'memory' }).allowed, false);
});

test('client permission claims and boolean approval flags cannot authorize', () => {
  const req = createAuthenticatedRequest(['write:tasks']);
  req.body = { userPermissions: ['write:tasks'], appPermissions: ['write:tasks'], approval: true, approved: true, confirm: true };
  req.query.userPermissions = ['write:tasks'];
  req.headers['x-user-permissions'] = 'write:tasks';
  assert.equal(decideAuthorization(req, { action: 'demo.add_task', target: 'demo.tasks' }).allowed, false);

  for (const field of ['approval', 'approved', 'confirm', 'userPermissions', 'appPermissions', 'devicePermissions']) {
    assert.equal(decideAuthorization(req, { action: 'demo.add_task', target: 'demo.tasks', [field]: true }).allowed, false);
  }
});

test('unknown action, unknown permission, and missing action mapping deny', () => {
  const req = createAuthenticatedRequest(['read:profile']);
  assert.equal(decideAuthorization(req, { action: 'memory.unknown', target: 'memory' }).allowed, false);
  assert.equal(decideAuthorization(req, { action: 'memory.read', target: 'memory', permission: 'admin:*' }).allowed, false);
  assert.equal(decideAuthorization(req, { target: 'memory' }).allowed, false);
  assert.equal(decideAuthorization(req, { action: 'device:unlock', target: 'device_1' }).allowed, false);
  assert.equal(getActionRule('memory.unmapped'), null);
  assert.equal(Object.isFrozen(ACTION_PERMISSIONS), true);
});

test('a caller approval boolean is never accepted as standalone approval proof', () => {
  const policyResult = evaluateAction({
    action: 'demo.add_task', requiredPermission: 'write:tasks',
    userPermissions: ['write:tasks'], appPermissions: ['write:tasks'],
    userAuthenticated: true, appAuthenticated: true, approval: true
  });
  assert.equal(policyResult.allowed, false);
  assert.equal(policyResult.reason, 'untrusted_approval_signal');
});

test('demo task routes deny before connector calls and status returns only static data', async t => {
  const connector = connectorRegistry.getConnector('demo_app');
  const originalExecute = connector.execute;
  const calls = [];
  connector.execute = async function (...args) {
    calls.push(args[0]);
    return { app: 'fixture', status: 'unsafe-connector-result', taskCount: 999, tasks: [{ id: 'private-id', title: 'private task', createdAt: 'private-time' }] };
  };
  t.after(() => { connector.execute = originalExecute; });

  const writeReq = createAuthenticatedRequest(['write:tasks'], {
    method: 'POST',
    body: { title: 'must not be written', confirm: true, approved: true }
  });
  const denied = await invokeRoute(demoRoutes, 'POST', '/demo/tasks', writeReq);
  assert.equal(denied.statusCode, 403);
  assert.deepEqual(denied.body, { success: false, message: 'Authorization denied.' });
  assert.deepEqual(calls, []);

  const statusReq = createAuthenticatedRequest(['read:status']);
  const status = await invokeRoute(demoRoutes, 'GET', '/demo/status', statusReq);
  assert.equal(status.statusCode, 200);
  assert.deepEqual(status.body, { success: true, result: { status: 'ready' } });
  assert.equal(Object.hasOwn(status.body.result, 'taskCount'), false);
  assert.deepEqual(calls, []);

  const tasksReq = createAuthenticatedRequest(['read:tasks']);
  const tasks = await invokeRoute(demoRoutes, 'GET', '/demo/tasks', tasksReq);
  assert.equal(tasks.statusCode, 403);
  assert.deepEqual(tasks.body, { success: false, message: 'Authorization denied.' });
  assert.deepEqual(calls, []);

  const missingSessionStatusReq = createAuthenticatedRequest(['read:status']);
  delete missingSessionStatusReq.headers['x-malik-session'];
  const missingSessionStatus = await invokeRoute(demoRoutes, 'GET', '/demo/status', missingSessionStatusReq);
  assert.equal(missingSessionStatus.statusCode, 401);

  const missingScopeStatusReq = createAuthenticatedRequest(['read:tasks']);
  const missingScopeStatus = await invokeRoute(demoRoutes, 'GET', '/demo/status', missingScopeStatusReq);
  assert.equal(missingScopeStatus.statusCode, 403);

  const missingSessionTasksReq = createAuthenticatedRequest(['read:tasks']);
  delete missingSessionTasksReq.headers['x-malik-session'];
  const missingSessionTasks = await invokeRoute(demoRoutes, 'GET', '/demo/tasks', missingSessionTasksReq);
  assert.equal(missingSessionTasks.statusCode, 401);

  const missingScopeTasksReq = createAuthenticatedRequest(['read:status']);
  const missingScopeTasks = await invokeRoute(demoRoutes, 'GET', '/demo/tasks', missingScopeTasksReq);
  assert.equal(missingScopeTasks.statusCode, 403);
  assert.deepEqual(calls, []);
});

test('all memory reads and mutations deny before storage methods are reached', async t => {
  const originals = {
    listMemories: memory.listMemories,
    saveMemory: memory.saveMemory,
    deleteMemory: memory.deleteMemory,
    clearUserMemories: memory.clearUserMemories
  };
  const calls = [];
  for (const name of Object.keys(originals)) memory[name] = (...args) => { calls.push(name); return originals[name](...args); };
  t.after(() => { Object.assign(memory, originals); });

  const cases = [
    ['GET', '/memory', ['read:profile'], {}, {}],
    ['POST', '/memory', ['write:profile'], { category: 'preference', content: 'fixture text', consent: true }, {}],
    ['DELETE', '/memory/:memoryId', ['write:profile'], {}, { memoryId: 'fixture-id' }],
    ['DELETE', '/memory', ['write:profile'], { confirm: true }, {}]
  ];
  for (const [method, routePath, scopes, body, params] of cases) {
    const req = createAuthenticatedRequest(scopes, { method, body, params });
    const res = await invokeRoute(memoryRoutes, method, routePath, req);
    assert.equal(res.statusCode, 403, `${method} ${routePath} must deny`);
    assert.deepEqual(res.body, { success: false, message: 'Authorization denied.' });
  }
  assert.deepEqual(calls, []);
});

test('brain orchestrator remains planning-only with an isolated model adapter', async () => {
  let generationCalls = 0;
  const { createBrainOrchestrator } = require('../../src/brain/brain_orchestrator');
  const brain = createBrainOrchestrator({ modelAdapter: {
    status: () => ({ configured: true }),
    generate: async () => { generationCalls++; return { content: 'fixture response' }; }
  } });
  const result = await brain.handle({ message: 'fixture', useAI: true, aiConsent: true });
  assert.equal(generationCalls, 1);
  assert.equal(result.executed, false);
});

test.after(() => {
  closeDatabase();
  fs.rmSync(tempDir, { recursive: true, force: true });
});
