
/*
SAATHI PRIYA - DATABASE TEST

Checks:
1. SQLite database connection
2. Required tables
3. Data insert and read
4. Data delete after test
*/

const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const database = require('./database');
const db = database.db;

let testPassed = false;

try {
  console.log('\nSAATHI PRIYA DATABASE TEST\n');

  // Test 1: Database connection
  const info = database.getDatabaseInfo();

  assert.equal(info.status, 'connected');
  assert.equal(info.storageType, 'SQLite');
  assert.equal(info.persistentStorageEnabled, true);

  console.log('PASS: Database connection');

  // Test 2: Required tables
  const tables = db.prepare(
    "SELECT name FROM sqlite_master WHERE type = 'table'"
  ).all();

  const tableNames = tables.map(table => table.name);

  assert.ok(tableNames.includes('registered_apps'));
  assert.ok(tableNames.includes('registration_requests'));

  console.log('PASS: Required tables exist');

  // Test 3: Insert and read a temporary registration request
  const requestId = crypto.randomUUID();
  const appId = `database-test-${crypto.randomUUID()}`;
  const createdAt = new Date().toISOString();

  db.prepare(`
    INSERT INTO registration_requests (
      request_id,
      app_id,
      app_name,
      requested_permissions_json,
      status,
      created_at
    )
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    requestId,
    appId,
    'Database Test App',
    JSON.stringify(['test']),
    'pending',
    createdAt
  );

  const savedRequest = db.prepare(`
    SELECT request_id, app_id, app_name, status
    FROM registration_requests
    WHERE request_id = ?
  `).get(requestId);

  assert.ok(savedRequest);
  assert.equal(savedRequest.app_id, appId);
  assert.equal(savedRequest.app_name, 'Database Test App');
  assert.equal(savedRequest.status, 'pending');

  console.log('PASS: Data insert and read');

  // Test 4: Remove temporary test data
  db.prepare(`
    DELETE FROM registration_requests
    WHERE request_id = ?
  `).run(requestId);

  const deletedRequest = db.prepare(`
    SELECT request_id
    FROM registration_requests
    WHERE request_id = ?
  `).get(requestId);

  assert.equal(deletedRequest, undefined);

  console.log('PASS: Temporary test data cleanup');

  testPassed = true;
  console.log('\nALL DATABASE TESTS PASSED');
  console.log('DATABASE INFO:', info);

} catch (error) {
  console.error('\nDATABASE TEST FAILED');
  console.error(error.message);
  process.exitCode = 1;

} finally {
  database.closeDatabase();
  console.log('\nDatabase connection closed.');
}
