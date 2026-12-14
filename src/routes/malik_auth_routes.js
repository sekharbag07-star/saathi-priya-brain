
/*
SAATHI PRIYA - MALIK LOGIN API

Security:
- Password log nahi hoga.
- Session token log nahi hoga.
- Login success/failure audit log mein record hoga.
*/

const express = require('express');
const router = express.Router();

const malikSessionStore =
  require('../security/malik_session_store');

const malikLoginLimiter =
  require('../security/malik_login_limiter');

const securityAuditLog =
  require('../security/security_audit_log');
const { requireJsonObject, validateAllowedKeys } = require('../middleware/request_validation');

// Audit log ki problem se login process crash nahi hona chahiye
function writeAuditLog(eventName, reason) {
  try {
    securityAuditLog.recordSecurityEvent(eventName, { reason });
  } catch (error) {
    console.error('Security audit log write failed.');
  }
}

router.post('/login', malikLoginLimiter, requireJsonObject, validateAllowedKeys(['password']), async (req, res) => {
  res.set('Cache-Control', 'no-store');

  try {
    if (
      !req.body ||
      typeof req.body.password !== 'string' ||
      req.body.password.length === 0
    ) {
      writeAuditLog(
        'malik_login_failure',
        'missing_password'
      );

      return res.status(400).json({
        success: false,
        authenticated: false,
        message: 'Malik password required hai.'
      });
    }

    const password = req.body.password;
    if (password.length > 128) return res.status(400).json({ success: false, authenticated: false, message: 'Password maximum 128 characters ka ho sakta hai.' });

    const session =
      await malikSessionStore.createMalikSession(password);

    writeAuditLog(
      'malik_login_success',
      'password_verified'
    );

    return res.status(200).json({
      success: true,
      authenticated: true,
      message: 'Malik login successful hai.',
      session: {
        token: session.token,
        sessionId: session.sessionId,
        createdAt: session.createdAt,
        expiresAt: session.expiresAt,
        status: session.status
      }
    });

  } catch (error) {

    if (error.message === 'Malik password incorrect hai.') {
      writeAuditLog(
        'malik_login_failure',
        'incorrect_password'
      );

      return res.status(401).json({
        success: false,
        authenticated: false,
        message: 'Malik password incorrect hai.'
      });
    }

    if (
      error.message ===
      'Malik password configuration available nahi hai.'
    ) {
      writeAuditLog(
        'malik_login_failure',
        'credential_configuration_unavailable'
      );

      return res.status(503).json({
        success: false,
        authenticated: false,
        message: 'Malik login configuration available nahi hai.'
      });
    }

    writeAuditLog(
      'malik_login_failure',
      'internal_error'
    );

    return res.status(500).json({
      success: false,
      authenticated: false,
      message: 'Malik login process mein internal error aaya.'
    });
  }
});

module.exports = router;
