'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { DatabaseSync } = require('node:sqlite');
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'saathi-backup-test-'));
const source = path.join(tempDir, 'source.sqlite');
const backup = path.join(tempDir, 'backup.spa');
const restored = path.join(tempDir, 'restored.sqlite');
const db = new DatabaseSync(source);
db.exec('CREATE TABLE sample(id INTEGER PRIMARY KEY, value TEXT); INSERT INTO sample(value) VALUES (\'safe\');');
db.close();
const key = Buffer.alloc(32, 7).toString('base64');

test('encrypted backup and restore preserve SQLite data', () => {
  const backupRun = spawnSync(process.execPath, ['scripts/backup-db.js', backup], { cwd: path.resolve(__dirname, '../..'), env: { ...process.env, SAATHI_DB_PATH: source, BACKUP_ENCRYPTION_KEY: key }, encoding: 'utf8' });
  assert.equal(backupRun.status, 0, backupRun.stderr);
  assert.equal(fs.readFileSync(backup).subarray(0, 4).toString(), 'SPB1');
  const restoreRun = spawnSync(process.execPath, ['scripts/restore-db.js', backup, restored], { cwd: path.resolve(__dirname, '../..'), env: { ...process.env, BACKUP_ENCRYPTION_KEY: key }, encoding: 'utf8' });
  assert.equal(restoreRun.status, 0, restoreRun.stderr);
  const restoredDb = new DatabaseSync(restored);
  try {
    assert.equal(restoredDb.prepare('SELECT value FROM sample').get().value, 'safe');
    assert.equal(restoredDb.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  } finally { restoredDb.close(); }
});

test('restore refuses to overwrite an existing database', () => {
  const run = spawnSync(process.execPath, ['scripts/restore-db.js', backup, restored], { cwd: path.resolve(__dirname, '../..'), env: { ...process.env, BACKUP_ENCRYPTION_KEY: key }, encoding: 'utf8' });
  assert.notEqual(run.status, 0);
  assert.match(run.stderr, /Destination exists/);
});

test.after(() => fs.rmSync(tempDir, { recursive: true, force: true }));
