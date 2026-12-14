'use strict';
const MALIK_SESSION_HEADER = 'x-malik-session';
const sessionStore = require('./malik_session_store');
function getMalikSessionToken(req) {
  const token = req && req.headers && req.headers[MALIK_SESSION_HEADER];
  return typeof token === 'string' && token.trim() ? token.trim() : null;
}
function verifyMalikSession(req) {
  const token = getMalikSessionToken(req);
  if (!token) return { authenticated: false, message: 'Malik authentication required hai.' };
  return sessionStore.verifyMalikSession(token);
}
module.exports = { getMalikSessionToken, verifyMalikSession };
