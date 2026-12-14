
/*
SAATHI PRIYA - PERSISTENT APP REGISTRY

Approved apps SQLite database mein permanently store hote hain.
Registration ke liye active Malik session required hai.
*/

const database = require('../storage/database');
const malikSessionStore = require('../security/malik_session_store');
const { validatePermissions } = require('../policy/permission_checker');

const db = database.db;

function parseApp(row) {
  if (!row) return null;

  return {
    id: row.id,
    name: row.name,
    status: row.status,
    permissions: JSON.parse(row.permissions_json),
    approvedBy: row.approved_by,
    registeredAt: row.registered_at
  };
}

function registerApprovedApp(data, malikSessionToken) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('App registration data sahi nahi hai.');
  }

  const verification =
    malikSessionStore.verifyMalikSession(malikSessionToken);

  if (!verification.authenticated) {
    throw new Error('Valid Malik session required hai.');
  }

  const { appId, appName, permissions, approvedBy } = data;

  if (
    typeof appId !== 'string' ||
    !/^[a-zA-Z0-9_-]{3,50}$/.test(appId)
  ) {
    throw new Error('App ID sahi format mein nahi hai.');
  }

  if (
    typeof appName !== 'string' ||
    appName.trim().length < 2 ||
    appName.trim().length > 100
  ) {
    throw new Error('App name 2 se 100 characters ka hona chahiye.');
  }

  if (
    !Array.isArray(permissions) ||
    permissions.length > 20 ||
    !permissions.every(permission =>
      typeof permission === 'string' &&
      permission.trim().length > 0 &&
      permission.trim().length <= 50
    )
  ) {
    throw new Error('App permissions ki list sahi nahi hai.');
  }

  const safePermissions = validatePermissions(permissions);

  if (approvedBy !== 'Malik') {
    throw new Error('Malik approval record required hai.');
  }

  if (getAppById(appId)) {
    throw new Error('Yeh App ID Registry mein pehle se maujood hai.');
  }

  const appRecord = {
    id: appId,
    name: appName.trim(),
    status: 'approved',
    permissions: safePermissions,
    approvedBy: 'Malik',
    registeredAt: new Date().toISOString()
  };

  db.prepare(`
    INSERT INTO registered_apps (
      id,
      name,
      status,
      permissions_json,
      approved_by,
      registered_at
    )
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    appRecord.id,
    appRecord.name,
    appRecord.status,
    JSON.stringify(appRecord.permissions),
    appRecord.approvedBy,
    appRecord.registeredAt
  );

  return {
    ...appRecord,
    permissions: [...appRecord.permissions]
  };
}

function getRegisteredApps() {
  const rows = db.prepare(`
    SELECT *
    FROM registered_apps
    ORDER BY registered_at DESC
  `).all();

  return rows.map(parseApp);
}

function getAppById(appId) {
  const row = db.prepare(`
    SELECT *
    FROM registered_apps
    WHERE id = ?
  `).get(appId);

  return parseApp(row);
}

function getRegistryInfo() {
  const result = db.prepare(`
    SELECT COUNT(*) AS total
    FROM registered_apps
  `).get();

  return {
    name: 'Saathi Priya App Registry',
    status: 'persistent_storage_connected',
    totalRegisteredApps: result.total,
    internalRegistrationEnabled: true,
    externalRegistrationEnabled: false,
    malikSessionVerificationEnabled: true,
    persistentStorageEnabled: true,
    storageType: 'SQLite',
    message: 'Approved apps SQLite database mein save hain.'
  };
}

module.exports = {
  registerApprovedApp,
  getRegisteredApps,
  getAppById,
  getRegistryInfo
};
