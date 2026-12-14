'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const policy = require('../../src/policy/policy_engine');
const { validatePermissions, hasPermission } = require('../../src/policy/permission_checker');

test('permission allowlist exports cannot mutate the live authorization policy', () => {
  assert.equal(Object.isFrozen(policy.READ_SCOPES), true);
  assert.equal(Object.isFrozen(policy.WRITE_SCOPES), true);
  assert.equal(Object.isFrozen(policy.ADMIN_SCOPES), true);
  assert.throws(() => policy.READ_SCOPES.push('admin:*'), TypeError);
  assert.equal(policy.isKnownPermission('admin:*'), false);
  assert.equal(policy.isKnownPermission('read:tasks'), true);
});

test('permission validator rejects malformed, blank, case-shifted and oversized inputs', () => {
  for (const value of [null, {}, 'read:tasks', [null], [7], [''], ['   '], ['READ:TASKS'], ['read:tasks '], ['admin:*']]) {
    assert.throws(() => validatePermissions(value), `should reject ${JSON.stringify(value)}`);
  }
  assert.throws(() => validatePermissions(Array(31).fill('read:tasks')));
  assert.deepEqual(validatePermissions(['read:tasks', 'read:tasks']), ['read:tasks']);
  assert.equal(hasPermission(['read:tasks'], 'read:tasks'), true);
  assert.equal(hasPermission(['admin:*'], 'admin:*'), false);
});

test('all read, write and admin scopes enforce independent user/app grants and approval', () => {
  const scopes = [...policy.READ_SCOPES, ...policy.WRITE_SCOPES, ...policy.ADMIN_SCOPES];
  for (const scope of scopes) {
    const highRisk = policy.WRITE_SCOPES.includes(scope) || policy.ADMIN_SCOPES.includes(scope);
    const base = { action: 'tool:unit-test', requiredPermission: scope, userPermissions: [scope], appPermissions: [scope], userAuthenticated: true, appAuthenticated: true };
    const result = policy.evaluateAction(base);
    if (highRisk) {
      assert.equal(result.reason, 'explicit_approval_required', `${scope} must require a verified approval flow`);
      assert.equal(policy.evaluateAction({ ...base, approval: true }).reason, 'untrusted_approval_signal', `${scope} must not trust a caller boolean`);
    } else {
      assert.equal(result.allowed, true, `${scope} should pass with both grants`);
    }
    assert.equal(policy.evaluateAction({ ...base, userPermissions: [], approval: false }).reason, 'user_permission_denied', `${scope} must require user grant`);
    assert.equal(policy.evaluateAction({ ...base, appPermissions: [], approval: false }).reason, 'app_permission_denied', `${scope} must require app grant`);
  }
});

test('device actions require a third independent authenticated device grant', () => {
  const base = { action: 'device:screen.read', requiredPermission: 'read:status', userPermissions: ['read:status'], appPermissions: ['read:status'], userAuthenticated: true, appAuthenticated: true, deviceAuthenticated: true, devicePermissions: ['read:status'] };
  assert.equal(policy.evaluateAction(base).allowed, true);
  assert.equal(policy.evaluateAction({ ...base, deviceAuthenticated: false }).reason, 'device_identity_required');
  assert.equal(policy.evaluateAction({ ...base, devicePermissions: [] }).reason, 'device_permission_denied');
  assert.equal(policy.evaluateAction({ ...base, devicePermissions: undefined }).reason, 'device_permission_denied');
});
