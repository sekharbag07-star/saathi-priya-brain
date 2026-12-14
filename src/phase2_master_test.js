
/*
SAATHI PRIYA — PHASE 2 MASTER TEST RUNNER

Runs all existing Phase 2 test suites in separate Node processes.
Also checks JavaScript syntax across the project.

Server must be running for HTTP tests.
Secrets are not printed by this runner.
*/

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');

const TEST_SUITES = [
  {
    name: 'SQLite Database Tests',
    file: 'src/storage/test_database.js'
  },
  {
    name: 'Malik Session Store Security Tests',
    file: 'src/security/test_malik_session_store.js'
  },
  {
    name: 'Registration Security Tests',
    file: 'src/test_registration_security.js'
  },
  {
    name: 'Brain API and Malik Authentication HTTP Tests',
    file: 'src/test_security_api.js'
  },
  {
    name: 'Registration HTTP Security Tests',
    file: 'src/test_registration_http.js'
  }
];

let passedSuites = 0;
let failedSuites = 0;
let passedSyntax = 0;
let failedSyntax = 0;

function findJavaScriptFiles(directory) {
  const results = [];

  for (const entry of fs.readdirSync(directory, {
    withFileTypes: true
  })) {
    if (
      entry.name === 'node_modules' ||
      entry.name === '.git'
    ) {
      continue;
    }

    const fullPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      results.push(...findJavaScriptFiles(fullPath));
    } else if (
      entry.isFile() &&
      entry.name.endsWith('.js')
    ) {
      results.push(fullPath);
    }
  }

  return results;
}

function runSyntaxAudit() {
  console.log('\n========================================');
  console.log('PHASE 2 — JAVASCRIPT SYNTAX AUDIT');
  console.log('========================================');

  const files = findJavaScriptFiles(ROOT);

  for (const file of files) {
    const relativePath = path.relative(ROOT, file);

    const result = spawnSync(
      process.execPath,
      ['--check', file],
      {
        cwd: ROOT,
        encoding: 'utf8'
      }
    );

    if (result.status === 0 && !result.error) {
      passedSyntax++;
      console.log('PASS:', relativePath);
    } else {
      failedSyntax++;
      console.log('FAIL:', relativePath);

      if (result.stderr) {
        console.log(result.stderr.trim());
      }

      if (result.error) {
        console.log(result.error.message);
      }
    }
  }

  console.log('\nSyntax files checked:', files.length);
  console.log('Syntax passed:', passedSyntax);
  console.log('Syntax failed:', failedSyntax);
}

function runSuite(suite) {
  console.log('\n========================================');
  console.log('RUNNING:', suite.name);
  console.log('========================================\n');

  const fullPath = path.join(ROOT, suite.file);

  if (!fs.existsSync(fullPath)) {
    console.log('FAIL: Test file not found:', suite.file);
    failedSuites++;
    return;
  }

  const result = spawnSync(
    process.execPath,
    [fullPath],
    {
      cwd: ROOT,
      stdio: 'inherit',
      windowsHide: false
    }
  );

  if (result.error) {
    console.log('\nFAIL:', result.error.message);
    failedSuites++;
    return;
  }

  if (result.status === 0) {
    console.log('\nSUITE PASS:', suite.name);
    passedSuites++;
  } else {
    console.log('\nSUITE FAIL:', suite.name);
    console.log('Exit status:', result.status);
    failedSuites++;
  }
}

function main() {
  console.log('\n****************************************');
  console.log('SAATHI PRIYA — PHASE 2 MASTER TEST');
  console.log('****************************************');

  console.log('\nNote: HTTP tests require server on configured port.');
  console.log('Malik password prompts will remain hidden.');

  runSyntaxAudit();

  for (const suite of TEST_SUITES) {
    runSuite(suite);
  }

  console.log('\n****************************************');
  console.log('PHASE 2 MASTER TEST SUMMARY');
  console.log('****************************************');

  console.log('Test suites passed:', passedSuites);
  console.log('Test suites failed:', failedSuites);

  console.log('JavaScript syntax passed:', passedSyntax);
  console.log('JavaScript syntax failed:', failedSyntax);

  console.log('\nPreviously verified separately:');
  console.log('PASS: Malik session survives server restart.');

  const allPassed =
    failedSuites === 0 &&
    failedSyntax === 0 &&
    passedSuites === TEST_SUITES.length;

  if (allPassed) {
    console.log('\nRESULT: ALL MASTER TESTS PASSED');
  } else {
    console.log('\nRESULT: SOME TESTS NEED ATTENTION');
    process.exitCode = 1;
  }

  console.log('****************************************\n');
}

main();
