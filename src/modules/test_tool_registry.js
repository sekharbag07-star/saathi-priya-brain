
'use strict';

/**
 * SAATHI PRIYA — PERSISTENT TOOL REGISTRY MASTER TEST
 *
 * Run:
 * node .\src\modules\test_tool_registry.js
 *
 * Tests SQLite storage, validation, permissions,
 * enable/disable, persistence and execution safety.
 */

const assert = require('node:assert/strict');

const {
  registerTool,
  getTool,
  listTools,
  enableTool,
  disableTool,
  unregisterTool,
  getToolRegistryInfo
} = require('./tool_registry');

const { db } = require('../storage/database');

let passed = 0;
let failed = 0;

const TEST_IDS = [
  'test_tool_alpha',
  'test_tool_beta',
  'test_tool_disabled',
  'test_tool_extra',
  'test_tool_handler',
  'test_tool_persistence'
];

function test(name, callback) {
  try {
    callback();
    passed++;
    console.log(`PASS: ${name}`);
  } catch (error) {
    failed++;
    console.log(`FAIL: ${name}`);
    console.log(`      ${error.message}`);
  }
}

function expectError(callback, expectedMessage) {
  assert.throws(callback, expectedMessage);
}

function cleanTestTools() {
  for (const toolId of TEST_IDS) {
    unregisterTool(toolId);
  }
}

console.log('');
console.log('==========================================');
console.log('SAATHI PRIYA — TOOL REGISTRY MASTER TEST');
console.log('==========================================');
console.log('');

cleanTestTools();

// 1. Registry information
test('Registry information is available', () => {
  const info = getToolRegistryInfo();

  assert.equal(info.name, 'Saathi Priya Tool Registry');
  assert.equal(info.storageType, 'SQLite');
  assert.equal(info.executionEnabled, false);
});

// 2. Valid registration
test('Valid tool registration succeeds', () => {
  const tool = registerTool({
    toolId: 'test_tool_alpha',
    name: 'Alpha Test Tool',
    description: 'Tool used for registry testing',
    permissions: ['read:tasks'],
    enabled: true
  });

  assert.equal(tool.toolId, 'test_tool_alpha');
  assert.equal(tool.enabled, true);
});

// 3. Input validation
test('Missing tool definition is rejected', () => {
  expectError(
    () => registerTool(null),
    /Tool definition must be an object/
  );
});

test('Invalid tool ID is rejected', () => {
  expectError(
    () => registerTool({
      toolId: 'x',
      name: 'Invalid ID Tool',
      description: 'Testing invalid ID',
      permissions: []
    }),
    /Invalid toolId/
  );
});

test('Missing tool name is rejected', () => {
  expectError(
    () => registerTool({
      toolId: 'test_tool_extra',
      name: '',
      description: 'Testing missing name',
      permissions: []
    }),
    /Tool name is required/
  );
});

test('Missing description is rejected', () => {
  expectError(
    () => registerTool({
      toolId: 'test_tool_extra',
      name: 'Missing Description',
      description: '',
      permissions: []
    }),
    /Tool description is required/
  );
});

test('Permissions must be an array', () => {
  expectError(
    () => registerTool({
      toolId: 'test_tool_extra',
      name: 'Invalid Permissions',
      description: 'Testing permissions',
      permissions: 'read:tasks'
    }),
    /Tool permissions must be an array/
  );
});

test('Invalid permission entry is rejected', () => {
  expectError(
    () => registerTool({
      toolId: 'test_tool_extra',
      name: 'Invalid Permission Entry',
      description: 'Testing permission validation',
      permissions: ['']
    }),
    /Unknown or unsupported permission/
  );
});

// 4. Duplicate protection
test('Duplicate tool ID is rejected', () => {
  expectError(
    () => registerTool({
      toolId: 'test_tool_alpha',
      name: 'Duplicate Tool',
      description: 'This ID already exists',
      permissions: []
    }),
    /Tool already registered/
  );
});

// 5. Tool lookup
test('Registered tool can be retrieved', () => {
  const tool = getTool('test_tool_alpha');

  assert.ok(tool);
  assert.equal(tool.name, 'Alpha Test Tool');
});

test('Unknown tool lookup returns null', () => {
  assert.equal(getTool('missing_tool'), null);
});

// 6. Permission handling
test('Duplicate permissions are removed', () => {
  const tool = registerTool({
    toolId: 'test_tool_beta',
    name: 'Beta Test Tool',
    description: 'Permission deduplication test',
    permissions: ['read:tasks', 'read:tasks', 'write:tasks']
  });

  assert.deepEqual(tool.permissions, ['read:tasks', 'write:tasks']);
});

test('Tool permission data is returned as a safe copy', () => {
  const tool = getTool('test_tool_alpha');
  tool.permissions.push('test:injected');

  const storedTool = getTool('test_tool_alpha');

  assert.equal(storedTool.permissions.includes('test:injected'), false);
});

// 7. Enabled and disabled listing
test('Disabled tool is hidden from default listing', () => {
  registerTool({
    toolId: 'test_tool_disabled',
    name: 'Disabled Test Tool',
    description: 'Testing disabled tool listing',
    permissions: [],
    enabled: false
  });

  const tools = listTools();

  assert.equal(
    tools.some(tool => tool.toolId === 'test_tool_disabled'),
    false
  );
});

test('Disabled tool appears when includeDisabled is true', () => {
  const tools = listTools({ includeDisabled: true });

  assert.equal(
    tools.some(tool => tool.toolId === 'test_tool_disabled'),
    true
  );
});

test('Only explicitly enabled tools are enabled', () => {
  const tool = registerTool({
    toolId: 'test_tool_extra',
    name: 'Strict Enabled Test',
    description: 'Only boolean true enables a tool',
    permissions: [],
    enabled: 'true'
  });

  assert.equal(tool.enabled, false);
});

// 8. Enable and disable
test('Disabled tool can be enabled', () => {
  const tool = enableTool('test_tool_disabled');

  assert.equal(tool.enabled, true);
});

test('Enabled tool can be disabled', () => {
  const tool = disableTool('test_tool_alpha');

  assert.equal(tool.enabled, false);
});

test('Enabling an unknown tool is rejected', () => {
  expectError(
    () => enableTool('missing_tool'),
    /Tool not found/
  );
});

test('Disabling an unknown tool is rejected', () => {
  expectError(
    () => disableTool('missing_tool'),
    /Tool not found/
  );
});

// 9. Defensive listing
test('Tool listing returns safe copies', () => {
  const tools = listTools({ includeDisabled: true });
  const alpha = tools.find(tool => tool.toolId === 'test_tool_alpha');

  assert.ok(alpha);
  alpha.name = 'Changed Outside Registry';

  assert.equal(
    getTool('test_tool_alpha').name,
    'Alpha Test Tool'
  );
});

// 10. Execution safety
test('Registry does not enable tool execution', () => {
  const info = getToolRegistryInfo();

  assert.equal(info.executionEnabled, false);
});

test('Arbitrary execution handler is not stored', () => {
  const tool = registerTool({
    toolId: 'test_tool_handler',
    name: 'Metadata Only Tool',
    description: 'Execution handler must not be retained',
    permissions: [],
    handler: () => 'This must not execute'
  });

  assert.equal(
    Object.prototype.hasOwnProperty.call(tool, 'handler'),
    false
  );

  assert.equal(getTool('test_tool_handler').handler, undefined);
});

// 11. Registry counts
test('Registry counts match registered tools', () => {
  const info = getToolRegistryInfo();

  assert.equal(info.totalTools, 5);
  assert.equal(
    info.enabledTools + info.disabledTools,
    5
  );
});

// 12. Persistent storage verification
test('Tool metadata exists in SQLite database', () => {
  const row = db.prepare(`
    SELECT tool_id, name, enabled
    FROM registered_tools
    WHERE tool_id = ?
  `).get('test_tool_alpha');

  assert.ok(row);
  assert.equal(row.name, 'Alpha Test Tool');
  assert.equal(row.enabled, 0);
});

test('Tool remains available after registry module reload', () => {
  const modulePath = require.resolve('./tool_registry');

  delete require.cache[modulePath];

  const reloadedRegistry = require('./tool_registry');
  const tool = reloadedRegistry.getTool('test_tool_alpha');

  assert.ok(tool);
  assert.equal(tool.name, 'Alpha Test Tool');
  assert.equal(tool.enabled, false);
});

// 13. Unregister
test('Registered tool can be removed', () => {
  assert.equal(unregisterTool('test_tool_beta'), true);
  assert.equal(getTool('test_tool_beta'), null);
});

test('Removing an unknown tool returns false', () => {
  assert.equal(unregisterTool('missing_tool'), false);
});

// 14. Cleanup
cleanTestTools();

test('All test tools are cleaned up', () => {
  assert.equal(getToolRegistryInfo().totalTools, 0);
});

console.log('');
console.log('==========================================');
console.log('TOOL REGISTRY TEST SUMMARY');
console.log('==========================================');
console.log(`PASSED: ${passed}`);
console.log(`FAILED: ${failed}`);
console.log(`TOTAL:  ${passed + failed}`);
console.log('');

if (failed === 0) {
  console.log('RESULT: ALL TOOL REGISTRY TESTS PASSED');
} else {
  console.log('RESULT: TOOL REGISTRY TESTS FAILED');
  process.exitCode = 1;
}

console.log('==========================================');
