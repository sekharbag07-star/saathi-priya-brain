'use strict';

// One-command, isolated test orchestrator. It never loads the project's .env.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'saathi-test-run-'));
const env = {};
for (const key of ['PATH', 'SystemRoot', 'WINDIR', 'TEMP', 'TMP', 'ComSpec', 'PATHEXT']) {
  if (process.env[key]) env[key] = process.env[key];
}
Object.assign(env, {
  NODE_ENV: 'test', AI_PROVIDER: 'none', BRAIN_API_KEY: 'saathi-test-only-key',
  SAATHI_DISABLE_DOTENV: '1',
  DOTENV_CONFIG_PATH: path.join(temp, 'dotenv-disabled.test-env'),
  SAATHI_DB_PATH: path.join(temp, 'saathi-test.sqlite'),
  SAATHI_AUDIT_LOG_PATH: path.join(temp, 'security-audit.log')
});

const results = [];
function collect(dir) {
  const base = path.join(root, dir);
  if (!fs.existsSync(base)) return [];
  return fs.readdirSync(base, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(base, entry.name);
    if (entry.isDirectory()) return collect(path.relative(root, full));
    return entry.isFile() && entry.name.endsWith('.test.js') ? [full] : [];
  }).sort();
}
function run(name, args) {
  process.stdout.write(`\\n=== ${name} ===\\n`);
  const result = spawnSync(process.execPath, args, { cwd: root, env, stdio: 'inherit', windowsHide: true });
  const ok = !result.error && result.status === 0;
  results.push({ name, ok, detail: result.error ? result.error.message : `exit ${result.status}` });
  if (!ok) process.stderr.write(`${name} FAILED (${results.at(-1).detail})\\n`);
}
try {
  const groups = [
    ['Unit', collect('tests/unit')],
    ['Integration', collect('tests/integration')],
    ['Security', collect('tests/security')],
    ['End-to-end', collect('tests/end-to-end')]
  ];
  for (const [name, files] of groups) {
    if (files.length) run(`${name} tests (${files.length} files)`, ['--test', '--test-concurrency=1', ...files]);
    else { results.push({ name: `${name} tests`, ok: true, skipped: true, detail: 'no automated test files' }); }
  }
  run('Legacy regression checks', [path.join(root, 'scripts/run-regression.js')]);
  const passed = results.filter(x => x.ok && !x.skipped).length;
  const failed = results.filter(x => !x.ok).length;
  const skipped = results.filter(x => x.skipped).length;
  process.stdout.write('\\n=== TEST SUMMARY ===\\n');
  for (const item of results) process.stdout.write(`${item.ok ? (item.skipped ? 'SKIP' : 'PASS') : 'FAIL'}  ${item.name} — ${item.detail}\\n`);
  process.stdout.write(`\\nPassed groups: ${passed}; failed groups: ${failed}; skipped groups: ${skipped}.\\n`);
  if (failed) process.exitCode = 1;
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
