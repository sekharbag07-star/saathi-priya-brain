
'use strict';

/*
SAATHI PRIYA - CENTRAL DATABASE

Purpose:
1. SQLite database initialize karna.
2. Approved apps ko permanently store karna.
3. Registration requests ko permanently store karna.
4. Malik sessions ko securely persist karna.
5. Tool Registry metadata ko permanently store karna.
6. Server restart ke baad bhi data preserve rakhna.

Database:
src/storage/saathi-priya.sqlite
*/

const path = require('path');
const fs = require('fs');

const { DatabaseSync } = require('node:sqlite');

// Database file ka exact location
const databasePath = process.env.SAATHI_DB_PATH
  ? path.resolve(process.env.SAATHI_DB_PATH)
  : path.join(__dirname, 'saathi-priya.sqlite');

// Database folder ensure karna
fs.mkdirSync(path.dirname(databasePath), {
  recursive: true
});

// SQLite database open/create karna
const db = new DatabaseSync(databasePath);

// Best-effort POSIX permission tightening; Windows ACLs must be configured separately.
try { if (process.platform !== 'win32') fs.chmodSync(databasePath, 0o600); } catch { /* deployment checklist covers host ACLs */ }

// Database safety settings
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA synchronous = FULL;');
db.exec('PRAGMA secure_delete = ON;');
db.exec('PRAGMA busy_timeout = 5000;')

// Approved apps table
db.exec(`
  CREATE TABLE IF NOT EXISTS registered_apps (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status = 'approved'),
    permissions_json TEXT NOT NULL,
    approved_by TEXT NOT NULL,
    registered_at TEXT NOT NULL
  );
`);

// Registration requests table
db.exec(`
  CREATE TABLE IF NOT EXISTS registration_requests (
    request_id TEXT PRIMARY KEY,
    app_id TEXT NOT NULL,
    app_name TEXT NOT NULL,
    requested_permissions_json TEXT NOT NULL,
    status TEXT NOT NULL
      CHECK (status IN ('pending', 'approved', 'rejected')),
    created_at TEXT NOT NULL,
    reviewed_at TEXT,
    reviewed_by TEXT,
    registered_app_id TEXT
  );
`);

// Persistent login rate-limit buckets.
db.exec(`
  CREATE TABLE IF NOT EXISTS security_rate_limits (
    bucket_key TEXT PRIMARY KEY,
    window_started_at INTEGER NOT NULL,
    attempt_count INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );
`);
db.exec('CREATE INDEX IF NOT EXISTS idx_security_rate_limits_expiry ON security_rate_limits(expires_at);');

// The SQLite event ledger is authoritative; filesystem logs are supplemental.
db.exec(`
  CREATE TABLE IF NOT EXISTS security_events (
    event_id TEXT PRIMARY KEY,
    recorded_at TEXT NOT NULL,
    event_name TEXT NOT NULL,
    reason TEXT NOT NULL
  );
`);
db.exec('CREATE INDEX IF NOT EXISTS idx_security_events_recorded_at ON security_events(recorded_at, event_id);');
db.exec(`
  CREATE TRIGGER IF NOT EXISTS security_events_no_update
  BEFORE UPDATE ON security_events
  BEGIN
    SELECT RAISE(ABORT, 'security event history is append-only');
  END;
`);
db.exec(`
  CREATE TRIGGER IF NOT EXISTS security_events_no_delete
  BEFORE DELETE ON security_events
  BEGIN
    SELECT RAISE(ABORT, 'security event history is append-only');
  END;
`);

// Malik sessions table
// Raw session token database mein save nahi hoga.
// Sirf SHA-256 token hash store hoga.
db.exec(`
  CREATE TABLE IF NOT EXISTS malik_sessions (
    session_id TEXT PRIMARY KEY,
    token_hash TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );
`);

// Per-app API credentials: only hashes are persisted; raw key is returned once.
db.exec(`
  CREATE TABLE IF NOT EXISTS app_api_credentials (
    credential_id TEXT PRIMARY KEY,
    app_id TEXT NOT NULL,
    key_hash TEXT NOT NULL UNIQUE,
    scopes_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    expires_at TEXT,
    revoked_at TEXT,
    FOREIGN KEY(app_id) REFERENCES registered_apps(id) ON DELETE CASCADE
  );
`);
db.exec(`CREATE INDEX IF NOT EXISTS idx_app_api_credentials_app ON app_api_credentials(app_id);`);

// Tool Registry table
// Sirf tool ki details aur permissions save hongi.
// Koi executable code ya handler save nahi hoga.
db.exec(`
  CREATE TABLE IF NOT EXISTS registered_tools (
    tool_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    permissions_json TEXT NOT NULL,
    input_schema_json TEXT NOT NULL DEFAULT '{"type":"object","properties":{},"required":[],"additionalProperties":false}',
    enabled INTEGER NOT NULL DEFAULT 0
      CHECK (enabled IN (0, 1)),
    registered_at TEXT NOT NULL
  );
`);

// Safe additive migration for databases created by earlier versions.
const registeredToolColumns = db.prepare('PRAGMA table_info(registered_tools)').all().map(column => column.name);
if (!registeredToolColumns.includes('input_schema_json')) {
  db.exec(`ALTER TABLE registered_tools ADD COLUMN input_schema_json TEXT NOT NULL DEFAULT '{"type":"object","properties":{},"required":[],"additionalProperties":false}'`);
}

// Frequently searched fields ke indexes
db.exec(`
  CREATE INDEX IF NOT EXISTS idx_registration_app_id
  ON registration_requests(app_id);
`);

// Ek App ID ki sirf ek pending ya approved registration allow hai.
const duplicateActiveRegistration = db.prepare(`
  SELECT app_id FROM registration_requests
  WHERE status IN ('pending', 'approved')
  GROUP BY app_id HAVING COUNT(*) > 1 LIMIT 1
`).get();
if (duplicateActiveRegistration) {
  throw new Error('Database migration blocked: duplicate pending/approved App IDs need manual review before unique index can be enabled.');
}
db.exec(`
  CREATE UNIQUE INDEX IF NOT EXISTS idx_registration_unique_active_app
  ON registration_requests(app_id)
  WHERE status IN ('pending', 'approved');
`);

db.exec(`
  CREATE INDEX IF NOT EXISTS idx_registration_status
  ON registration_requests(status);
`);

db.exec(`
  CREATE INDEX IF NOT EXISTS idx_malik_sessions_expires_at
  ON malik_sessions(expires_at);
`);

db.exec(`
  CREATE INDEX IF NOT EXISTS idx_registered_tools_enabled
  ON registered_tools(enabled);
`);

// Database information
function getDatabaseInfo() {
  return {
    name: 'Saathi Priya SQLite Database',
    status: db.isOpen ? 'connected' : 'disconnected',
    storageType: 'SQLite',
    persistentStorageEnabled: true
  };
}

// Database safely close karna
function closeDatabase() {
  if (db.isOpen) {
    db.close();
  }
}

module.exports = {
  db,
  getDatabaseInfo,
  closeDatabase
};
