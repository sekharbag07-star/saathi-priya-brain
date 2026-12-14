'use strict';
const crypto = require('crypto');
function createTokenService(secret = process.env.IDENTITY_TOKEN_SECRET) {
  if (typeof secret !== 'string' || Buffer.byteLength(secret) < 32) throw new Error('IDENTITY_TOKEN_SECRET must contain at least 32 bytes.');
  function issue(claims, ttlSeconds = 900) {
    if (!claims || typeof claims !== 'object' || Array.isArray(claims) || !Number.isInteger(ttlSeconds) || ttlSeconds < 30 || ttlSeconds > 3600) throw new Error('Invalid token claims or lifetime.');
    const payload = Buffer.from(JSON.stringify({ ...claims, iat: Date.now(), exp: Date.now() + ttlSeconds * 1000 })).toString('base64url');
    const signature = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
    return `${payload}.${signature}`;
  }
  function verify(token) {
    if (typeof token !== 'string' || token.length > 8192) return null;
    const parts = token.split('.'); if (parts.length !== 2) return null;
    const expected = crypto.createHmac('sha256', secret).update(parts[0]).digest();
    let actual; try { actual = Buffer.from(parts[1], 'base64url'); } catch { return null; }
    if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return null;
    let claims; try { claims = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')); } catch { return null; }
    if (!claims || !Number.isFinite(claims.exp) || claims.exp <= Date.now()) return null;
    return claims;
  }
  return Object.freeze({ issue, verify });
}
module.exports = { createTokenService };
