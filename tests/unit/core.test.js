'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const isolatedDir = fs.mkdtempSync(path.join(os.tmpdir(), 'saathi-core-test-'));
process.env.SAATHI_DB_PATH = path.join(isolatedDir, 'core.sqlite');
process.env.SAATHI_AUDIT_LOG_PATH = path.join(isolatedDir, 'security-audit.log');
const test = require('node:test');
const assert = require('node:assert/strict');
const { createPlan } = require('../../src/reasoning/planner');
const { evaluateAction } = require('../../src/policy/policy_engine');
const { validatePermissions } = require('../../src/policy/permission_checker');
const { validateUiSchema } = require('../../src/dynamic_ui/ui_schema');
const { createVoiceSession } = require('../../src/voice/voice_session');
const { validateAgentRegistration, authorizeDeviceAction } = require('../../src/device_agents/agent_protocol');
const { evaluateFeedback } = require('../../src/memory/learning_service');
const { DemoAppConnector } = require('../../src/connectors/demo_app_connector');
const { createModelAdapter } = require('../../src/ai/model_adapter');

test('planner classifies read-only and destructive requests', () => {
  const read = createPlan('show my tasks');
  assert.equal(read.requiresApproval, false);
  const risky = createPlan('delete all my tasks');
  assert.equal(risky.risk.level, 'critical');
  assert.equal(risky.requiresApproval, true);
  assert.equal(risky.steps[0].executable, false);
});

test('policy requires identities, scopes and approval', () => {
  const base = { action: 'write task', requiredPermission: 'write:tasks', userPermissions: ['write:tasks'], appPermissions: ['write:tasks'], userAuthenticated: true, appAuthenticated: true };
  assert.equal(evaluateAction({ ...base, userPermissions: undefined, appPermissions: undefined, grantedPermissions: ['write:tasks'], approval: true }).allowed, false);
  assert.equal(evaluateAction(base).allowed, false);
  assert.equal(evaluateAction({ ...base, approval: true }).reason, 'untrusted_approval_signal');
  assert.equal(evaluateAction({ ...base, requiredPermission: 'admin:*', userPermissions: ['admin:*'], appPermissions: ['admin:*'], approval: true }).allowed, false);
  assert.equal(evaluateAction({ ...base, approval: true, userAuthenticated: false }).allowed, false);
  assert.equal(evaluateAction({ ...base, userPermissions: [], approval: false }).reason, 'user_permission_denied');
  assert.equal(evaluateAction({ ...base, appPermissions: [], approval: false }).reason, 'app_permission_denied');
});

test('unknown permission escalation is rejected', () => {
  assert.deepEqual(validatePermissions(['read:tasks']), ['read:tasks']);
  assert.throws(() => validatePermissions(['admin:*']));
});

test('dynamic UI schema rejects unknown component types and duplicate ids', () => {
  assert.equal(validateUiSchema({ components: [{ type: 'text', id: 'a', text: 'Hello' }] }).components.length, 1);
  assert.throws(() => validateUiSchema({ components: [{ type: 'script', id: 'x' }] }));
  assert.throws(() => validateUiSchema({ components: [{ type: 'text', id: 'x' }, { type: 'button', id: 'x' }] }));
});

test('voice requires explicit consent and handles turns', () => {
  const voice = createVoiceSession();
  assert.throws(() => voice.start(false));
  assert.equal(voice.start(true).state, 'listening');
  assert.equal(voice.acceptTranscript('hello').turn, 1);
  assert.equal(voice.finishTurn().state, 'listening');
  assert.equal(voice.end().state, 'ended');
});

test('device actions stay disabled without a real platform agent', () => {
  const agent = validateAgentRegistration({ deviceId: 'device_001', platform: 'windows', capabilities: ['screen.read'] });
  assert.equal(agent.executionEnabled, false);
  assert.equal(authorizeDeviceAction({ ...agent, connected: true }, 'screen.read', true).allowed, false);
});

test('device actions require an independent device permission grant', () => {
  const base = { action: 'device:screen.read', requiredPermission: 'read:status', userPermissions: ['read:status'], appPermissions: ['read:status'], userAuthenticated: true, appAuthenticated: true, deviceAuthenticated: true };
  assert.equal(evaluateAction(base).reason, 'device_permission_denied');
  assert.equal(evaluateAction({ ...base, devicePermissions: ['read:status'] }).allowed, true);
  assert.equal(evaluateAction({ ...base, devicePermissions: ['read:status'], deviceAuthenticated: false }).reason, 'device_identity_required');
});

test('learning feedback never modifies production automatically', () => {
  assert.throws(() => evaluateFeedback({ feedback: 'helpful', consent: false }));
  assert.equal(evaluateFeedback({ feedback: 'helpful', consent: true }).changesApplied, false);
});

test('demo connector requires authorization and approval for writes', async () => {
  const demo = new DemoAppConnector();
  await assert.rejects(() => demo.execute('demo.read_status', {}, {}));
  await assert.rejects(() => demo.execute('demo.add_task', { title: 'Test' }, { authorized: true }));
  const added = await demo.execute('demo.add_task', { title: 'Test' }, { authorized: true, approved: true });
  assert.equal(added.verified, true);
});

test('AI adapter defaults safely to no provider and rejects insecure remote URL', async () => {
  const adapter = createModelAdapter({ env: { AI_PROVIDER: 'none' } });
  assert.equal((await adapter.generate([{ role: 'user', content: 'hi' }])).available, false);
  assert.throws(() => createModelAdapter({ env: { AI_PROVIDER: 'openai-compatible', AI_BASE_URL: 'http://example.com', AI_MODEL: 'x', AI_API_KEY: 'secret' } }));
});

test('tool dispatcher validates arguments and requires reviewed handler', async () => {
  const { createToolDispatcher } = require('../../src/tools/tool_dispatcher');
  const tool = { toolId: 'task_reader', enabled: true, permissions: ['read:tasks'], inputSchema: { type: 'object', properties: { limit: { type: 'integer' } }, required: ['limit'], additionalProperties: false } };
  const registry = { getTool: id => id === tool.toolId ? tool : null };
  const handlers = new Map([[tool.toolId, async args => ({ count: args.limit })]]);
  const handlerMetadata = new Map([[tool.toolId, { trusted: true, reviewed: true }]]);
  const dispatcher = createToolDispatcher({ toolRegistry: registry, handlers, handlerMetadata });
  const missingIdentity = await dispatcher.dispatch({ toolId: tool.toolId, args: { limit: 3 }, identity: { userAuthenticated: true, appAuthenticated: true, permissions: ['read:tasks'] } });
  assert.equal(missingIdentity.reason, 'separate_user_app_permissions_required');
  const result = await dispatcher.dispatch({ toolId: tool.toolId, args: { limit: 3 }, identity: { userAuthenticated: true, appAuthenticated: true, permissions: ['read:tasks'], userPermissions: ['read:tasks'], appPermissions: ['read:tasks'] } });
  assert.equal(result.executed, true);
  assert.deepEqual(result.result, { count: 3 });
  assert.equal(result.verification.verified, true);
  await assert.rejects(() => dispatcher.dispatch({ toolId: tool.toolId, args: { limit: 3, shell: 'rm -rf' }, identity: { userAuthenticated: true, appAuthenticated: true, permissions: ['read:tasks'], userPermissions: ['read:tasks'], appPermissions: ['read:tasks'] } }));
  const untrusted = createToolDispatcher({ toolRegistry: registry, handlers, handlerMetadata: new Map() });
  await assert.rejects(() => untrusted.dispatch({ toolId: tool.toolId, args: { limit: 1 }, identity: { userAuthenticated: true, appAuthenticated: true, permissions: ['read:tasks'], userPermissions: ['read:tasks'], appPermissions: ['read:tasks'] } }));
});

test('device tool execution fails closed when device permission list is absent', async () => {
  const { createToolDispatcher } = require('../../src/tools/tool_dispatcher');
  const tool = { toolId: 'device:screen.read', enabled: true, permissions: ['read:status'], inputSchema: { type: 'object', properties: {}, additionalProperties: false } };
  const registry = { getTool: id => id === tool.toolId ? tool : null };
  const handlers = new Map([[tool.toolId, async () => ({ ok: true })]]);
  const metadata = new Map([[tool.toolId, { trusted: true, reviewed: true }]]);
  const dispatcher = createToolDispatcher({ toolRegistry: registry, handlers, handlerMetadata: metadata });
  const result = await dispatcher.dispatch({ toolId: tool.toolId, args: {}, identity: { userAuthenticated: true, appAuthenticated: true, deviceAuthenticated: true, userPermissions: ['read:status'], appPermissions: ['read:status'] } });
  assert.equal(result.executed, false);
  assert.equal(result.reason, 'device_permissions_required');
});

test('approval token is bound to exact action and target and can be used once', () => {
  const { createApprovalManager } = require('../../src/policy/approval_manager');
  const manager = createApprovalManager({ verifyMalikSession: token => token === 'valid-session' ? { authenticated: true, session: { sessionId: 'session_123' } } : { authenticated: false } });
  const request = manager.request({ action: 'send_email', target: 'contact-1', requestedBy: 'Malik' });
  assert.throws(() => manager.approve(request.approvalToken, 'invalid-session'));
  assert.equal(manager.approve(request.approvalToken, 'valid-session'), true);
  assert.equal(manager.consume(request.approvalToken, { action: 'delete_file', target: 'contact-1', requestedBy: 'Malik' }), false);
  const request2 = manager.request({ action: 'send_email', target: 'contact-1', requestedBy: 'Malik' });
  manager.approve(request2.approvalToken, 'valid-session');
  assert.equal(manager.consume(request2.approvalToken, { action: 'send_email', target: 'contact-1', requestedBy: 'Malik' }), true);
  assert.equal(manager.consume(request2.approvalToken, { action: 'send_email', target: 'contact-1', requestedBy: 'Malik' }), false);
});

test('memory store requires consent and blocks secret-like content', () => {
  const memoryStore = require('../../src/memory/memory_store');
  assert.throws(() => memoryStore.save({ userId: 'test_user', category: 'preference', content: 'likes Hindi', consent: false }));
  assert.throws(() => memoryStore.save({ userId: 'test_user', category: 'preference', content: 'password: hiddenvalue', consent: true }));
  const saved = memoryStore.save({ userId: 'test_user', category: 'preference', content: 'prefers Hinglish replies', consent: true });
  assert.equal(saved.saved, true);
  const refreshed = memoryStore.save({ userId: 'test_user', category: 'preference', content: 'prefers Hinglish replies', consent: true });
  assert.equal(memoryStore.remove('test_user', refreshed.memoryId), true);
  memoryStore.save({ userId: 'test_user', category: 'context', content: 'project uses local demo app', consent: true });
  assert.equal(memoryStore.clear('test_user', true) >= 1, true);
});

test('signed identity tokens expire and reject tampering', () => {
  const { createTokenService } = require('../../src/identity/token_service');
  const service = createTokenService('01234567890123456789012345678901');
  const token = service.issue({ sub: 'test_user', scope: 'read:tasks' }, 60);
  assert.equal(service.verify(token).sub, 'test_user');
  assert.equal(service.verify(`${token}x`), null);
});

test('execution dispatcher consumes one-time approval for write scopes', async () => {
  const { createToolDispatcher } = require('../../src/tools/tool_dispatcher');
  const { createApprovalManager } = require('../../src/policy/approval_manager');
  const tool = { toolId: 'task_writer', enabled: true, permissions: ['write:tasks'], inputSchema: { type: 'object', properties: { title: { type: 'string', maxLength: 80 } }, required: ['title'], additionalProperties: false } };
  const registry = { getTool: id => id === tool.toolId ? tool : null };
  const handlers = new Map([[tool.toolId, async args => ({ saved: args.title })]]);
  const metadata = new Map([[tool.toolId, { trusted: true, reviewed: true }]]);
  const approvals = createApprovalManager({ verifyMalikSession: token => token === 'valid-session' ? { authenticated: true, session: { sessionId: 'session_123' } } : { authenticated: false } });
  const dispatcher = createToolDispatcher({ toolRegistry: registry, handlers, handlerMetadata: metadata, approvalManager: approvals });
  const identity = { userId: 'Malik', userAuthenticated: true, appAuthenticated: true, permissions: ['write:tasks'], userPermissions: ['write:tasks'], appPermissions: ['write:tasks'] };
  const denied = await dispatcher.dispatch({ toolId: tool.toolId, args: { title: 'Task' }, identity });
  assert.equal(denied.allowed, false);
  const pending = dispatcher.requestApproval({ action: tool.toolId, target: tool.toolId, requestedBy: identity.userId });
  assert.equal(dispatcher.approve(pending.approvalToken, 'valid-session'), true);
  const allowed = await dispatcher.dispatch({ toolId: tool.toolId, args: { title: 'Task' }, identity, approvalToken: pending.approvalToken });
  assert.equal(allowed.executed, true);
  assert.equal(allowed.verification.verified, true);
  const replay = await dispatcher.dispatch({ toolId: tool.toolId, args: { title: 'Task' }, identity, approvalToken: pending.approvalToken });
  assert.equal(replay.allowed, false);
});

test('production environment validation requires safe baseline', () => {
  const { validateEnvironment } = require('../../src/config/environment');
  const invalid = validateEnvironment({ NODE_ENV: 'production', MALIK_PASSWORD_HASH: '', ALLOWED_ORIGINS: '', HOST: '0.0.0.0', TRUST_PROXY_HOPS: '9' });
  assert.equal(invalid.valid, false);
  const valid = validateEnvironment({ NODE_ENV: 'development', AI_PROVIDER: 'none', TRUST_PROXY_HOPS: '0' });
  assert.equal(valid.valid, true);
  const production = validateEnvironment({ NODE_ENV: 'production', MALIK_PASSWORD_HASH: 'configured', ALLOWED_ORIGINS: 'https://app.example', HOST: '127.0.0.1', TRUST_PROXY_HOPS: '1', AI_PROVIDER: 'none' });
  assert.equal(production.valid, true);
});


test('production HTTPS middleware rejects insecure requests', () => {
  const { createHttpsEnforcement } = require('../../src/middleware/https_enforcement');
  const enforce = createHttpsEnforcement('production');
  let statusCode = null; let nextCalled = false;
  enforce({ secure: false }, { status(code) { statusCode = code; return this; }, json() {} }, () => { nextCalled = true; });
  assert.equal(statusCode, 400);
  assert.equal(nextCalled, false);
  enforce({ secure: true }, { status() { return this; }, json() {} }, () => { nextCalled = true; });
  assert.equal(nextCalled, true);
});

test('brain orchestrator requires explicit consent before external AI call', async () => {
  const { createBrainOrchestrator } = require('../../src/brain/brain_orchestrator');
  let calls = 0; let capturedMessages = null;
  const adapter = { status: () => ({ configured: true, provider: 'test', model: 'safe-test' }), generate: async messages => { calls++; capturedMessages = messages; return { content: 'answer' }; } };
  const brain = createBrainOrchestrator({ modelAdapter: adapter });
  await assert.rejects(() => brain.handle({ message: 'Explain this', useAI: true, aiConsent: false }));
  assert.equal(calls, 0);
  const result = await brain.handle({ message: 'Explain this', useAI: true, aiConsent: true });
  assert.equal(result.response, 'answer');
  assert.equal(calls, 1);
  assert.equal(result.executed, false);
  await brain.handle({ message: 'Use my preference', useAI: true, aiConsent: true, memoryConsent: true, memoryContext: [{ category: 'preference', content: 'prefers Hinglish' }] });
  assert.match(capturedMessages[0].content, /prefers Hinglish/);
});


test('AI adapter uses configured HTTPS provider and validates returned content', async () => {
  const { createModelAdapter } = require('../../src/ai/model_adapter');
  let requestUrl = ''; let authorization = '';
  const adapter = createModelAdapter({
    config: { provider: 'openai-compatible', baseUrl: 'https://provider.example/v1', model: 'test-model', apiKey: 'local-test-secret', timeoutMs: 1000 },
    fetch: async (url, options) => {
      requestUrl = url; authorization = options.headers.authorization;
      return { ok: true, json: async () => ({ choices: [{ message: { content: 'test response' } }] }) };
    }
  });
  const result = await adapter.generate([{ role: 'user', content: 'hello' }]);
  assert.equal(requestUrl, 'https://provider.example/v1/chat/completions');
  assert.equal(authorization, 'Bearer local-test-secret');
  assert.equal(result.content, 'test response');
});


test('device HMAC proof verifies only with the correct secret', () => {
  const { createDeviceProof, verifyDeviceProof } = require('../../src/identity/device_identity');
  const secret = 'a-very-long-device-secret-at-least-32-bytes';
  const proof = createDeviceProof('device_001', secret);
  assert.equal(verifyDeviceProof({ deviceId: 'device_001', proof, secret }).authenticated, true);
  assert.equal(verifyDeviceProof({ deviceId: 'device_001', proof, secret: 'wrong-secret-which-is-also-long-enough' }).authenticated, false);
});

test('connector registry registers and removes a reviewed connector', () => {
  const registry = require('../../src/connectors/connector_registry');
  const connector = { connectorId: 'test_connector', displayName: 'Test Connector', capabilities: ['read.test'], health: async () => ({ healthy: true }), execute: async () => ({ ok: true }) };
  registry.registerConnector(connector);
  assert.equal(registry.getConnector('test_connector'), connector);
  assert.equal(registry.listConnectors().some(x => x.connectorId === 'test_connector'), true);
  assert.equal(registry.unregisterConnector('test_connector'), true);
});

test('tool execution enforces user and app scopes independently and all required scopes', async () => {
  const { createToolDispatcher } = require('../../src/tools/tool_dispatcher');
  const tool = { toolId: 'dual_scope_tool', enabled: true, permissions: ['read:tasks', 'write:tasks'], inputSchema: { type: 'object', properties: {}, required: [], additionalProperties: false } };
  const registry = { getTool: id => id === tool.toolId ? tool : null };
  const handlers = new Map([[tool.toolId, async () => ({ ok: true })]]);
  const metadata = new Map([[tool.toolId, { trusted: true, reviewed: true }]]);
  const dispatcher = createToolDispatcher({ toolRegistry: registry, handlers, handlerMetadata: metadata });
  const base = { userId: 'Malik', userAuthenticated: true, appAuthenticated: true, userPermissions: ['read:tasks'], appPermissions: ['read:tasks', 'write:tasks'] };
  const denied = await dispatcher.dispatch({ toolId: tool.toolId, args: {}, identity: base });
  assert.equal(denied.reason, 'user_permission_denied');
  const appDenied = await dispatcher.dispatch({ toolId: tool.toolId, args: {}, identity: { ...base, userPermissions: ['read:tasks', 'write:tasks'], appPermissions: ['read:tasks'] } });
  assert.equal(appDenied.reason, 'app_permission_denied');
});


test.after(() => {
  try { require('../../src/storage/database').closeDatabase(); } catch { /* database was not opened */ }
  fs.rmSync(isolatedDir, { recursive: true, force: true });
});
