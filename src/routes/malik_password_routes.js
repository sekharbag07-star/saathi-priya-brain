'use strict';
const express = require('express');
const fs = require('fs');
const path = require('path');
const defaultSessionMiddleware = require('../security/malik_session_middleware');
const defaultCredentials = require('../security/malik_credentials');
const defaultPasswordService = require('../security/malik_password');
const defaultSessions = require('../security/malik_session_store');
const defaultAudit = require('../security/security_audit_log');
const { requireJsonObject, validateAllowedKeys } = require('../middleware/request_validation');

function writePasswordChangeAudit(audit) {
  try {
    audit.recordSecurityEvent('malik_password_change_success', { reason: 'credential_updated' });
  } catch (error) {
    console.error('Security audit log write failed.');
  }
}

function replaceHashInEnv(hash, envPath, processEnv) {
  if (!fs.existsSync(envPath)) throw new Error('.env file project folder mein nahi mili.');
  const original = fs.readFileSync(envPath, 'utf8');
  const lines = original.split(/\r?\n/);
  let found = false;
  const updated = lines.map(line => {
    if (/^\s*MALIK_PASSWORD_HASH\s*=/.test(line)) {
      if (found) return null;
      found = true;
      return `MALIK_PASSWORD_HASH=${hash}`;
    }
    return line;
  }).filter(line => line !== null);
  if (!found) updated.push(`MALIK_PASSWORD_HASH=${hash}`);
  const temp = `${envPath}.tmp`;
  const backup = `${envPath}.replace-backup`;
  fs.writeFileSync(temp, updated.join('\n'), { encoding: 'utf8', mode: 0o600, flag: 'wx' });
  try {
    fs.renameSync(envPath, backup);
    fs.renameSync(temp, envPath);
    fs.rmSync(backup, { force: true });
  } catch (error) {
    if (!fs.existsSync(envPath) && fs.existsSync(backup)) fs.renameSync(backup, envPath);
    fs.rmSync(temp, { force: true });
    throw error;
  }
  if (process.platform !== 'win32') fs.chmodSync(envPath, 0o600);
  processEnv.MALIK_PASSWORD_HASH = hash;
}

function createMalikPasswordRouter(options = {}) {
  const router = express.Router();
  const sessionMiddleware = options.sessionMiddleware || defaultSessionMiddleware;
  const credentials = options.credentials || defaultCredentials;
  const passwordService = options.passwordService || defaultPasswordService;
  const sessions = options.sessions || defaultSessions;
  const audit = options.audit || defaultAudit;
  const envPath = options.envPath || path.resolve(__dirname, '../../.env');
  const processEnv = options.processEnv || process.env;

  router.post('/password/change', sessionMiddleware, requireJsonObject, validateAllowedKeys(['currentPassword', 'newPassword', 'confirmPassword']), async (req, res) => {
    res.set('Cache-Control', 'no-store');
    try {
      const { currentPassword, newPassword, confirmPassword } = req.body || {};
      if (typeof currentPassword !== 'string' || typeof newPassword !== 'string' || newPassword !== confirmPassword) {
        return res.status(400).json({ success: false, message: 'Current password aur matching new password/confirmation required hai.' });
      }
      const oldHash = credentials.getMalikPasswordHash();
      if (!oldHash || !(await passwordService.verifyPassword(currentPassword, oldHash))) {
        return res.status(401).json({ success: false, message: 'Current password incorrect hai.' });
      }
      const newHash = await passwordService.hashPassword(newPassword);
      replaceHashInEnv(newHash, envPath, processEnv);
      try {
        sessions.revokeAllMalikSessions();
      } catch (revokeError) {
        // Do not leave the credential changed if session revocation failed.
        replaceHashInEnv(oldHash, envPath, processEnv);
        throw revokeError;
      }
      writePasswordChangeAudit(audit);
      return res.status(200).json({ success: true, message: 'Malik password update ho gaya. Security ke liye sab sessions logout kar diye gaye; dobara login karein.' });
    } catch (error) {
      if (error && error.message === 'Current password incorrect hai.') return res.status(401).json({ success: false, message: 'Current password incorrect hai.' });
      if (error && /Password 12 se 128|Password mein uppercase|matching new password/.test(error.message)) return res.status(400).json({ success: false, message: error.message });
      return res.status(500).json({ success: false, message: 'Password update process complete nahi ho saka. Server configuration check karein.' });
    }
  });
  return router;
}

const router = createMalikPasswordRouter();
router.createMalikPasswordRouter = createMalikPasswordRouter;
module.exports = router;
