'use strict';
function fromAuthenticatedRequest(req) {
  const identity = req && req.appIdentity;
  if (!identity || identity.authenticated !== true || typeof identity.appId !== 'string') return { authenticated: false };
  return { authenticated: true, appId: identity.appId, scopes: Array.isArray(identity.scopes) ? [...identity.scopes] : [], legacy: identity.legacy === true };
}
module.exports = { fromAuthenticatedRequest };
