'use strict';

/**
 * Saathi Priya isolated test orchestrator.
 *
 * Hinglish documentation:
 * - Project ki asli .env file kabhi load nahi hoti.
 * - Child processes ko controlled environment milta hai.
 * - Database, audit aur user-profile paths temporary hote hain.
 * - Test groups sequentially execute hote hain.
 * - Ek group fail hone par bhi baaki groups execute hote hain.
 * - Har group ke execution par timeout lagu hota hai.
 * - Kisi bhi test ya cleanup failure par exit code 1 hota hai.
 */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const projectRoot = path.resolve(__dirname, '..');
const TEST_TIMEOUT_MS = 5 * 60 * 1000;

const results = [];

function createTestEnvironment(temporaryDirectory) {
  const isolatedDirectories = {
    userProfile: path.join(temporaryDirectory, 'user-profile'),
    appData: path.join(temporaryDirectory, 'app-data'),
    localAppData: path.join(temporaryDirectory, 'local-app-data'),
    home: path.join(temporaryDirectory, 'home')
  };

  for (const directory of Object.values(isolatedDirectories)) {
    fs.mkdirSync(directory, { recursive: true });
  }

  const environment = {};

  const inheritedNames = [
    'PATH',
    'SystemRoot',
    'WINDIR',
    'ComSpec',
    'PATHEXT'
  ];

  for (const name of inheritedNames) {
    if (process.env[name]) {
      environment[name] = process.env[name];
    }
  }

  return {
    ...environment,
    NODE_ENV: 'test',
    AI_PROVIDER: 'none',
    BRAIN_API_KEY: 'saathi-test-only-key',
    SAATHI_DISABLE_DOTENV: '1',
    DOTENV_CONFIG_PATH: path.join(
      temporaryDirectory,
      'dotenv-disabled.test-env'
    ),
    SAATHI_DB_PATH: path.join(
      temporaryDirectory,
      'default-test.sqlite'
    ),
    SAATHI_AUDIT_LOG_PATH: path.join(
      temporaryDirectory,
      'security-audit.log'
    ),
    USERPROFILE: isolatedDirectories.userProfile,
    APPDATA: isolatedDirectories.appData,
    LOCALAPPDATA: isolatedDirectories.localAppData,
    HOME: isolatedDirectories.home,
    TEMP: temporaryDirectory,
    TMP: temporaryDirectory
  };
}

function collectTestFiles(directory) {
  const base = path.join(projectRoot, directory);

  if (!fs.existsSync(base)) {
    return [];
  }

  const entries = fs.readdirSync(base, {
    withFileTypes: true
  });

  const files = [];

  for (const entry of entries) {
    const fullPath = path.join(base, entry.name);

    if (entry.isDirectory()) {
      files.push(
        ...collectTestFiles(
          path.relative(projectRoot, fullPath)
        )
      );
      continue;
    }

    if (
      entry.isFile() &&
      entry.name.endsWith('.test.js')
    ) {
      files.push(fullPath);
    }
  }

  return files.sort();
}

function runSuite(name, args, environment) {
  process.stdout.write(`\n=== ${name} ===\n`);

  let result;

  try {
    result = spawnSync(process.execPath, args, {
      cwd: projectRoot,
      env: environment,
      stdio: 'inherit',
      windowsHide: true,
      timeout: TEST_TIMEOUT_MS
    });
  } catch (error) {
    results.push({
      name,
      ok: false,
      detail: `Spawn exception: ${error.message}`
    });

    process.stderr.write(
      `${name} FAILED: ${error.message}\n`
    );

    return false;
  }

  if (result.error) {
    const detail = result.error.code === 'ETIMEDOUT'
      ? `Timed out after ${TEST_TIMEOUT_MS / 1000} seconds`
      : result.error.message;

    results.push({
      name,
      ok: false,
      detail
    });

    process.stderr.write(
      `${name} FAILED: ${detail}\n`
    );

    return false;
  }

  if (result.status !== 0) {
    const detail = result.status === null
      ? `Terminated by signal ${result.signal || 'unknown'}`
      : `Exit code ${result.status}`;

    results.push({
      name,
      ok: false,
      detail
    });

    process.stderr.write(
      `${name} FAILED: ${detail}\n`
    );

    return false;
  }

  results.push({
    name,
    ok: true,
    detail: 'exit 0'
  });

  return true;
}

function registerSkipped(name) {
  results.push({
    name,
    ok: true,
    skipped: true,
    detail: 'No automated test files'
  });
}

function printSummary() {
  const passed = results.filter(
    item => item.ok && !item.skipped
  ).length;

  const failed = results.filter(
    item => !item.ok
  ).length;

  const skipped = results.filter(
    item => item.skipped
  ).length;

  process.stdout.write('\n=== TEST SUMMARY ===\n');

  for (const item of results) {
    const status = !item.ok
      ? 'FAIL'
      : item.skipped
        ? 'SKIP'
        : 'PASS';

    process.stdout.write(
      `${status} | ${item.name} | ${item.detail}\n`
    );
  }

  process.stdout.write(
    `\nPassed groups: ${passed}; ` +
    `failed groups: ${failed}; ` +
    `skipped groups: ${skipped}.\n`
  );

  if (failed > 0) {
    process.exitCode = 1;
    process.stderr.write(
      '\nSome test groups failed. Review the report above.\n'
    );
  } else {
    process.stdout.write(
      '\nAll available isolated test suites passed.\n'
    );
  }
}

function main(temporaryDirectory) {
  const environment = createTestEnvironment(
    temporaryDirectory
  );

  const groups = [
    ['Unit', 'tests/unit'],
    ['Integration', 'tests/integration'],
    ['Security', 'tests/security'],
    ['End-to-end', 'tests/end-to-end']
  ];

  for (const [name, directory] of groups) {
    const files = collectTestFiles(directory);

    if (files.length === 0) {
      registerSkipped(`${name} tests`);
      continue;
    }

    runSuite(
      `${name} tests (${files.length} files)`,
      [
        '--test',
        '--test-concurrency=1',
        ...files
      ],
      environment
    );
  }

  const regressionRunner = path.join(
    projectRoot,
    'scripts',
    'run-regression.js'
  );

  runSuite(
    'Legacy regression checks',
    [regressionRunner],
    environment
  );

  printSummary();
}

let temporaryDirectory = null;

try {
  temporaryDirectory = fs.mkdtempSync(
    path.join(os.tmpdir(), 'saathi-test-run-')
  );

  main(temporaryDirectory);
} catch (error) {
  process.exitCode = 1;

  process.stderr.write(
    `\nTEST RUNNER ERROR: ${error.stack || error.message}\n`
  );
} finally {
  if (temporaryDirectory) {
    try {
      fs.rmSync(temporaryDirectory, {
        recursive: true,
        force: true
      });

      process.stdout.write(
        '\nTemporary test directory cleaned successfully.\n'
      );
    } catch (error) {
      process.exitCode = 1;

      process.stderr.write(
        `\nCLEANUP ERROR: ${error.message}\n`
      );
    }
  }
}
