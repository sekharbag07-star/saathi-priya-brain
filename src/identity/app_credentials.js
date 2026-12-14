'use strict';
const crypto = require('crypto');
const { db } = require('../storage/database');
const { validatePermissions } = require('../policy/permission_checker');
function inputError(message, status = 400) { const error = new Error(message); error.status = status; return error; }

function hashKey(key) { return crypto.createHash('sha256').update(key, 'utf8').digest('hex'); }
function isCanonicalDate(value) {
  if (typeof value !== 'string') return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) && new Date(parsed).toISOString() === value;
}
function issueAppKey(appId, scopes, options = {}) {
  if (typeof appId !== 'string' || !/^[a-zA-Z0-9_-]{3,50}$/.test(appId)) throw inputError('Invalid appId.');
  let safeScopes;
  try { safeScopes = validatePermissions(scopes); } catch { throw inputError('Requested API key scopes are not allowed.'); }
  const app = db.prepare("SELECT id, permissions_json FROM registered_apps WHERE id = ? AND status = 'approved'").get(appId);
  if (!app) throw inputError('Approved app not found.', 404);
  let appPermissions;
  try { appPermissions = validatePermissions(JSON.parse(app.permissions_json)); } catch { throw inputError('Stored app permissions are invalid.', 500); }
  if (safeScopes.some(scope => !appPermissions.includes(scope))) throw inputError('API key scopes cannot exceed the app permissions approved by Malik.');
  const ttlDays = options.ttlDays === undefined ? 90 : options.ttlDays;
  if (!Number.isInteger(ttlDays) || ttlDays < 1 || ttlDays > 365) throw inputError('Key lifetime must be 1..365 days.');
  const rawKey = `sp_${crypto.randomBytes(32).toString('base64url')}`;
  const credentialId = crypto.randomUUID();
  const createdAt = new Date();
  const expiresAt = new Date(createdAt.getTime() + ttlDays * 86400000).toISOString();
  db.prepare(`INSERT INTO app_api_credentials(credential_id,app_id,key_hash,scopes_json,created_at,expires_at) VALUES(?,?,?,?,?,?)`)
    .run(credentialId, appId, hashKey(rawKey), JSON.stringify(safeScopes), createdAt.toISOString(), expiresAt);
  return { credentialId, appId, apiKey: rawKey, scopes: safeScopes, createdAt: createdAt.toISOString(), expiresAt, shownOnce: true };
}

function rotateAppKey(credentialId, appId, options = {}) {
  if (typeof credentialId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(credentialId)) {
    throw inputError('Invalid credentialId.');
  }
  if (typeof appId !== 'string' || !/^[a-zA-Z0-9_-]{3,50}$/.test(appId)) throw inputError('Invalid appId.');

  const ttlDays = options.ttlDays === undefined ? 90 : options.ttlDays;
  if (!Number.isInteger(ttlDays) || ttlDays < 1 || ttlDays > 365) throw inputError('Key lifetime must be 1..365 days.');

  let rotatedCredential;
  db.exec('BEGIN IMMEDIATE');
  try {
    const previous = db.prepare(`
      SELECT c.credential_id, c.scopes_json, c.expires_at, c.revoked_at,
             a.status, a.permissions_json
      FROM app_api_credentials c
      JOIN registered_apps a ON a.id = c.app_id
      WHERE c.credential_id = ? AND c.app_id = ?
      LIMIT 1
    `).get(credentialId, appId);

    if (!previous || previous.status !== 'approved' || previous.revoked_at !== null) {
      throw inputError('Active credential for an approved app not found.', 404);
    }
    if (previous.expires_at !== null &&
        (!isCanonicalDate(previous.expires_at) || Date.parse(previous.expires_at) <= Date.now())) {
      throw inputError('Expired credentials cannot be rotated.', 409);
    }

    let previousScopes;
    let appPermissions;
    try {
      previousScopes = validatePermissions(JSON.parse(previous.scopes_json));
      appPermissions = validatePermissions(JSON.parse(previous.permissions_json));
    } catch {
      throw inputError('Stored credential permissions are invalid.', 500);
    }

    const effectiveScopes = previousScopes.filter(scope => appPermissions.includes(scope));
    const safeScopes = options.scopes === undefined
      ? effectiveScopes
      : validatePermissions(options.scopes);

    if (safeScopes.some(scope => !effectiveScopes.includes(scope))) {
      throw inputError('Rotation cannot add scopes beyond the active credential.');
    }

    const rawKey = `sp_${crypto.randomBytes(32).toString('base64url')}`;
    const newCredentialId = crypto.randomUUID();
    const createdAt = new Date();
    const expiresAt = new Date(createdAt.getTime() + ttlDays * 86400000).toISOString();
    const revokedAt = createdAt.toISOString();

    db.prepare(`
      INSERT INTO app_api_credentials(credential_id, app_id, key_hash, scopes_json, created_at, expires_at)
      VALUES(?,?,?,?,?,?)
    `).run(newCredentialId, appId, hashKey(rawKey), JSON.stringify(safeScopes), revokedAt, expiresAt);

    const revokeResult = db.prepare(`
      UPDATE app_api_credentials
      SET revoked_at = ?
      WHERE credential_id = ? AND app_id = ? AND revoked_at IS NULL
    `).run(revokedAt, credentialId, appId);

    if (Number(revokeResult.changes) !== 1) {
      throw inputError('Credential changed during rotation; no key was rotated.', 409);
    }

    db.exec('COMMIT');
    rotatedCredential = {
      credentialId: newCredentialId,
      appId,
      apiKey: rawKey,
      scopes: safeScopes,
      createdAt: revokedAt,
      expiresAt,
      shownOnce: true,
      rotatedFrom: credentialId
    };
  } catch (error) {
    try { db.exec('ROLLBACK'); } catch { /* Preserve the original transaction error. */ }
    throw error;
  }

  return rotatedCredential;
}

function rollbackAppKeyRotation(previousCredentialId, newCredentialId, appId) {
  if (typeof previousCredentialId !== 'string' || typeof newCredentialId !== 'string' ||
      typeof appId !== 'string' || !/^[a-zA-Z0-9_-]{3,50}$/.test(appId)) {
    throw inputError('Invalid key rotation rollback request.');
  }

  let restoredPrevious = false;
  db.exec('BEGIN IMMEDIATE');
  try {
    const previous = db.prepare(`
      SELECT expires_at FROM app_api_credentials
      WHERE credential_id = ? AND app_id = ? AND revoked_at IS NOT NULL
    `).get(previousCredentialId, appId);
    const replacement = db.prepare(`
      SELECT credential_id FROM app_api_credentials
      WHERE credential_id = ? AND app_id = ? AND revoked_at IS NULL
    `).get(newCredentialId, appId);

    if (!replacement) throw inputError('Rotated credential is no longer active.', 409);

    db.prepare(`
      UPDATE app_api_credentials SET revoked_at = ?
      WHERE credential_id = ? AND app_id = ? AND revoked_at IS NULL
    `).run(new Date().toISOString(), newCredentialId, appId);

    if (previous && (previous.expires_at === null ||
        (isCanonicalDate(previous.expires_at) && Date.parse(previous.expires_at) > Date.now()))) {
      const restoreResult = db.prepare(`
        UPDATE app_api_credentials SET revoked_at = NULL
        WHERE credential_id = ? AND app_id = ? AND revoked_at IS NOT NULL
      `).run(previousCredentialId, appId);
      restoredPrevious = Number(restoreResult.changes) === 1;
    }

    db.exec('COMMIT');
  } catch (error) {
    try { db.exec('ROLLBACK'); } catch { /* Preserve the original transaction error. */ }
    throw error;
  }

  return { rolledBack: true, restoredPrevious };
}

function verifyAppKey(rawKey) {
  if (typeof rawKey !== 'string' || !/^sp_[A-Za-z0-9_-]{40,60}$/.test(rawKey)) return { authenticated: false };
  const row = db.prepare(`SELECT c.credential_id,c.app_id,c.scopes_json,c.expires_at,a.status,a.permissions_json FROM app_api_credentials c JOIN registered_apps a ON a.id=c.app_id WHERE c.key_hash=? AND c.revoked_at IS NULL LIMIT 1`).get(hashKey(rawKey));
  if (!row || row.status !== 'approved' ||
      (row.expires_at !== null && (!isCanonicalDate(row.expires_at) || Date.parse(row.expires_at) <= Date.now()))) return { authenticated: false };
  let scopes;
  let currentAppPermissions;
  try {
    scopes = validatePermissions(JSON.parse(row.scopes_json));
    currentAppPermissions = validatePermissions(JSON.parse(row.permissions_json));
  } catch { return { authenticated: false }; }
  // A credential can never retain a scope removed from the currently approved app.
  const effectiveScopes = scopes.filter(scope => currentAppPermissions.includes(scope));
  return { authenticated: true, appId: row.app_id, credentialId: row.credential_id, scopes: effectiveScopes };
}
function revokeAppKey(credentialId, appId) {
  if (typeof credentialId !== 'string') throw inputError('credentialId required.');
  if (typeof appId !== 'string' || !/^[a-zA-Z0-9_-]{3,50}$/.test(appId)) throw inputError('Invalid appId.');
  return Number(db.prepare(`UPDATE app_api_credentials SET revoked_at=? WHERE credential_id=? AND app_id=? AND revoked_at IS NULL`).run(new Date().toISOString(), credentialId, appId).changes) > 0;
}
function listAppKeys(appId) {
  if (typeof appId !== 'string' || !/^[a-zA-Z0-9_-]{3,50}$/.test(appId)) throw inputError('Invalid appId.');
  return db.prepare(`SELECT credential_id AS credentialId, app_id AS appId, scopes_json AS scopesJson, created_at AS createdAt, expires_at AS expiresAt, revoked_at AS revokedAt FROM app_api_credentials WHERE app_id=? ORDER BY created_at DESC`).all(appId).map(row => ({ ...row, scopes: JSON.parse(row.scopesJson), scopesJson: undefined }));
}
module.exports = { issueAppKey, rotateAppKey, rollbackAppKeyRotation, verifyAppKey, revokeAppKey, listAppKeys };
