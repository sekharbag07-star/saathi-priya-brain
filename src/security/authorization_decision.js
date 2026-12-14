'use strict';

const { buildAuthorizationContext, isAuthorizationContext } = require('./authorization_context');
const { isKnownPermission } = require('../policy/policy_engine');
const { hasPermission } = require('../policy/permission_checker');
const { getActionRule } = require('../policy/action_rules');

function result(allowed, action, permission, reason) {
  return Object.freeze({
    decision: allowed ? 'allow' : 'deny',
    allowed,
    action,
    requiredPermission: permission,
    reason
  });
}

function deny(reason, action = null, permission = null) {
  return result(false, action, permission, reason);
}

function decideAuthorization(req, actionRequest) {
  let action;
  let target;
  try {
    if (!actionRequest || typeof actionRequest !== 'object' ||
        (Object.getPrototypeOf(actionRequest) !== Object.prototype && Object.getPrototypeOf(actionRequest) !== null)) return deny('invalid_request');
    const keys = Reflect.ownKeys(actionRequest);
    if (keys.length !== 2 || !keys.includes('action') || !keys.includes('target')) return deny('invalid_request');
    const actionDescriptor = Object.getOwnPropertyDescriptor(actionRequest, 'action');
    const targetDescriptor = Object.getOwnPropertyDescriptor(actionRequest, 'target');
    if (!actionDescriptor || !Object.hasOwn(actionDescriptor, 'value') || !targetDescriptor || !Object.hasOwn(targetDescriptor, 'value')) return deny('invalid_request');
    action = actionDescriptor.value;
    target = targetDescriptor.value;
  } catch { return deny('invalid_request'); }
  if (typeof action !== 'string' || !action.trim() || typeof target !== 'string' || !target.trim() || target.length > 200) {
    return deny('invalid_request');
  }

  const rule = getActionRule(action);
  if (!rule || !isKnownPermission(rule.permission)) return deny('unknown_action', action);

  let context;
  try { context = buildAuthorizationContext(req); }
  catch { return deny('trusted_context_required', action, rule.permission); }
  if (!isAuthorizationContext(context)) return deny('trusted_context_required', action, rule.permission);

  // M2.3-B is intentionally deny-only until a user-grant source and execution
  // authorization chain are approved. App scopes never substitute for user grants.
  if (!Array.isArray(context.user.permissions)) return deny('user_permissions_unavailable', action, rule.permission);
  if (context.app.legacy || context.app.authenticated !== true || !Array.isArray(context.app.permissions)) {
    return deny('app_permission_unavailable', action, rule.permission);
  }

  if (!context.user.authenticated) return deny('identity_required', action, rule.permission);
  if (!hasPermission(context.user.permissions, rule.permission)) return deny('user_permission_denied', action, rule.permission);
  if (!hasPermission(context.app.permissions, rule.permission)) return deny('app_permission_denied', action, rule.permission);
  if (action.startsWith('device:') &&
      (context.device.authenticated !== true || !hasPermission(context.device.permissions, rule.permission))) {
    return deny('device_permission_denied', action, rule.permission);
  }
  if (rule.approvalRequired) return deny('approval_required', action, rule.permission);
  if (context.executionAllowed !== true) return deny('execution_disabled', action, rule.permission);

  return result(true, action, rule.permission, 'authorized');
}

function requireAuthorization(action, target) {
  return function authorizationMiddleware(req, res, next) {
    let resolvedTarget;
    try { resolvedTarget = typeof target === 'function' ? target(req) : target; }
    catch { resolvedTarget = null; }
    const decision = decideAuthorization(req, { action, target: resolvedTarget });
    if (!decision.allowed) {
      return res.status(403).json({ success: false, message: 'Authorization denied.' });
    }
    return next();
  };
}

module.exports = { decideAuthorization, requireAuthorization };
