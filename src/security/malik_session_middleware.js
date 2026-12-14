
/*
SAATHI PRIYA - MALIK SESSION MIDDLEWARE

Uddeshya:
1. Request se Malik session token lena.
2. SQLite-backed Session Store se token verify karna.
3. Invalid ya missing session par request rokna.
4. Valid session par hi next middleware ko allow karna.

Security:
- Raw session token database mein store nahi hota.
- Session token ka SHA-256 hash verify hota hai.
- Malik session middleware registration aur session-protected API routes mein connected hai.

IMPORTANT:
Real Malik identity verification ya MFA abhi implemented nahi hai.
Password-based session verification identity proof ka replacement nahi hai.
*/

const malikSessionStore = require('./malik_session_store');
const { recordVerifiedMalikSession } = require('./authentication_provenance');

function malikSessionMiddleware(req, res, next) {
  res.set('Cache-Control', 'no-store');
  if ('malikSession' in req) {
    return res.status(401).json({
      success: false,
      message: 'Invalid authentication state.'
    });
  }
  const token = req.headers['x-malik-session'];

  if (typeof token !== 'string' || !token.trim()) {
    return res.status(401).json({
      success: false,
      message: 'Malik authentication required hai.'
    });
  }

  const verification =
    malikSessionStore.verifyMalikSession(token.trim());

  if (!verification.authenticated) {
    return res.status(401).json({
      success: false,
      message: verification.message
    });
  }

  if (!recordVerifiedMalikSession(req, verification.session)) {
    return res.status(401).json({
      success: false,
      message: 'Invalid authentication state.'
    });
  }

  return next();
}

module.exports = malikSessionMiddleware;
