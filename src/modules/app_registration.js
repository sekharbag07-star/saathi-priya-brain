
/*
SAATHI PRIYA - PERSISTENT APP REGISTRATION

Registration requests SQLite mein permanently store hoti hain.
Approval/rejection ke liye active Malik session required hai.
Approval aur app registration ek atomic transaction mein hote hain.
*/

const crypto = require('crypto');

const database = require('../storage/database');
const appRegistry = require('./app_registry');
const malikSessionStore = require('../security/malik_session_store');
const securityAuditLog = require('../security/security_audit_log');
const { validatePermissions } = require('../policy/permission_checker');

const db = database.db;

function clientError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

const REQUEST_STATUS = Object.freeze({
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected'
});

function parseRequest(row) {
  if (!row) return null;

  return {
    requestId: row.request_id,
    appId: row.app_id,
    appName: row.app_name,
    requestedPermissions: JSON.parse(row.requested_permissions_json),
    status: row.status,
    createdAt: row.created_at,
    reviewedAt: row.reviewed_at,
    reviewedBy: row.reviewed_by,
    registeredAppId: row.registered_app_id
  };
}

function createRegistrationRequest(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw clientError('Registration data sahi nahi hai.');
  }

  const { appId, appName, requestedPermissions } = data;

  if (
    typeof appId !== 'string' ||
    appId.length < 3 ||
    appId.length > 50 ||
    !/^[a-zA-Z0-9_-]+$/.test(appId)
  ) {
    throw clientError('App ID sahi format mein nahi hai.');
  }

  if (
    typeof appName !== 'string' ||
    appName.trim().length < 2 ||
    appName.trim().length > 100
  ) {
    throw clientError('App name 2 se 100 characters ka hona chahiye.');
  }

  if (
    !Array.isArray(requestedPermissions) ||
    requestedPermissions.length > 20 ||
    !requestedPermissions.every(permission =>
      typeof permission === 'string' &&
      permission.trim().length > 0 &&
      permission.trim().length <= 50
    )
  ) {
    throw clientError('Requested permissions ki list sahi nahi hai.');
  }

  let safePermissions;
  try { safePermissions = validatePermissions(requestedPermissions.map(permission => permission.trim())); }
  catch { throw clientError('Requested permissions allowlist mein nahi hain.'); }

  const existingRequest = db.prepare(`
    SELECT request_id
    FROM registration_requests
    WHERE app_id = ?
      AND status IN ('pending', 'approved')
    LIMIT 1
  `).get(appId);

  if (existingRequest || appRegistry.getAppById(appId)) {
    throw clientError('Is App ID ki request ya registration pehle se maujood hai.', 409);
  }

  const request = {
    requestId: crypto.randomUUID(),
    appId,
    appName: appName.trim(),
    requestedPermissions: safePermissions,
    status: REQUEST_STATUS.PENDING,
    createdAt: new Date().toISOString(),
    reviewedAt: null,
    reviewedBy: null,
    registeredAppId: null
  };

  try {
    db.prepare(`
      INSERT INTO registration_requests (
        request_id, app_id, app_name, requested_permissions_json, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?)
    `).run(request.requestId, request.appId, request.appName, JSON.stringify(request.requestedPermissions), request.status, request.createdAt);
  } catch (error) {
    if (error && (error.code === 'ERR_SQLITE_CONSTRAINT_UNIQUE' || /UNIQUE constraint failed/i.test(error.message || ''))) throw clientError('Is App ID ki request ya registration pehle se maujood hai.', 409);
    throw error;
  }

  return {
    ...request,
    requestedPermissions: [...request.requestedPermissions]
  };
}

function findRequest(requestId) {
  const row = db.prepare(`
    SELECT *
    FROM registration_requests
    WHERE request_id = ?
  `).get(requestId);

  return parseRequest(row);
}

function reviewRegistrationRequest(
  requestId,
  decision,
  malikSessionToken
) {
  if (typeof requestId !== 'string' || !requestId.trim()) {
    throw new Error('Valid registration request ID required hai.');
  }

  if (
    decision !== REQUEST_STATUS.APPROVED &&
    decision !== REQUEST_STATUS.REJECTED
  ) {
    throw new Error('Decision approved ya rejected hona chahiye.');
  }

  const verification =
    malikSessionStore.verifyMalikSession(malikSessionToken);

  if (!verification.authenticated) {
    throw new Error('Valid Malik session required hai.');
  }

  let result;
  let securityEvent;

  db.exec('BEGIN IMMEDIATE');

  try {
    const request = findRequest(requestId);

    if (!request) {
      throw new Error('Registration request nahi mili.');
    }

    if (request.status !== REQUEST_STATUS.PENDING) {
      throw new Error('Yeh request pehle hi review ho chuki hai.');
    }

    let registeredApp = null;

    if (decision === REQUEST_STATUS.APPROVED) {
      registeredApp = appRegistry.registerApprovedApp(
        {
          appId: request.appId,
          appName: request.appName,
          permissions: request.requestedPermissions,
          approvedBy: 'Malik'
        },
        malikSessionToken
      );
    }

    const reviewedAt = new Date().toISOString();

    db.prepare(`
      UPDATE registration_requests
      SET status = ?,
          reviewed_at = ?,
          reviewed_by = ?,
          registered_app_id = ?
      WHERE request_id = ?
        AND status = 'pending'
    `).run(
      decision,
      reviewedAt,
      'Malik',
      registeredApp ? registeredApp.id : null,
      requestId
    );

    result = {
      ...request,
      status: decision,
      reviewedAt,
      reviewedBy: 'Malik',
      registeredAppId: registeredApp ? registeredApp.id : null,
      registeredApp
    };

    // Keep the durable security event atomic with the approval/rejection state.
    securityEvent = securityAuditLog.recordSecurityEventInTransaction(
      decision === REQUEST_STATUS.APPROVED
        ? 'app_registration_approved'
        : 'app_registration_rejected',
      { reason: 'malik_session_verified' }
    );

    db.exec('COMMIT');

  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }

  securityAuditLog.writeCommittedSupplementalEvent(securityEvent);

  return {
    ...result,
    requestedPermissions: [...result.requestedPermissions]
  };
}

function getRegistrationRequests() {
  const rows = db.prepare(`
    SELECT *
    FROM registration_requests
    ORDER BY created_at DESC
  `).all();

  return rows.map(parseRequest);
}

function getRegistrationRequestById(requestId) {
  return findRequest(requestId);
}

function getRegistrationInfo() {
  const counts = db.prepare(`
    SELECT
      COUNT(*) AS total,
      SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
      SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS approved,
      SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected
    FROM registration_requests
  `).get();

  return {
    name: 'Saathi Priya App Registration',
    status: 'persistent_storage_connected',
    totalRequests: counts.total,
    pendingRequests: counts.pending,
    approvedRequests: counts.approved,
    rejectedRequests: counts.rejected,
    automaticApproval: false,
    appRegistryConnected: true,
    realMalikSessionVerificationEnabled: true,
    persistentStorageEnabled: true,
    storageType: 'SQLite',
    message: 'Registration records SQLite mein save hain; approval active Malik session se hota hai.'
  };
}

module.exports = {
  REQUEST_STATUS,
  createRegistrationRequest,
  reviewRegistrationRequest,
  getRegistrationRequests,
  getRegistrationRequestById,
  getRegistrationInfo
};
