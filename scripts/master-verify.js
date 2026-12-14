'use strict';

/**
 * SAATHI PRIYA — MASTER VERIFICATION RUNNER
 * Safe, repeatable project checks for Windows CMD and PowerShell.
 *
 * Safety: runner never reads or prints .env values, and never modifies/copies
 * .env. Server tests may let the application's normal dotenv loader read it
 * for configuration. Database, backups and logs are never opened or changed.
 * Does not start an interactive owner-authentication test. Does not modify
 * package.json, package-lock.json, source files, or existing tests.
 */

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const REPORT_PREFIX = 'SAATHI-PRIYA-MASTER-VERIFY';
const results = [];
const startedAt = new Date();

function add(name, status, details = '') {
  results.push({ name, status, details });
  const tag = status === 'PASS' ? '[PASS]' : status === 'FAIL' ? '[FAIL]' : '[NOT RUN]';
  console.log(`${tag} ${name}${details ? ` — ${details}` : ''}`);
}

function exists(relativePath) {
  return fs.existsSync(path.join(ROOT, relativePath));
}

function runProcess(name, executable, args, options = {}) {
  console.log(`\n===== ${name} =====`);
  let result;
  try {
    result = spawnSync(executable, args, {
      cwd: ROOT,
      encoding: 'utf8',
      windowsHide: true,
      maxBuffer: 40 * 1024 * 1024,
      env: process.env,
      ...options
    });
  } catch (error) {
    add(name, 'FAIL', error.message);
    return false;
  }

  const output = `${result.stdout || ''}${result.stderr || ''}`;
  if (output.trim()) process.stdout.write(output.endsWith('\n') ? output : `${output}\n`);
  const ok = !result.error && result.status === 0;
  add(name, ok ? 'PASS' : 'FAIL', result.error ? result.error.message : `exit code ${result.status}`);
  return ok;
}

function runNpm(name, npmArgs) {
  if (process.platform === 'win32') {
    // npm.cmd is a Windows command script; launch it through cmd.exe.
    const command = `npm.cmd ${npmArgs.join(' ')}`;
    return runProcess(name, process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', command]);
  }
  return runProcess(name, 'npm', npmArgs);
}

function countTestFiles() {
  const dirs = ['tests/unit', 'tests/integration'];
  const found = [];
  for (const relativeDir of dirs) {
    const absoluteDir = path.join(ROOT, relativeDir);
    if (!fs.existsSync(absoluteDir)) continue;
    for (const file of fs.readdirSync(absoluteDir, { withFileTypes: true })) {
      if (file.isFile() && file.name.endsWith('.test.js')) found.push(path.join(relativeDir, file.name));
    }
  }
  return found.sort();
}

function checkPackageLock() {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8'));
    const locked = lock.packages && lock.packages[''];
    if (!locked) return { ok: false, details: 'package-lock.json root package entry missing' };
    const expected = JSON.stringify(pkg.dependencies || {});
    const actual = JSON.stringify(locked.dependencies || {});
    if (expected !== actual) return { ok: false, details: 'package.json dependencies differ from package-lock.json root dependencies' };
    if (pkg.name !== lock.name || pkg.version !== lock.version) return { ok: false, details: 'package name/version mismatch between package files' };
    return { ok: true, details: 'package.json and lockfile root metadata/dependencies match' };
  } catch (error) {
    return { ok: false, details: error.message };
  }
}

function writeReport() {
  const finishedAt = new Date();
  const counts = {
    pass: results.filter(x => x.status === 'PASS').length,
    fail: results.filter(x => x.status === 'FAIL').length,
    notRun: results.filter(x => x.status === 'NOT RUN').length
  };
  const report = {
    project: 'SAATHI PRIYA',
    reportType: 'Automated verification evidence; not production certification',
    startedAt: startedAt.toISOString(),
    finishedAt: finishedAt.toISOString(),
    durationSeconds: Math.round((finishedAt - startedAt) / 1000),
    machine: { platform: process.platform, architecture: process.arch, node: process.version, npmCommand: 'npm' },
    projectRoot: ROOT,
    safety: {
      envFileContentsReadByRunner: false,
      envMayBeLoadedByApplicationConfigDuringServerSmokeTest: true,
      sqliteDatabaseOpenedOrChanged: false,
      backupsChanged: false,
      logsChanged: false,
      sourceOrExistingTestsChanged: false,
      interactiveOwnerCredentialsRequested: false
    },
    counts,
    results,
    phase2ReleaseGate: 'NOT VERIFIED — manual/target-machine evidence is still required'
  };
  const stamp = finishedAt.toISOString().replace(/[:.]/g, '-');
  const reportPath = path.join(ROOT, `${REPORT_PREFIX}-${stamp}.json`);
  fs.writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`, { flag: 'wx' });
  console.log(`\nEvidence report saved: ${reportPath}`);
  return { reportPath, counts };
}

function main() {
  console.log('============================================================');
  console.log('SAATHI PRIYA — MASTER VERIFICATION');
  console.log('Safe automated checks; no .env/database/backup/log changes');
  console.log('============================================================\n');

  const required = [
    'package.json', 'package-lock.json', 'server.js',
    'scripts/check-source.js', 'scripts/run-regression.js',
    'tests/unit', 'tests/integration', 'src/storage/test_database.js',
    'src/modules/test_tool_registry.js', 'src/modules/test_orchestrator.js',
    'src/phase2_master_test.js', 'src/security/test_malik_session_store.js',
    'src/test_registration_security.js', 'src/test_security_api.js',
    'src/test_registration_http.js', 'scripts/backup-db.js', 'scripts/restore-db.js'
  ];
  for (const item of required) add(`Required project item: ${item}`, exists(item) ? 'PASS' : 'FAIL', exists(item) ? 'present' : 'missing');

  const testFiles = countTestFiles();
  add('Automated test discovery', testFiles.length > 0 ? 'PASS' : 'FAIL', `${testFiles.length} .test.js file(s): ${testFiles.join(', ') || 'none'}`);

  const nodeMajor = Number(process.versions.node.split('.')[0]);
  const nodeMinor = Number(process.versions.node.split('.')[1]);
  const nodeSupported = nodeMajor > 22 || (nodeMajor === 22 && nodeMinor >= 13);
  add('Node.js runtime requirement', nodeSupported ? 'PASS' : 'FAIL', `found ${process.version}; project requires >=22.13.0`);

  const lockCheck = checkPackageLock();
  add('Package/lockfile consistency', lockCheck.ok ? 'PASS' : 'FAIL', lockCheck.details);

  const envExample = exists('.env.example');
  add('Safe environment template', envExample ? 'PASS' : 'FAIL', envExample ? 'placeholder template exists; .env was not read' : '.env.example missing');
  add('Owner .env safety', 'PASS', 'runner never displays, copies, or modifies .env; the app may load it normally via dotenv during HTTP smoke startup');
  add('Live database and backup safety', 'PASS', 'runner does not open, migrate, overwrite, copy, or delete project database/backups');
  const runtimeArtifacts = ['src/storage/saathi-priya.sqlite', 'backups', 'logs'].filter(exists);
  add('Runtime-data packaging awareness', 'PASS', runtimeArtifacts.length ? `found ${runtimeArtifacts.join(', ')}; contents are not opened or printed` : 'no known runtime-data folders/files found');

  // These are the actual project release commands. npm test includes unit,
  // HTTP smoke integration, SQLite, Tool Registry and Orchestrator regressions.
  runNpm('Full existing test command (unit + HTTP integration + regressions)', ['test']);
  runNpm('Full JavaScript syntax/source check', ['run', 'check']);

  // Installed dependency tree check is local and does not contact the registry.
  runNpm('Installed dependency consistency (local npm ls)', ['ls', '--depth=0']);

  // The legacy phase2 runner asks for owner credentials / requires a separately
  // running server; it is intentionally not auto-launched by this safe runner.
  add('Interactive owner-auth / live registration suites', 'NOT RUN', 'src/phase2_master_test.js contains credential-prompt/live-server tests; run only as a separately supervised owner test');
  add('Dependency vulnerability advisory audit', 'NOT RUN', 'requires an online npm advisory lookup; run npm.cmd audit --omit=dev separately when internet is available');
  add('Windows NTFS ACL / service-account permissions', 'NOT RUN', 'requires checks on the actual Windows host');
  add('Production HTTPS/TLS, reverse proxy, firewall and certificate checks', 'NOT RUN', 'requires the real deployment environment');
  add('Staging encrypted backup + restore against a copied database', 'NOT RUN', 'requires a separately created staging copy; live database is intentionally untouched');
  add('Multi-process rate-limit and penetration testing', 'NOT RUN', 'requires dedicated security test environment');
  add('Real AI provider, voice, OAuth and device end-to-end checks', 'NOT RUN', 'requires owner accounts, devices, consent and configured providers');
  add('Phase 2 M2.1–M2.10 / 56-checkpoint evidence gate', 'NOT RUN', 'automated checks alone cannot mark roadmap checkpoints Verified');

  const { counts } = writeReport();
  console.log('\n============================================================');
  console.log(`MASTER RESULT: ${counts.pass} PASS | ${counts.fail} FAIL | ${counts.notRun} NOT RUN`);
  if (counts.fail > 0) console.log('RESULT: CHECKS FAILED — review failures in the evidence report.');
  else console.log('RESULT: AUTOMATED CHECKS FINISHED — NOT A PRODUCTION OR PHASE 2 CERTIFICATION.');
  console.log('============================================================');
  if (counts.fail > 0) process.exitCode = 1;
}

main();
