'use strict';

// This module is an internal trust boundary. Only authentication middleware
// may record identities, and the WeakMap is keyed by the original request.
const authenticatedRequests = new WeakMap();
const SESSION_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const APP_ID_PATTERN = /^[a-zA-Z0-9_-]{3,50}$/;
let registrationSequence = 0;

function recordIdentity(req, kind, identity) {
  if (!req || typeof req !== 'object' || !identity || typeof identity !== 'object') return false;
  const property = kind === 'session' ? 'malikSession' : 'appIdentity';
  if (property in req) return false;

  let safeIdentity;
  if (kind === 'session') {
    if (identity.status !== 'active' || typeof identity.sessionId !== 'string' ||
        !SESSION_ID_PATTERN.test(identity.sessionId) || !isCanonicalDate(identity.expiresAt)) return false;
    safeIdentity = Object.freeze({
      sessionId: identity.sessionId,
      createdAt: typeof identity.createdAt === 'string' ? identity.createdAt : null,
      expiresAt: identity.expiresAt,
      status: 'active'
    });
  } else {
    if (identity.authenticated !== true || typeof identity.legacy !== 'boolean' ||
        typeof identity.appId !== 'string' || !APP_ID_PATTERN.test(identity.appId) ||
        !Array.isArray(identity.scopes) || Array.from(identity.scopes).some(scope => typeof scope !== 'string')) return false;
    if (identity.legacy !== (identity.appId === 'legacy_shared_key')) return false;
    if (!identity.legacy && (typeof identity.credentialId !== 'string' || !identity.credentialId.trim())) return false;
    safeIdentity = Object.freeze({
      authenticated: true,
      appId: identity.appId,
      credentialId: identity.legacy ? null : identity.credentialId,
      scopes: Object.freeze([...identity.scopes]),
      legacy: identity.legacy
    });
  }

  const previous = authenticatedRequests.get(req) || { session: null, app: null };
  if (previous[kind]) return false;
  const state = Object.freeze({
    session: kind === 'session' ? safeIdentity : previous.session,
    app: kind === 'app' ? safeIdentity : previous.app,
    sessionOrder: kind === 'session' ? ++registrationSequence : previous.sessionOrder,
    appOrder: kind === 'app' ? ++registrationSequence : previous.appOrder
  });
  authenticatedRequests.set(req, state);
  Object.defineProperty(req, property, {
    value: safeIdentity,
    enumerable: true,
    configurable: false,
    writable: false
  });
  return true;
}

function recordVerifiedMalikSession(req, session) {
  return recordIdentity(req, 'session', session);
}

function recordVerifiedAppIdentity(req, identity) {
  return recordIdentity(req, 'app', identity);
}

function getVerifiedRequestIdentities(req) {
  if (!req || typeof req !== 'object') return null;
  const state = authenticatedRequests.get(req);
  if (!state || !state.session || !state.app ||
      req.malikSession !== state.session || req.appIdentity !== state.app ||
      state.appOrder >= state.sessionOrder ||
      Date.parse(state.session.expiresAt) <= Date.now()) return null;
  return state;
}

function isCanonicalDate(value) {
  if (typeof value !== 'string') return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) && new Date(parsed).toISOString() === value;
}

module.exports = {
  recordVerifiedMalikSession,
  recordVerifiedAppIdentity,
  getVerifiedRequestIdentities
};
