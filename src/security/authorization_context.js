'use strict';

const { fromMalikSession } = require('../identity/user_identity');
const { fromAuthenticatedRequest } = require('../identity/app_identity');
const { validatePermissions } = require('../policy/permission_checker');
const { getVerifiedRequestIdentities } = require('./authentication_provenance');

const trustedContexts = new WeakSet();

function contextError(code) {
  const error = new Error('Authorization context is unavailable.');
  error.code = code;
  return error;
}

function buildAuthorizationContext(req) {
  if (!req || typeof req !== 'object') throw contextError('AUTH_CONTEXT_REQUEST_INVALID');

  const verified = getVerifiedRequestIdentities(req);
  if (!verified) throw contextError('AUTH_CONTEXT_PROVENANCE_REQUIRED');

  const trustedRequest = { malikSession: verified.session, appIdentity: verified.app };
  const userIdentity = fromMalikSession(trustedRequest);
  if (
    userIdentity.authenticated !== true ||
    userIdentity.userId !== 'Malik' ||
    typeof userIdentity.sessionId !== 'string' ||
    !userIdentity.sessionId.trim()
  ) {
    throw contextError('AUTH_CONTEXT_USER_REQUIRED');
  }

  const rawAppIdentity = verified.app;
  if (
    !rawAppIdentity ||
    rawAppIdentity.authenticated !== true ||
    typeof rawAppIdentity.legacy !== 'boolean' ||
    !Array.isArray(rawAppIdentity.scopes)
  ) {
    throw contextError('AUTH_CONTEXT_APP_REQUIRED');
  }

  const appIdentity = fromAuthenticatedRequest(trustedRequest);
  if (
    appIdentity.authenticated !== true ||
    typeof appIdentity.appId !== 'string' ||
    !/^[a-zA-Z0-9_-]{3,50}$/.test(appIdentity.appId)
  ) {
    throw contextError('AUTH_CONTEXT_APP_REQUIRED');
  }

  let verifiedScopes;
  try {
    verifiedScopes = validatePermissions(appIdentity.scopes);
  } catch {
    throw contextError('AUTH_CONTEXT_APP_SCOPES_INVALID');
  }

  // Legacy shared-key identity is represented, but receives no policy grants
  // from this context. Its existing route behavior is not changed here.
  const legacy = rawAppIdentity.legacy === true;
  const appPermissions = legacy ? [] : verifiedScopes;

  const user = Object.freeze({
    authenticated: true,
    userId: userIdentity.userId,
    sessionId: userIdentity.sessionId,
    permissions: null,
    authorizationResolved: false
  });
  const app = Object.freeze({
    authenticated: true,
    appId: appIdentity.appId,
    permissions: Object.freeze([...appPermissions]),
    legacy
  });
  const device = Object.freeze({
    authenticated: false,
    deviceId: null,
    permissions: Object.freeze([])
  });

  const context = Object.freeze({
    user,
    app,
    device,
    authorizationResolved: false,
    authorizationStatus: 'user_permissions_unavailable',
    executionAllowed: false
  });
  trustedContexts.add(context);
  return context;
}

function isAuthorizationContext(value) {
  return Boolean(value && typeof value === 'object' && trustedContexts.has(value));
}

module.exports = { buildAuthorizationContext, isAuthorizationContext };
