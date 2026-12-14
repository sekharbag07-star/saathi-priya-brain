
/*
SAATHI PRIYA - MALIK SESSION STORE TEST SUITE
*/

const sessionStore = require('./malik_session_store');
const credentials = require('./malik_credentials');

let passed = 0;
let failed = 0;
let realPassword = '';

function test(name, condition) {
  if (condition) {
    passed++;
    console.log('PASS:', name);
  } else {
    failed++;
    console.log('FAIL:', name);
  }
}

function askHiddenPassword() {
  return new Promise((resolve, reject) => {
    const input = process.stdin;

    if (!input.isTTY || typeof input.setRawMode !== 'function') {
      reject(new Error('Normal PowerShell terminal mein test run karein.'));
      return;
    }

    let password = '';
    let completed = false;

    process.stdout.write(
      'Apna Malik password type karein (screen blank rahegi): '
    );

    input.setRawMode(true);
    input.resume();

    function cleanup() {
      input.removeListener('data', handleInput);
      input.setRawMode(false);
      input.pause();
    }

    function handleInput(data) {
      const character = data.toString('utf8');

      if (character === '\u0003') {
        completed = true;
        cleanup();
        process.stdout.write('\n');
        reject(new Error('Test cancel kar diya gaya.'));
        return;
      }

      if (character === '\r' || character === '\n') {
        completed = true;
        cleanup();
        process.stdout.write('\n');
        resolve(password);
        return;
      }

      if (character === '\u007f' || character === '\b') {
        password = password.slice(0, -1);
        return;
      }

      if (character.length === 1 && character >= ' ') {
        password += character;
      }
    }

    input.on('data', handleInput);
  });
}

async function runTests() {
  console.log('\n======================================');
  console.log('SAATHI PRIYA - MALIK SESSION TESTS');
  console.log('======================================\n');

  test(
    'Malik credential configured',
    credentials.isMalikCredentialConfigured() === true
  );

  test(
    'Password hash configuration available',
    typeof credentials.getMalikPasswordHash() === 'string'
  );

  let missingPasswordRejected = false;

  try {
    await sessionStore.createMalikSession('');
  } catch (error) {
    missingPasswordRejected = true;
  }

  test('Missing password rejected', missingPasswordRejected);

  let wrongPasswordRejected = false;

  try {
    await sessionStore.createMalikSession(
      'Wrong-Demo-Password-2026!'
    );
  } catch (error) {
    wrongPasswordRejected = true;
  }

  test('Wrong password rejected', wrongPasswordRejected);

  test(
    'Failed login creates no session',
    sessionStore.getActiveSessionCount() === 0
  );

  test(
    'Missing session token rejected',
    sessionStore.verifyMalikSession('').authenticated === false
  );

  test(
    'Invalid session token rejected',
    sessionStore.verifyMalikSession('invalid-demo-token').authenticated === false
  );

  realPassword = await askHiddenPassword();

  let loginResult = null;
  let loginSucceeded = false;

  try {
    loginResult = await sessionStore.createMalikSession(realPassword);
    loginSucceeded = true;
  } catch (error) {
    loginSucceeded = false;
  }

  test('Correct Malik password accepted', loginSucceeded);

  if (!loginSucceeded || !loginResult) {
    console.log('\nSuccessful login test nahi ho saka.');
    return;
  }

  const token = loginResult.token;

  test(
    'Session token is 64-character hexadecimal',
    typeof token === 'string' && /^[a-f0-9]{64}$/i.test(token)
  );

  const validSession = sessionStore.verifyMalikSession(token);

  test(
    'Valid session authenticated',
    validSession.authenticated === true
  );

  test(
    'Session has expiry information',
    typeof validSession.session?.expiresAt === 'string' &&
    !Number.isNaN(Date.parse(validSession.session.expiresAt))
  );

  test(
    'Active session count is one',
    sessionStore.getActiveSessionCount() === 1
  );

  test(
    'Wrong token cannot access session',
    sessionStore.verifyMalikSession('another-invalid-token').authenticated === false
  );

  const logoutResult = sessionStore.revokeMalikSession(token);

  test('Session logout successful', logoutResult === true);

  test(
    'Revoked session rejected',
    sessionStore.verifyMalikSession(token).authenticated === false
  );

  test(
    'Second logout rejected',
    sessionStore.revokeMalikSession(token) === false
  );

  test(
    'Active session count returns to zero',
    sessionStore.getActiveSessionCount() === 0
  );
}

runTests()
  .catch(error => {
    console.log('\nTEST ERROR:', error.message);
    failed++;
  })
  .finally(() => {
    realPassword = '';

    console.log('\n======================================');
    console.log('TEST SUMMARY');
    console.log('======================================');
    console.log('PASSED:', passed);
    console.log('FAILED:', failed);
    console.log('TOTAL:', passed + failed);

    if (failed === 0 && passed === 17) {
      console.log('\nRESULT: ALL TESTS PASSED');
    } else {
      console.log('\nRESULT: SOME TESTS NEED ATTENTION');
      process.exitCode = 1;
    }
  });
