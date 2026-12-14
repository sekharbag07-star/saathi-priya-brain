'use strict';
function requireAppScope(scope) {
  if (typeof scope !== 'string' || !/^[a-z][a-z0-9:_-]{1,80}$/.test(scope)) throw new Error('Invalid required scope.');
  return function appScopeMiddleware(req, res, next) {
    res.set('Cache-Control', 'no-store');
    const identity = req.appIdentity;
    if (!identity || identity.authenticated !== true || !Array.isArray(identity.scopes) || !identity.scopes.includes(scope)) {
      return res.status(403).json({ success: false, message: 'Is app ko is action ki permission nahi hai.' });
    }
    return next();
  };
}
module.exports = requireAppScope;
