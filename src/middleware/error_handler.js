'use strict';
function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  res.set('Cache-Control', 'no-store');
  const status = Number.isInteger(err && err.status) && err.status >= 400 && err.status <= 599 ? err.status : 500;
  const message = status >= 500 ? 'Server mein internal error aaya hai.' : (err.message || 'Request process nahi ho saki.');
  if (status >= 500) process.stderr.write(`[request-error] ${status}\n`);
  return res.status(status).json({ success: false, message });
}
module.exports = errorHandler;
