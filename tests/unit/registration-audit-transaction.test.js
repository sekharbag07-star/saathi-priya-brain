'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'saathi-registration-audit-'));
process.env.SAATHI_DB_PATH = path.join(temporaryDirectory, 'registration.sqlite');
process.env.SAATHI_AUDIT_LOG_PATH = path.join(temporaryDirectory, 'audit.log');

const { db, closeDatabase } = require('../../src/storage/database');
const registration = require('../../src/modules/app_registration');
const audit = require('../../src/security/security_audit_log');

function createMalikSession() {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  db.prepare('INSERT INTO malik_sessions(session_id, token_hash, created_at, expires_at) VALUES(?,?,?,?)')
    .run(crypto.randomUUID(), tokenHash, new Date().toISOString(), new Date(Date.now() + 60000).toISOString());
  return token;
}

test('registration review and its SQLite audit event commit atomically', () => {
  const request = registration.createRegistrationRequest({
    appId: `audit_app_${crypto.randomUUID().replace(/-/g, '')}`,
    appName: 'Audit Transaction Fixture',
    requestedPermissions: ['read:tasks']
  });

  registration.reviewRegistrationRequest(request.requestId, 'approved', createMalikSession());

  const state = db.prepare('SELECT status FROM registration_requests WHERE request_id=?').get(request.requestId);
  const event = db.prepare(`SELECT event_name, reason FROM security_events
    WHERE event_name='app_registration_approved' ORDER BY recorded_at DESC LIMIT 1`).get();
  assert.equal(state.status, 'approved');
  assert.equal(event.event_name, 'app_registration_approved');
  assert.equal(event.reason, 'malik_session_verified');
  assert.match(fs.readFileSync(process.env.SAATHI_AUDIT_LOG_PATH, 'utf8'), /app_registration_approved/);
});

test('registration decision rolls back when its authoritative audit insert fails', () => {
  const request = registration.createRegistrationRequest({
    appId: `audit_fail_${crypto.randomUUID().replace(/-/g, '')}`,
    appName: 'Audit Failure Fixture',
    requestedPermissions: ['read:tasks']
  });

  const originalRecorder = audit.recordSecurityEventInTransaction;
  audit.recordSecurityEventInTransaction = () => { throw new Error('isolated audit insert failure'); };
  try {
    assert.throws(() => registration.reviewRegistrationRequest(
      request.requestId,
      'approved',
      createMalikSession()
    ), /isolated audit insert failure/);
  } finally {
    audit.recordSecurityEventInTransaction = originalRecorder;
  }

  const state = db.prepare('SELECT status FROM registration_requests WHERE request_id=?').get(request.requestId);
  const registeredApp = db.prepare('SELECT id FROM registered_apps WHERE id=?').get(request.appId);
  assert.equal(state.status, 'pending');
  assert.equal(registeredApp, undefined);
});

test.after(() => {
  closeDatabase();
  fs.rmSync(temporaryDirectory, { recursive: true, force: true });
});
