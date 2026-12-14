'use strict';

// Immutable public snapshots; authorization uses private Sets so callers cannot
// mutate the live allowlist through a require() reference.
const READ_SCOPES = Object.freeze(['read:status', 'read:tasks', 'read:profile', 'read:brain', 'brain:request', 'registration:request']);
const WRITE_SCOPES = Object.freeze(['write:tasks', 'write:profile']);
const ADMIN_SCOPES = Object.freeze(['admin:apps', 'admin:tools', 'admin:users']);
const READ_SCOPE_SET = new Set(READ_SCOPES);
const WRITE_SCOPE_SET = new Set(WRITE_SCOPES);
const ADMIN_SCOPE_SET = new Set(ADMIN_SCOPES);

function evaluateAction({ action, requiredPermission, userPermissions, appPermissions, devicePermissions, userAuthenticated = false, appAuthenticated = false, deviceAuthenticated = false, approval = false }) {
  if (typeof action !== 'string' || !action.trim()) return { allowed: false, reason: 'invalid_action', requiresApproval: false };
  if (approval === true) return { allowed: false, reason: 'untrusted_approval_signal', requiresApproval: true };
  if (userAuthenticated !== true || appAuthenticated !== true) return { allowed: false, reason: 'identity_required', requiresApproval: false };
  if (typeof requiredPermission !== 'string' || !isKnownPermission(requiredPermission)) return { allowed: false, reason: 'unknown_permission', requiresApproval: false };
  // Never fall back to a shared permission list: each principal must grant its own scope.
  if (!Array.isArray(userPermissions) || !Array.isArray(appPermissions)) return { allowed: false, reason: 'separate_user_app_permissions_required', requiresApproval: false };
  if (!userPermissions.includes(requiredPermission)) return { allowed: false, reason: 'user_permission_denied', requiresApproval: false };
  if (!appPermissions.includes(requiredPermission)) return { allowed: false, reason: 'app_permission_denied', requiresApproval: false };
  if (action.startsWith('device:')) {
    if (deviceAuthenticated !== true) return { allowed: false, reason: 'device_identity_required', requiresApproval: true };
    if (!Array.isArray(devicePermissions) || !devicePermissions.includes(requiredPermission)) return { allowed: false, reason: 'device_permission_denied', requiresApproval: false };
  }
  const highRisk = WRITE_SCOPE_SET.has(requiredPermission) || ADMIN_SCOPE_SET.has(requiredPermission) || /delete|send|payment|purchase|install|execute/i.test(action);
  if (highRisk) return { allowed: false, reason: 'explicit_approval_required', requiresApproval: true };
  return { allowed: true, reason: 'policy_passed', requiresApproval: highRisk };
}

function isKnownPermission(permission) {
  return typeof permission === 'string' && (READ_SCOPE_SET.has(permission) || WRITE_SCOPE_SET.has(permission) || ADMIN_SCOPE_SET.has(permission));
}

module.exports = { evaluateAction, isKnownPermission, READ_SCOPES, WRITE_SCOPES, ADMIN_SCOPES };
