'use strict';
function requireJsonObject(req, res, next) {
  res.set('Cache-Control', 'no-store');
  if (!req.is('application/json') || !req.body || typeof req.body !== 'object' || Array.isArray(req.body)) return res.status(400).json({ success: false, message: 'JSON object request body required hai.' });
  return next();
}
function validateAllowedKeys(allowedKeys) {
  if (!Array.isArray(allowedKeys) || !allowedKeys.every(x => typeof x === 'string')) throw new Error('allowedKeys must be an array of strings.');
  const allowed = new Set(allowedKeys);
  return function (req, res, next) {
    res.set('Cache-Control', 'no-store');
    const unknown = Object.keys(req.body || {}).filter(key => !allowed.has(key));
    if (unknown.length) return res.status(400).json({ success: false, message: 'Request mein unsupported fields hain.' });
    return next();
  };
}
module.exports = { requireJsonObject, validateAllowedKeys };
