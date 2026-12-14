
/*
SAATHI PRIYA - MALIK LOGOUT API

Security:
- Session token audit log mein save nahi hoga.
- Successful logout record hoga.
*/

const express = require('express');
const router = express.Router();

const malikSessionMiddleware =
  require('../security/malik_session_middleware');

const malikSessionStore =
  require('../security/malik_session_store');

const securityAuditLog =
  require('../security/security_audit_log');

// Audit log failure se logout process crash nahi hona chahiye
function writeAuditLog(eventName, reason) {
  try {
    securityAuditLog.recordSecurityEvent(eventName, { reason });
  } catch (error) {
    console.error('Security audit log write failed.');
  }
}

router.post(
  '/logout',
  malikSessionMiddleware,
  (req, res) => {
    res.set('Cache-Control', 'no-store');

    const token = req.headers['x-malik-session'];

    const revoked =
      malikSessionStore.revokeMalikSession(token.trim());

    if (!revoked) {
      writeAuditLog(
        'malik_logout_failure',
        'session_revocation_failed'
      );

      return res.status(401).json({
        success: false,
        authenticated: false,
        message: 'Malik session logout nahi ho saka.'
      });
    }

    writeAuditLog(
      'malik_logout_success',
      'session_revoked'
    );

    return res.status(200).json({
      success: true,
      authenticated: false,
      message: 'Malik logout successful hai.'
    });
  }
);

module.exports = router;
