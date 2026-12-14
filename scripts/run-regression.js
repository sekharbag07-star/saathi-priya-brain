'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const root = path.resolve(__dirname, '..');
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'saathi-regression-'));
const databasePath = path.join(tempDir, 'regression.sqlite');
const suites = [
  ['SQLite database regression', 'src/storage/test_database.js'],
  ['Persistent Tool Registry regression', 'src/modules/test_tool_registry.js'],
  ['Central Orchestrator regression', 'src/modules/test_orchestrator.js']
];
let failures = 0;
try {
  for (const [name, relativePath] of suites) {
    process.stdout.write(`\n=== ${name} ===\n`);
    const result = spawnSync(process.execPath, [path.join(root, relativePath)], {
      cwd: root,
      env: { ...process.env, SAATHI_DB_PATH: databasePath },
      stdio: 'inherit',
      windowsHide: true
    });
    if (result.error || result.status !== 0) failures++;
  }
} finally {
  fs.rmSync(tempDir, { recursive: true, force: true });
}
process.stdout.write(`\nRegression suites: ${suites.length - failures}/${suites.length} passed.\n`);
process.exitCode = failures ? 1 : 0;
