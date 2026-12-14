'use strict';
const crypto = require('crypto');
const { db } = require('../storage/database');
function createPersistentRateLimiter({ name, windowMs = 60000, limit = 60, keyGenerator } = {}) {
  if (typeof name !== 'string' || !/^[a-z0-9_-]{2,40}$/.test(name) || !Number.isInteger(windowMs) || windowMs < 1000 || !Number.isInteger(limit) || limit < 1) throw new Error('Invalid rate limiter configuration.');
  const getKey = typeof keyGenerator === 'function' ? keyGenerator : req => req.ip || 'unknown';
  return function persistentRateLimit(req, res, next) {
    const now = Date.now();
    const raw = String(getKey(req)).slice(0, 200);
    const bucketKey = `${name}:${crypto.createHash('sha256').update(raw).digest('hex')}`;
    db.prepare('DELETE FROM security_rate_limits WHERE expires_at <= ?').run(now);
    db.prepare(`INSERT INTO security_rate_limits(bucket_key,window_started_at,attempt_count,expires_at) VALUES(?,?,1,?)
      ON CONFLICT(bucket_key) DO UPDATE SET window_started_at=CASE WHEN security_rate_limits.window_started_at <= ? THEN excluded.window_started_at ELSE security_rate_limits.window_started_at END,
      attempt_count=CASE WHEN security_rate_limits.window_started_at <= ? THEN 1 ELSE security_rate_limits.attempt_count+1 END,
      expires_at=CASE WHEN security_rate_limits.window_started_at <= ? THEN excluded.expires_at ELSE security_rate_limits.expires_at END`)
      .run(bucketKey, now, now + windowMs, now - windowMs, now - windowMs, now - windowMs);
    const row = db.prepare('SELECT attempt_count,expires_at FROM security_rate_limits WHERE bucket_key=?').get(bucketKey);
    res.set('Cache-Control', 'no-store');
    if (row.attempt_count > limit) { res.set('Retry-After', String(Math.max(1, Math.ceil((row.expires_at - now) / 1000)))); return res.status(429).json({ success: false, message: 'Request limit exceed ho gayi. Thodi der baad try karein.' }); }
    return next();
  };
}
module.exports = { createPersistentRateLimiter };
