'use strict';
function createHttpsEnforcement(nodeEnv = process.env.NODE_ENV || 'development') {
  return function enforceHttps(req, res, next) {
    if (nodeEnv === 'production' && req.secure !== true) return res.status(400).json({ success: false, message: 'HTTPS connection required.' });
    return next();
  };
}
module.exports = { createHttpsEnforcement };
