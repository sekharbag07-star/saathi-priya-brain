
'use strict';

/**
 * SAATHI PRIYA — ORCHESTRATOR FULL TEST SUITE
 *
 * Tests the Central Orchestrator foundation.
 * No real tools are executed.
 * No existing apps or registration records are changed.
 */

const assert = require('node:assert/strict');

const orchestrator = require('./orchestrator');
const toolRegistry = require('./tool_registry');
const appRegistry = require('./app_registry');
const appRegistration = require('./app_registration');

let passed = 0;
let failed = 0;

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

function cleanupTestTool() {
  toolRegistry.unregisterTool('orchestrator_test_tool');
}

console.log('\n==========================================');
console.log('SAATHI PRIYA — ORCHESTRATOR FULL TEST');
console.log('==========================================\n');

cleanupTestTool();

// 1. Orchestrator basic information

let info;

test('Orchestrator information is available', () => {
  info = orchestrator.getOrchestratorInfo();
  assert.ok(info);
  assert.equal(typeof info, 'object');
});

test('Orchestrator has the correct name', () => {
  assert.equal(info.name, 'Saathi Priya Central Orchestrator');
});

test('Orchestrator version is available', () => {
  assert.equal(info.version, '1.0.0');
});

test('Orchestrator foundation status is ready', () => {
  assert.equal(info.status, 'foundation_ready');
});

// 2. Connected components

test('App Registry connection is reported', () => {
  assert.equal(info.connectedComponents.appRegistry, true);
});

test('App Registration connection is reported', () => {
  assert.equal(info.connectedComponents.appRegistration, true);
});

test('Tool Registry connection is reported', () => {
  assert.equal(info.connectedComponents.toolRegistry, true);
});

test('All three component connections are reported', () => {
  assert.equal(
    Object.values(info.connectedComponents).every(value => value === true),
    true
  );
});

// 3. Safety checks

test('Component coordination is enabled', () => {
  assert.equal(info.capabilities.componentCoordination, true);
});

test('Intent understanding remains disabled', () => {
  assert.equal(info.capabilities.intentUnderstanding, false);
});

test('Planning is enabled for non-executable proposals', () => {
  assert.equal(info.capabilities.planningEnabled, true);
});

test('Tool routing remains disabled', () => {
  assert.equal(info.capabilities.toolRoutingEnabled, false);
});

test('Tool execution remains disabled', () => {
  assert.equal(info.capabilities.toolExecutionEnabled, false);
});

test('Automatic approval remains disabled', () => {
  assert.equal(info.capabilities.automaticApprovalEnabled, false);
});

// 4. Orchestration snapshot

let snapshot;

test('Orchestration snapshot is available', () => {
  snapshot = orchestrator.getOrchestrationSnapshot();
  assert.ok(snapshot);
  assert.equal(typeof snapshot, 'object');
});

test('Snapshot contains Orchestrator information', () => {
  assert.equal(
    snapshot.orchestrator.name,
    'Saathi Priya Central Orchestrator'
  );
});

test('Snapshot contains App Registry information', () => {
  assert.deepEqual(
    snapshot.appRegistry,
    appRegistry.getRegistryInfo()
  );
});

test('Snapshot contains App Registration information', () => {
  assert.deepEqual(
    snapshot.appRegistration,
    appRegistration.getRegistrationInfo()
  );
});

test('Snapshot contains Tool Registry information', () => {
  assert.deepEqual(
    snapshot.toolRegistry,
    toolRegistry.getToolRegistryInfo()
  );
});

// 5. Temporary tool integration test

test('Temporary test tool can be registered', () => {
  const tool = toolRegistry.registerTool({
    toolId: 'orchestrator_test_tool',
    name: 'Orchestrator Test Tool',
    description: 'Temporary tool for testing registry information.',
    permissions: ['read:tasks'],
    enabled: true
  });

  assert.equal(tool.toolId, 'orchestrator_test_tool');
});

test('Orchestrator snapshot reports the updated tool count', () => {
  const result = orchestrator.getOrchestrationSnapshot();

  assert.equal(
    result.toolRegistry.totalTools,
    toolRegistry.listTools({ includeDisabled: true }).length
  );
});

test('Orchestrator snapshot reports enabled tool count', () => {
  const result = orchestrator.getOrchestrationSnapshot();

  assert.equal(
    result.toolRegistry.enabledTools,
    toolRegistry.listTools().length
  );
});

test('Tool execution remains disabled after tool registration', () => {
  const result = orchestrator.getOrchestrationSnapshot();

  assert.equal(result.toolRegistry.executionEnabled, false);
  assert.equal(
    result.orchestrator.capabilities.toolExecutionEnabled,
    false
  );
});

// 6. Snapshot consistency and safety

test('Snapshot contains all required sections', () => {
  const result = orchestrator.getOrchestrationSnapshot();

  assert.deepEqual(
    Object.keys(result).sort(),
    [
      'appRegistration',
      'appRegistry',
      'orchestrator',
      'toolRegistry'
    ].sort()
  );
});

test('Snapshot can be generated repeatedly', () => {
  const first = orchestrator.getOrchestrationSnapshot();
  const second = orchestrator.getOrchestrationSnapshot();

  assert.equal(first.orchestrator.status, second.orchestrator.status);
  assert.equal(
    first.toolRegistry.totalTools,
    second.toolRegistry.totalTools
  );
});

test('Orchestrator does not expose a tool execution function', () => {
  assert.equal(orchestrator.executeTool, undefined);
});

test('Orchestrator does not expose an automatic approval function', () => {
  assert.equal(orchestrator.approveTool, undefined);
});

test('Orchestrator exports both expected functions', () => {
  assert.equal(typeof orchestrator.getOrchestratorInfo, 'function');
  assert.equal(typeof orchestrator.getOrchestrationSnapshot, 'function');
});

// 7. Cleanup

test('Temporary test tool is removed successfully', () => {
  assert.equal(
    toolRegistry.unregisterTool('orchestrator_test_tool'),
    true
  );
});

test('Temporary test tool no longer exists', () => {
  assert.equal(
    toolRegistry.getTool('orchestrator_test_tool'),
    null
  );
});

console.log('\n==========================================');
console.log('ORCHESTRATOR TEST SUMMARY');
console.log('==========================================');
console.log(`PASSED: ${passed}`);
console.log(`FAILED: ${failed}`);
console.log(`TOTAL:  ${passed + failed}`);

if (failed === 0) {
  console.log('\nRESULT: ALL ORCHESTRATOR TESTS PASSED');
} else {
  console.log('\nRESULT: SOME ORCHESTRATOR TESTS FAILED');
}

console.log('==========================================\n');

if (failed > 0) {
  process.exitCode = 1;
}
