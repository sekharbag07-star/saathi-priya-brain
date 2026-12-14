'use strict';
const express = require('express');
const router = express.Router();
const brainCore = require('../modules/brain_core');
const { createBrainOrchestrator } = require('../brain/brain_orchestrator');
const requireAppScope = require('../middleware/require_app_scope');
const { requireJsonObject, validateAllowedKeys } = require('../middleware/request_validation');
const malikSessionMiddleware = require('../security/malik_session_middleware');
const orchestrator = createBrainOrchestrator();

router.get('/brain', requireAppScope('read:brain'), (req, res) => res.status(200).json({ success: true, brain: brainCore.getBrainInfo() }));

// Planning/response endpoint only. It deliberately does not execute tools.
router.post('/brain/request', requireAppScope('brain:request'), malikSessionMiddleware, requireJsonObject, validateAllowedKeys(['message', 'useAI', 'aiConsent', 'memoryConsent']), async (req, res, next) => {
  try {
    if (typeof req.body.message !== 'string' || !req.body.message.trim() || req.body.message.length > 5000) return res.status(400).json({ success: false, message: 'message 1..5000 characters ka hona chahiye.' });
    if (req.body.useAI !== undefined && typeof req.body.useAI !== 'boolean') return res.status(400).json({ success: false, message: 'useAI boolean hona chahiye.' });
    if (req.body.aiConsent !== undefined && typeof req.body.aiConsent !== 'boolean') return res.status(400).json({ success: false, message: 'aiConsent boolean hona chahiye.' });
    if (req.body.memoryConsent !== undefined && typeof req.body.memoryConsent !== 'boolean') return res.status(400).json({ success: false, message: 'memoryConsent boolean hona chahiye.' });
    if (req.body.useAI === true && req.body.aiConsent !== true) return res.status(400).json({ success: false, message: 'External AI processing ke liye aiConsent=true required hai.' });
    const result = await orchestrator.handle({ message: req.body.message, useAI: req.body.useAI === true, aiConsent: req.body.aiConsent === true }, { appId: req.appIdentity && req.appIdentity.appId || null, userId: req.malikSession ? 'Malik' : null });
    res.set('Cache-Control', 'no-store');
    return res.status(200).json(result);
  } catch (error) { return next(error); }
});
module.exports = router;
