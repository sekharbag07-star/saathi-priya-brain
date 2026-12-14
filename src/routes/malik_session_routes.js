
/*
SAATHI PRIYA — MALIK SESSION VERIFICATION API

Uddeshya:
1. Malik ke current session ko verify karna.
2. Valid session ki basic details dena.
3. Missing, invalid ya expired session ko reject karna.

API:
GET /api/malik/session

Security:
- Valid x-malik-session header zaroori hai.
- Session token response mein wapas nahi bheja jayega.
*/

const express = require('express');

const router = express.Router();

const malikSessionMiddleware =
  require('../security/malik_session_middleware');

// Malik Session Verification API
router.get('/session', malikSessionMiddleware, (req, res) => {

  // Sensitive response ko cache hone se rokna
  res.set('Cache-Control', 'no-store');

  // Verified session ki basic details
  return res.status(200).json({
    success: true,
    authenticated: true,
    message: 'Malik session valid hai.',
    session: {
      sessionId: req.malikSession.sessionId,
      createdAt: req.malikSession.createdAt,
      expiresAt: req.malikSession.expiresAt,
      status: req.malikSession.status
    }
  });
});

module.exports = router;
