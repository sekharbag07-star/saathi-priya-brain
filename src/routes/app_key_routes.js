'use strict';
const express = require('express');
const router = express.Router();
const malikSessionMiddleware = require('../security/malik_session_middleware');
const credentials = require('../identity/app_credentials');
const audit = require('../security/security_audit_log');
const { requireJsonObject, validateAllowedKeys } = require('../middleware/request_validation');

router.post('/apps/:appId/keys', malikSessionMiddleware, requireJsonObject, validateAllowedKeys(['scopes', 'ttlDays']), (req, res, next) => {
  try {
    const issued = credentials.issueAppKey(req.params.appId, req.body && req.body.scopes, { ttlDays: req.body && req.body.ttlDays });
    try { audit.recordSecurityEvent('app_api_key_issued', { reason: 'malik_session_verified' }); }
    catch (auditError) { credentials.revokeAppKey(issued.credentialId, req.params.appId); throw auditError; }
    res.set('Cache-Control', 'no-store');
    return res.status(201).json({ success: true, credential: issued, message: 'API key sirf ek baar dikhayi jayegi. Ise secure jagah save karein.' });
  } catch (error) { return next(error); }
});
router.post('/apps/:appId/keys/:credentialId/rotate', malikSessionMiddleware, requireJsonObject, validateAllowedKeys(['scopes', 'ttlDays']), (req, res, next) => {
  let rotated;
  try {
    rotated = credentials.rotateAppKey(req.params.credentialId, req.params.appId, {
      scopes: req.body && req.body.scopes,
      ttlDays: req.body && req.body.ttlDays
    });
    audit.recordSecurityEvent('app_api_key_rotated', { reason: 'malik_session_verified' });
    res.set('Cache-Control', 'no-store');
    return res.status(201).json({ success: true, credential: rotated, message: 'Rotated API key sirf ek baar dikhayi jayegi.' });
  } catch (error) {
    if (rotated) {
      try { credentials.rollbackAppKeyRotation(req.params.credentialId, rotated.credentialId, req.params.appId); }
      catch (rollbackError) { return next(rollbackError); }
    }
    return next(error);
  }
});
router.get('/apps/:appId/keys', malikSessionMiddleware, (req, res) => {
  res.set('Cache-Control', 'no-store');
  return res.json({ success: true, credentials: credentials.listAppKeys(req.params.appId) });
});
router.delete('/apps/:appId/keys/:credentialId', malikSessionMiddleware, (req, res) => {
  const revoked = credentials.revokeAppKey(req.params.credentialId, req.params.appId);
  if (revoked) audit.recordSecurityEvent('app_api_key_revoked', { reason: 'malik_session_verified' });
  return res.status(revoked ? 200 : 404).json({ success: revoked, revoked });
});
module.exports = router;
