'use strict';
const crypto = require('crypto');
const { db } = require('../storage/database');
const securityAuditLog = require('./security_audit_log');

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

function getClientKey(req) {
  // req.ip is trusted only according to Express proxy configuration; raw forwarded headers are ignored.
  const ip = typeof req.ip === 'string' ? req.ip : 'unknown';
  return crypto.createHash('sha256').update(ip).digest('hex');
}
function malikLoginLimiter(req, res, next) {
  const now = Date.now();
  const key = getClientKey(req);
  db.prepare('DELETE FROM security_rate_limits WHERE expires_at <= ?').run(now);
  db.prepare(`INSERT INTO security_rate_limits(bucket_key,window_started_at,attempt_count,expires_at)
    VALUES(?,?,1,?)
    ON CONFLICT(bucket_key) DO UPDATE SET
      window_started_at=CASE WHEN security_rate_limits.window_started_at <= ? THEN excluded.window_started_at ELSE security_rate_limits.window_started_at END,
      attempt_count=CASE WHEN security_rate_limits.window_started_at <= ? THEN 1 ELSE security_rate_limits.attempt_count + 1 END,
      expires_at=CASE WHEN security_rate_limits.window_started_at <= ? THEN excluded.expires_at ELSE security_rate_limits.expires_at END`)
    .run(key, now, now + WINDOW_MS, now - WINDOW_MS, now - WINDOW_MS, now - WINDOW_MS);
  const bucket = db.prepare('SELECT attempt_count, expires_at FROM security_rate_limits WHERE bucket_key=?').get(key);
  res.set('Cache-Control', 'no-store');
  if (bucket.attempt_count > MAX_ATTEMPTS) {
    try { securityAuditLog.recordSecurityEvent('malik_login_rate_limited', { reason: 'rate_limit_exceeded' }); } catch { /* do not leak audit internals */ }
    res.set('Retry-After', String(Math.max(1, Math.ceil((bucket.expires_at - now) / 1000))));
    return res.status(429).json({ success: false, authenticated: false, message: 'Bahut zyada login attempts hue hain. Kripya 15 minute baad dobara koshish karein.' });
  }
  req.loginRateLimit = { remaining: Math.max(0, MAX_ATTEMPTS - bucket.attempt_count) };
  return next();
}
module.exports = malikLoginLimiter;
module.exports.getClientKey = getClientKey;
