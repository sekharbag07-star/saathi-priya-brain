
/*
SAATHI PRIYA — REGISTRATION HTTP SECURITY TEST

Checks:
1. API key protection.
2. Registration request creation.
3. Malik session protection.
4. Missing/invalid session rejection.
5. Malik login.
6. Authorized request listing and details.
7. Approval and rejection.
8. Repeated review protection.

Secrets are never printed.
Password input is hidden.
*/

require('./config/dotenv_loader').loadDotEnv();

const crypto = require('crypto');
const readline = require('readline');

const PORT = Number(process.env.PORT) || 4000;
const BASE_URL = `http://127.0.0.1:${PORT}`;

const API_KEY = process.env.BRAIN_API_KEY;

let passed = 0;
let failed = 0;
let malikSessionToken = null;

function test(name, condition, details = '') {
  if (condition) {
    passed++;
    console.log('PASS:', name);
  } else {
    failed++;
    console.log('FAIL:', name, details);
  }
}

function askHiddenPassword() {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY || !process.stdout.isTTY) {
      reject(new Error(
        'Normal PowerShell terminal required hai.'
      ));
      return;
    }

    const stdin = process.stdin;
    const stdout = process.stdout;

    let password = '';

    stdout.write('Apna Malik password type karein (hidden): ');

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
        reject(new Error('Password input cancel hua.'));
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

async function request(path, options = {}) {
  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      ...(options.headers || {})
    }
  });

  let body = {};

  try {
    body = await response.json();
  } catch {
    body = {};
  }

  return {
    status: response.status,
    headers: response.headers,
    body
  };
}

async function runTests() {
  console.log('\nSAATHI PRIYA REGISTRATION HTTP SECURITY TEST');
  console.log('--------------------------------------------');

  if (!API_KEY) {
    console.log('STOP: BRAIN_API_KEY .env mein available nahi hai.');
    process.exitCode = 1;
    return;
  }

  // Server availability
  try {
    const health = await request('/health');

    test(
      'Server health endpoint',
      health.status === 200
    );
  } catch {
    console.log('STOP: Server connect nahi hua.');
    console.log('Pehle doosri PowerShell window mein server start karo.');
    process.exitCode = 1;
    return;
  }

  const unique = crypto.randomUUID().replace(/-/g, '').slice(0, 10);

  const firstApp = {
    appId: `http_test_${unique}`,
    appName: 'Registration HTTP Test App',
    requestedPermissions: ['read:profile']
  };

  const secondApp = {
    appId: `reject_test_${unique}`,
    appName: 'Registration Rejection Test App',
    requestedPermissions: ['read:profile']
  };

  const registrationPath = '/api/registration/requests';

  // API key protection
  const missingKey = await request(registrationPath, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(firstApp)
  });

  test(
    'Missing API key blocked',
    missingKey.status === 401
  );

  const wrongKey = await request(registrationPath, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer invalid-test-key'
    },
    body: JSON.stringify(firstApp)
  });

  test(
    'Invalid API key blocked',
    wrongKey.status === 401
  );

  // Correct API key
  const createFirst = await request(registrationPath, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${API_KEY}`
    },
    body: JSON.stringify(firstApp)
  });

  const firstRequestId =
    createFirst.body.registration?.requestId;

  test(
    'Valid API key creates registration request',
    createFirst.status === 201 &&
    Boolean(firstRequestId) &&
    createFirst.body.registration?.status === 'pending'
  );

  if (!firstRequestId) {
    console.log('Request creation failed; dependent tests stopped.');
    process.exitCode = 1;
    return;
  }

  const detailPath =
    `${registrationPath}/${firstRequestId}`;

  const reviewPath =
    `${detailPath}/review`;

  const apiHeaders = {
    Authorization: `Bearer ${API_KEY}`,
    'Content-Type': 'application/json'
  };

  // Malik session protection
  const listWithoutSession = await request(registrationPath, {
    headers: apiHeaders
  });

  test(
    'Request list blocked without Malik session',
    listWithoutSession.status === 401
  );

  const detailWithoutSession = await request(detailPath, {
    headers: apiHeaders
  });

  test(
    'Request details blocked without Malik session',
    detailWithoutSession.status === 401
  );

  const reviewWithoutSession = await request(reviewPath, {
    method: 'POST',
    headers: apiHeaders,
    body: JSON.stringify({ decision: 'approved' })
  });

  test(
    'Approval blocked without Malik session',
    reviewWithoutSession.status === 401
  );

  const invalidSession = await request(registrationPath, {
    headers: {
      ...apiHeaders,
      'x-malik-session': 'invalid-test-session'
    }
  });

  test(
    'Invalid Malik session blocked',
    invalidSession.status === 401
  );

  // Malik login
  const password = await askHiddenPassword();

  const login = await request('/api/malik/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password })
  });

  test(
    'Malik login successful',
    login.status === 200 &&
    login.body.authenticated === true &&
    Boolean(login.body.session?.token)
  );

  if (login.status !== 200 || !login.body.session?.token) {
    console.log('Login unsuccessful. Remaining session tests stopped.');
    process.exitCode = 1;
    return;
  }

  malikSessionToken = login.body.session.token;

  // Authorized list
  const sessionHeaders = {
    ...apiHeaders,
    'x-malik-session': malikSessionToken
  };

  const listWithSession = await request(registrationPath, {
    headers: sessionHeaders
  });

  test(
    'Valid Malik session can list requests',
    listWithSession.status === 200 &&
    Array.isArray(listWithSession.body.requests)
  );

  test(
    'Request list response is not cached',
    listWithSession.headers.get('cache-control')?.includes('no-store')
  );

  // Authorized detail
  const detailWithSession = await request(detailPath, {
    headers: sessionHeaders
  });

  test(
    'Valid Malik session can view request details',
    detailWithSession.status === 200 &&
    detailWithSession.body.registration?.requestId === firstRequestId
  );

  // Invalid decision
  const invalidDecision = await request(reviewPath, {
    method: 'POST',
    headers: sessionHeaders,
    body: JSON.stringify({ decision: 'maybe' })
  });

  test(
    'Invalid review decision rejected',
    invalidDecision.status === 400
  );

  // Approval
  const approval = await request(reviewPath, {
    method: 'POST',
    headers: sessionHeaders,
    body: JSON.stringify({ decision: 'approved' })
  });

  test(
    'Valid Malik session can approve registration',
    approval.status === 200 &&
    approval.body.registration?.status === 'approved' &&
    Boolean(approval.body.registration?.registeredApp)
  );

  // Repeated approval
  const repeatedApproval = await request(reviewPath, {
    method: 'POST',
    headers: sessionHeaders,
    body: JSON.stringify({ decision: 'approved' })
  });

  test(
    'Repeated approval is blocked',
    repeatedApproval.status === 400
  );

  // Create a second request to test rejection
  const createSecond = await request(registrationPath, {
    method: 'POST',
    headers: apiHeaders,
    body: JSON.stringify(secondApp)
  });

  const secondRequestId =
    createSecond.body.registration?.requestId;

  test(
    'Second registration request created',
    createSecond.status === 201 && Boolean(secondRequestId)
  );

  if (secondRequestId) {
    const rejection = await request(
      `${registrationPath}/${secondRequestId}/review`,
      {
        method: 'POST',
        headers: sessionHeaders,
        body: JSON.stringify({ decision: 'rejected' })
      }
    );

    test(
      'Valid Malik session can reject registration',
      rejection.status === 200 &&
      rejection.body.registration?.status === 'rejected'
    );
  }

  // Logout
  const logout = await request('/api/malik/logout', {
    method: 'POST',
    headers: {
      'x-malik-session': malikSessionToken
    }
  });

  test(
    'Malik logout successful',
    logout.status === 200
  );

  const afterLogout = await request(registrationPath, {
    headers: sessionHeaders
  });

  test(
    'Revoked session blocked after logout',
    afterLogout.status === 401
  );

  malikSessionToken = null;

  console.log('\n--------------------------------------------');
  console.log('PASSED:', passed);
  console.log('FAILED:', failed);
  console.log('TOTAL:', passed + failed);
  console.log('--------------------------------------------');

  if (failed > 0) {
    process.exitCode = 1;
  }
}

runTests().catch(error => {
  console.error('HTTP TEST ERROR:', error.message);

  // Try to revoke the test session if an unexpected error occurs.
  if (malikSessionToken) {
    console.log('Test session cleanup ke liye logout manually verify karna hoga.');
  }

  process.exitCode = 1;
});
