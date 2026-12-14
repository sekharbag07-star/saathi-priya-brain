'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { DatabaseSync } = require('node:sqlite');
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'saathi-migration-test-'));
const dbPath = path.join(tempDir, 'legacy.sqlite');
const oldDb = new DatabaseSync(dbPath);
oldDb.exec(`
CREATE TABLE registered_apps(id TEXT PRIMARY KEY,name TEXT NOT NULL,status TEXT NOT NULL,permissions_json TEXT NOT NULL,approved_by TEXT NOT NULL,registered_at TEXT NOT NULL);
CREATE TABLE registration_requests(request_id TEXT PRIMARY KEY,app_id TEXT NOT NULL,app_name TEXT NOT NULL,requested_permissions_json TEXT NOT NULL,status TEXT NOT NULL,created_at TEXT NOT NULL,reviewed_at TEXT,reviewed_by TEXT,registered_app_id TEXT);
CREATE TABLE malik_sessions(session_id TEXT PRIMARY KEY,token_hash TEXT NOT NULL UNIQUE,created_at TEXT NOT NULL,expires_at TEXT NOT NULL);
CREATE TABLE registered_tools(tool_id TEXT PRIMARY KEY,name TEXT NOT NULL,description TEXT NOT NULL,permissions_json TEXT NOT NULL,enabled INTEGER NOT NULL DEFAULT 0,registered_at TEXT NOT NULL);
INSERT INTO registered_tools(tool_id,name,description,permissions_json,enabled,registered_at) VALUES('old_tool','Old Tool','Legacy record','["read:tasks"]',1,'2026-01-01T00:00:00.000Z');
`);
oldDb.close();
process.env.SAATHI_DB_PATH = dbPath;
const { db, closeDatabase } = require('../../src/storage/database');

test('database migration adds new schema without deleting existing tool data', () => {
  const columns = db.prepare('PRAGMA table_info(registered_tools)').all().map(x => x.name);
  assert.equal(columns.includes('input_schema_json'), true);
  const row = db.prepare('SELECT tool_id, input_schema_json FROM registered_tools WHERE tool_id=?').get('old_tool');
  assert.equal(row.tool_id, 'old_tool');
  assert.equal(JSON.parse(row.input_schema_json).additionalProperties, false);
  assert.equal(db.prepare("SELECT name FROM sqlite_master WHERE type='index' AND name='idx_registration_unique_active_app'").get().name, 'idx_registration_unique_active_app');
});


test('migration fails closed when legacy database has duplicate active App IDs', () => {
  const duplicatePath = path.join(tempDir, 'duplicates.sqlite');
  const legacy = new DatabaseSync(duplicatePath);
  legacy.exec(`CREATE TABLE registration_requests(request_id TEXT PRIMARY KEY,app_id TEXT NOT NULL,app_name TEXT NOT NULL,requested_permissions_json TEXT NOT NULL,status TEXT NOT NULL,created_at TEXT NOT NULL,reviewed_at TEXT,reviewed_by TEXT,registered_app_id TEXT); INSERT INTO registration_requests(request_id,app_id,app_name,requested_permissions_json,status,created_at) VALUES('r1','same_app','App','[]','pending','2026-01-01'),('r2','same_app','App','[]','approved','2026-01-02');`);
  legacy.close();
  const result = spawnSync(process.execPath, ['-e', `process.env.SAATHI_DB_PATH=${JSON.stringify(duplicatePath)}; require('./src/storage/database');`], { cwd: path.resolve(__dirname, '../..'), encoding: 'utf8' });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /duplicate pending\/approved App IDs need manual review/);
});

test.after(() => { closeDatabase(); fs.rmSync(tempDir, { recursive: true, force: true }); });
