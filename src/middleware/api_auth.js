
/*
SAATHI PRIYA — API AUTHENTICATION MIDDLEWARE

Uddeshya:
1. API request ki identity check karna.
2. Authorized API key ko hi access dena.
3. Galat ya missing key par request rokna.
4. Secret key ko code mein hardcode nahi karna.

Security:
API key .env file mein rakhi jayegi.
Health API ko alag se public rakha ja sakta hai.

Note:
Per-app scoped credentials primary hain. Legacy BRAIN_API_KEY fallback sirf explicit migration opt-in par chalega. Default: disabled.
*/

// Secure comparison ke liye crypto module load karna
const crypto = require('crypto');
const appCredentials = require('../identity/app_credentials');
const { recordVerifiedAppIdentity } = require('../security/authentication_provenance');

// API authentication middleware
function apiAuth(req, res, next) {
  res.set('Cache-Control', 'no-store');

  // An identity placed on the request before this middleware is ambiguous.
  if ('appIdentity' in req) {
    return res.status(401).json({ success: false, message: 'Invalid authentication state.' });
  }

  // Server ki private API key environment se lena
  const SECRET_API_KEY = process.env.BRAIN_API_KEY;

  // Request ke Authorization header ko lena
  const authHeader = req.headers.authorization;

  // Header missing ho toh access rokna
  if (!authHeader) {
    return res.status(401).json({
      success: false,
      message: 'API authorization required hai.'
    });
  }

  // Bearer token format check karna
  const parts = authHeader.trim().split(/\s+/);

  if (
    parts.length !== 2 ||
    parts[0].toLowerCase() !== 'bearer' ||
    !parts[1]
  ) {
    return res.status(401).json({
      success: false,
      message: 'Authorization format sahi nahi hai.'
    });
  }

  // User ki bheji hui API key lena
  const providedKey = parts[1];

  // Pehle scoped per-app credential verify karna.
  const appIdentity = appCredentials.verifyAppKey(providedKey);
  if (appIdentity && appIdentity.authenticated === true) {
    if (!recordVerifiedAppIdentity(req, { ...appIdentity, legacy: false })) {
      return res.status(401).json({ success: false, message: 'Invalid authentication state.' });
    }
    return next();
  }

  // Legacy shared key is deny-by-default. Enable only during a controlled
  // migration by setting BRAIN_ALLOW_LEGACY_SHARED_KEY=true, then remove it.
  if (process.env.BRAIN_ALLOW_LEGACY_SHARED_KEY !== 'true' || !SECRET_API_KEY) {
    return res.status(401).json({ success: false, message: 'Invalid API key. Access denied.' });
  }
  const expectedBuffer = Buffer.from(SECRET_API_KEY, 'utf8');
  const providedBuffer = Buffer.from(providedKey, 'utf8');
  const isAuthorized = expectedBuffer.length === providedBuffer.length &&
    crypto.timingSafeEqual(expectedBuffer, providedBuffer);

  if (!isAuthorized) {
    return res.status(401).json({ success: false, message: 'Invalid API key. Access denied.' });
  }
  const legacyIdentity = { authenticated: true, appId: 'legacy_shared_key', scopes: ['read:status', 'read:brain', 'brain:request', 'registration:request'], legacy: true };
  if (!recordVerifiedAppIdentity(req, legacyIdentity)) {
    return res.status(401).json({ success: false, message: 'Invalid authentication state.' });
  }
  return next();
}

// Middleware ko doosri files ke liye export karna
module.exports = apiAuth;
