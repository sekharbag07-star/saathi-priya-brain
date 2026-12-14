'use strict';
const express = require('express');
const router = express.Router();
const session = require('../security/malik_session_middleware');
const { requireAuthorization } = require('../security/authorization_decision');
const requireAppScope = require('../middleware/require_app_scope');
const { requireJsonObject, validateAllowedKeys } = require('../middleware/request_validation');
const memory = require('../memory/memory_service');
const audit = require('../security/security_audit_log');
const USER_ID = 'Malik';

router.get('/memory', requireAppScope('read:profile'), session, requireAuthorization('memory.read', 'memory'), (req, res) => {
  return res.status(200).json({ success: true, memories: memory.listMemories(USER_ID) });
});
router.post('/memory', requireAppScope('write:profile'), session, requireAuthorization('memory.write', 'memory'), requireJsonObject, validateAllowedKeys(['category', 'content', 'consent', 'ttlDays']), (req, res, next) => {
  try {
    audit.recordSecurityEvent('memory_write_authorized', { reason: 'malik_session_verified' });
    const saved = memory.saveMemory({ userId: USER_ID, category: req.body.category, content: req.body.content, consent: req.body.consent, ttlDays: req.body.ttlDays === undefined ? 180 : req.body.ttlDays });
    res.set('Cache-Control', 'no-store');
    return res.status(201).json({ success: true, memory: saved });
  } catch (error) { return next(error); }
});
router.delete('/memory/:memoryId', requireAppScope('write:profile'), session, requireAuthorization('memory.delete', req => req.params && req.params.memoryId), (req, res) => {
  audit.recordSecurityEvent('memory_delete_authorized', { reason: 'malik_session_verified' });
  const deleted = memory.deleteMemory(USER_ID, req.params.memoryId);
  return res.status(deleted ? 200 : 404).json({ success: deleted, deleted });
});
router.delete('/memory', requireAppScope('write:profile'), session, requireAuthorization('memory.clear', 'memory'), requireJsonObject, validateAllowedKeys(['confirm']), (req, res) => {
  if (req.body.confirm !== true) return res.status(400).json({ success: false, message: 'All memory delete karne ke liye confirm=true required hai.' });
  audit.recordSecurityEvent('memory_clear_authorized', { reason: 'malik_session_verified' });
  const deletedCount = memory.clearUserMemories(USER_ID, true);
  return res.status(200).json({ success: true, deletedCount });
});
module.exports = router;
