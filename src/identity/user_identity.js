'use strict';
function fromMalikSession(req) {
  const session = req && req.malikSession;
  if (!session || session.status !== 'active' || typeof session.sessionId !== 'string') return { authenticated: false, userId: null };
  return { authenticated: true, userId: 'Malik', sessionId: session.sessionId, expiresAt: session.expiresAt };
}
module.exports = { fromMalikSession };
