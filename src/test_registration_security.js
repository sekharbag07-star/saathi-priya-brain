/*
SAATHI PRIYA - REGISTRATION SECURITY TEST

Tests:
1. Registration request creation.
2. Invalid Malik session approval blocked.
3. Invalid Malik session registry registration blocked.
4. Valid Malik session approval.
5. Approved app registry entry.
6. Repeated review blocked.

Har run mein unique App ID use hoti hai.
Password input hidden rahega.
*/

const assert = require('assert');
const crypto = require('crypto');

const appRegistration = require('./modules/app_registration');
const appRegistry = require('./modules/app_registry');
const malikSessionStore = require('./security/malik_session_store');

function askHiddenPassword() {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY || !process.stdout.isTTY) {
      reject(new Error(
        'Hidden password input ke liye normal PowerShell terminal zaroori hai.'
      ));
      return;
    }

    const stdin = process.stdin;
    const stdout = process.stdout;

    stdout.write('Apna Malik password type karein (hidden): ');

    let password = '';

    function cleanup() {
      stdin.removeListener('data', onData);
      stdin.setRawMode(false);
      stdin.pause();
    }

    function onData(data) {
      const input = data.toString('utf8');

      if (input === '\u0003') {
        cleanup();
        stdout.write('\n');
        reject(new Error('Password input cancel kar diya gaya.'));
        return;
      }

      if (input === '\r' || input === '\n') {
        cleanup();
        stdout.write('\n');
        resolve(password);
        return;
      }

      if (input === '\u007f' || input === '\b') {
        password = password.slice(0, -1);
        return;
      }

      if (!/[\u0000-\u001f\u007f]/.test(input)) {
        password += input;
      }
    }

    stdin.setEncoding('utf8');
    stdin.resume();
    stdin.setRawMode(true);
    stdin.on('data', onData);
  });
}

async function runTests() {
  let passed = 0;
  let failed = 0;
  let malikSessionToken = null;

  function test(name, callback) {
    try {
      callback();
      passed++;
      console.log('PASS:', name);
    } catch (error) {
      failed++;
      console.log('FAIL:', name);
      console.log('Reason:', error.message);
    }
  }

  console.log('\nSAATHI PRIYA REGISTRATION SECURITY TEST');
  console.log('----------------------------------------');

  const uniqueId = crypto.randomUUID()
    .replace(/-/g, '')
    .slice(0, 12);

  const appId = `test_registration_${uniqueId}`;

  let request = null;

  test('Registration request creation', () => {
    request = appRegistration.createRegistrationRequest({
      appId,
      appName: 'Test Registration App',
      requestedPermissions: ['read:profile']
    });

    assert.strictEqual(request.status, 'pending');
    assert.ok(request.requestId);
  });

  test('Invalid Malik session cannot approve request', () => {
    assert.throws(() => {
      appRegistration.reviewRegistrationRequest(
        request.requestId,
        'approved',
        'invalid-session-token'
      );
    }, /Valid Malik session required/);
  });

  test('Invalid Malik session cannot register app', () => {
    assert.throws(() => {
      appRegistry.registerApprovedApp(
        {
          appId: `invalid_registry_${uniqueId}`,
          appName: 'Invalid Registry App',
          permissions: [],
          approvedBy: 'Malik'
        },
        'invalid-session-token'
      );
    }, /Valid Malik session required/);
  });

  try {
    const password = await askHiddenPassword();

    const session =
      await malikSessionStore.createMalikSession(password);

    assert.ok(session);
    assert.ok(session.token);

    malikSessionToken = session.token;

    passed++;
    console.log('PASS: Valid Malik session created for test');

  } catch (error) {
    failed++;
    console.log('FAIL: Valid Malik session creation');
    console.log('Reason:', error.message);
  }

  if (malikSessionToken && request) {
    test('Valid Malik session approves registration', () => {
      const result =
        appRegistration.reviewRegistrationRequest(
          request.requestId,
          'approved',
          malikSessionToken
        );

      assert.strictEqual(result.status, 'approved');
      assert.strictEqual(result.appId, request.appId);
      assert.ok(result.registeredApp);
    });

    test('Approved app exists in registry', () => {
      const registeredApp =
        appRegistry.getAppById(request.appId);

      assert.ok(registeredApp);
      assert.strictEqual(registeredApp.status, 'approved');
    });

    test('Repeated review of approved request is blocked', () => {
      assert.throws(() => {
        appRegistration.reviewRegistrationRequest(
          request.requestId,
          'approved',
          malikSessionToken
        );
      }, /pehle hi review ho chuki hai/);
    });

    malikSessionStore.revokeMalikSession(malikSessionToken);
    malikSessionToken = null;
  }

  console.log('\n----------------------------------------');
  console.log('PASSED:', passed);
  console.log('FAILED:', failed);
  console.log('TOTAL:', passed + failed);
  console.log('----------------------------------------');

  if (failed > 0) {
    process.exitCode = 1;
  }
}

runTests().catch(error => {
  console.error('TEST ERROR:', error.message);
  process.exitCode = 1;
});