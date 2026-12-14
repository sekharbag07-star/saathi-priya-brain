
/*
SAATHI PRIYA - SECURITY AUDIT LOG

Purpose:
1. Important security events ka record rakhna.
2. Malik login success/failure record karna.
3. Malik logout events record karna.
4. Rate limit events record karna.
5. App registration approval/rejection record karna.

Security:
- Password store nahi hoga.
- Session token store nahi hoga.
- API key store nahi hogi.
- App ID ya private app details store nahi hongi.
- Har event ke liye sirf approved reason accept hoga.
*/

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { db } = require('../storage/database');

const LOG_DIRECTORY = path.join(__dirname, '../../logs');

const LOG_FILE = process.env.SAATHI_AUDIT_LOG_PATH
  ? path.resolve(process.env.SAATHI_AUDIT_LOG_PATH)
  : path.join(LOG_DIRECTORY, 'security-audit.log');
const ACTIVE_LOG_DIRECTORY = path.dirname(LOG_FILE);
const MAX_LOG_BYTES = 5 * 1024 * 1024;
const ROTATION_COUNT = 5;
const pendingSupplementalRecords = new WeakSet();

if (!fs.existsSync(ACTIVE_LOG_DIRECTORY)) {
  fs.mkdirSync(ACTIVE_LOG_DIRECTORY, { recursive: true, mode: 0o700 });
}
if (process.platform !== 'win32') {
  try { fs.chmodSync(ACTIVE_LOG_DIRECTORY, 0o700); } catch { /* host ACLs are an operations task */ }
}

const ALLOWED_EVENT_REASONS = {
  malik_login_success: [
    'password_verified'
  ],

  malik_login_failure: [
    'missing_password',
    'incorrect_password',
    'credential_configuration_unavailable',
    'internal_error'
  ],

  malik_logout_success: [
    'session_revoked'
  ],

  malik_logout_failure: [
    'session_revocation_failed'
  ],

  malik_login_rate_limited: [
    'rate_limit_exceeded'
  ],

  malik_password_change_success: [
    'credential_updated'
  ],

  app_registration_approved: [
    'malik_session_verified'
  ],

  app_registration_rejected: [
    'malik_session_verified'
  ],

  app_api_key_issued: ['malik_session_verified'],
  app_api_key_rotated: ['malik_session_verified'],
  app_api_key_revoked: ['malik_session_verified'],
  demo_task_write_authorized: ['malik_session_verified'],
  memory_write_authorized: ['malik_session_verified'],
  memory_delete_authorized: ['malik_session_verified'],
  memory_clear_authorized: ['malik_session_verified']
};

function createSafeSecurityEvent(eventName, details = {}) {
  const allowedReasons = ALLOWED_EVENT_REASONS[eventName];

  if (!allowedReasons) {
    throw new Error('Invalid security audit event.');
  }

  const reason =
    details && typeof details.reason === 'string'
      ? details.reason
      : '';

  if (!allowedReasons.includes(reason)) {
    throw new Error('Invalid security audit reason.');
  }

  return {
    eventId: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    event: eventName,
    details: { reason }
  };
}

function insertSecurityEvent(safeRecord) {
  db.prepare('INSERT INTO security_events(event_id, recorded_at, event_name, reason) VALUES(?,?,?,?)')
    .run(safeRecord.eventId, safeRecord.timestamp, safeRecord.event, safeRecord.details.reason);
}

function writeSupplementalLog(safeRecord) {
  const logLine = JSON.stringify(safeRecord) + '\n';
  try {
    if (fs.existsSync(LOG_FILE) && fs.statSync(LOG_FILE).size + Buffer.byteLength(logLine) > MAX_LOG_BYTES) {
      for (let index = ROTATION_COUNT - 1; index >= 1; index--) {
        const from = `${LOG_FILE}.${index}`;
        const to = `${LOG_FILE}.${index + 1}`;
        if (fs.existsSync(from)) {
          if (index + 1 > ROTATION_COUNT) fs.rmSync(from, { force: true });
          else {
            if (fs.existsSync(to)) fs.rmSync(to, { force: true });
            fs.renameSync(from, to);
          }
        }
      }
      if (fs.existsSync(LOG_FILE)) fs.renameSync(LOG_FILE, `${LOG_FILE}.1`);
    }
    fs.appendFileSync(LOG_FILE, logLine, { encoding: 'utf8', mode: 0o600 });
    if (process.platform !== 'win32') fs.chmodSync(LOG_FILE, 0o600);
  } catch (error) {
    // The committed SQLite event remains authoritative if the supplemental file is unavailable.
    console.error('Supplemental security audit log write failed; SQLite event retained.');
  }
}

/**
 * Records an allowlisted security event within a caller-owned SQLite transaction.
 * The caller must roll back its transaction if this insert throws. The caller
 * should use this only when the event must commit atomically with its business change.
 * Filesystem logging is omitted here because it cannot participate in SQLite rollback.
 * @param {string} eventName Approved security-event name.
 * @param {{reason?: string}} details Allowlisted, non-secret event details.
 * @returns {object} Safe event record committed with the caller's transaction.
 */
function recordSecurityEventInTransaction(eventName, details = {}) {
  const safeRecord = createSafeSecurityEvent(eventName, details);
  insertSecurityEvent(safeRecord);
  pendingSupplementalRecords.add(safeRecord);
  return safeRecord;
}

/**
 * Writes the supplemental file copy of a record returned from
 * recordSecurityEventInTransaction after its caller commits the transaction.
 * @param {object} safeRecord Record created by this module in the current process.
 */
function writeCommittedSupplementalEvent(safeRecord) {
  if (!safeRecord || typeof safeRecord !== 'object' || !pendingSupplementalRecords.has(safeRecord)) {
    throw new Error('Committed security event record required.');
  }
  pendingSupplementalRecords.delete(safeRecord);
  writeSupplementalLog(safeRecord);
}

function recordSecurityEvent(eventName, details = {}) {
  const safeRecord = createSafeSecurityEvent(eventName, details);

  // Commit the minimal allowlisted event before attempting supplemental file logging.
  db.exec('BEGIN IMMEDIATE');
  try {
    insertSecurityEvent(safeRecord);
    db.exec('COMMIT');
  } catch (error) {
    try { db.exec('ROLLBACK'); } catch { /* Preserve the primary SQLite failure. */ }
    throw new Error('Authoritative security event write failed.');
  }

  writeSupplementalLog(safeRecord);
}

module.exports = {
  recordSecurityEvent,
  recordSecurityEventInTransaction,
  writeCommittedSupplementalEvent
};
