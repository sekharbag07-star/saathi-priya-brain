
/*
SAATHI PRIYA — CONSOLIDATED SECURITY API TEST

Tests:
1. Health API
2. Brain API authentication
3. Unknown route
4. Malik session protection
5. Malik login
6. Session verification
7. Malik logout
8. Revoked session rejection

Security:
- API key .env se read hoti hai.
- Malik password hidden input se liya jata hai.
- Password aur session token print nahi hote.
- Test ke baad session logout kiya jata hai.
*/

require('./config/dotenv_loader').loadDotEnv();

const readline = require('readline');

const BASE_URL = 'http://localhost:4000';
const API_KEY = process.env.BRAIN_API_KEY;

let passed = 0;
let failed = 0;
let sessionToken = null;

function pass(name) {
  passed++;
  console.log('PASS:', name);
}

function fail(name, details = '') {
  failed++;
  console.log('FAIL:', name, details);
}

async function request(path, options = {}) {
  return fetch(BASE_URL + path, options);
}

async function hiddenPasswordInput() {
  if (!process.stdin.isTTY || !process.stdin.setRawMode) {
    throw new Error('Hidden password input ke liye terminal zaroori hai.');
  }

  return new Promise((resolve, reject) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: true
    });

    let password = '';

    process.stdout.write('Apna Malik password type karein (hidden): ');

    process.stdin.setRawMode(true);
    process.stdin.resume();

    function cleanup() {
      process.stdin.setRawMode(false);
      rl.close();
    }

    process.stdin.on('data', function onData(data) {
      const key = data.toString();

      if (key === '\u0003') {
        cleanup();
        process.stdin.removeListener('data', onData);
        reject(new Error('Password input cancel kiya gaya.'));
        return;
      }

      if (key === '\r' || key === '\n') {
        cleanup();
        process.stdin.removeListener('data', onData);
        process.stdout.write('\n');
        resolve(password);
        return;
      }

      if (key === '\u0008' || key === '\u007f') {
        password = password.slice(0, -1);
        return;
      }

      if (key.length === 1) {
        password += key;
      }
    });
  });
}

async function runTests() {
  console.log('\nSAATHI PRIYA SECURITY API TEST');
  console.log('--------------------------------');

  if (!API_KEY) {
    console.log('ERROR: BRAIN_API_KEY .env mein nahi mili.');
    return;
  }

  // 1. Health API
  try {
    const res = await request('/health');
    const data = await res.json();

    if (res.status === 200 && data.success === true) {
      pass('Public Health API');
    } else {
      fail('Public Health API', 'Unexpected response');
    }
  } catch (error) {
    fail('Public Health API', error.message);
    console.log('Server reachable nahi hai. Test roka gaya.');
    return;
  }

  // 2. Brain API without API key
  try {
    const res = await request('/brain');

    if (res.status === 401) {
      pass('Brain API blocks missing API key');
    } else {
      fail('Brain API blocks missing API key', 'HTTP ' + res.status);
    }
  } catch (error) {
    fail('Brain API missing key test', error.message);
  }

  // 3. Brain API with wrong API key
  try {
    const res = await request('/brain', {
      headers: {
        Authorization: 'Bearer definitely-wrong-test-key'
      }
    });

    if (res.status === 401) {
      pass('Brain API blocks wrong API key');
    } else {
      fail('Brain API blocks wrong API key', 'HTTP ' + res.status);
    }
  } catch (error) {
    fail('Brain API wrong key test', error.message);
  }

  // 4. Brain API with correct API key
  try {
    const res = await request('/brain', {
      headers: {
        Authorization: 'Bearer ' + API_KEY
      }
    });

    const data = await res.json();

    if (
      res.status === 200 &&
      data.success === true &&
      data.brain &&
      data.brain.name === 'Saathi Priya'
    ) {
      pass('Brain API accepts correct API key');
    } else {
      fail('Brain API correct key test', 'Unexpected response');
    }
  } catch (error) {
    fail('Brain API correct key test', error.message);
  }

  // 5. Unknown route
  try {
    const res = await request('/this-route-does-not-exist');

    if (res.status === 404) {
      pass('Unknown route returns 404');
    } else {
      fail('Unknown route returns 404', 'HTTP ' + res.status);
    }
  } catch (error) {
    fail('Unknown route test', error.message);
  }

  // 6. Malik session without token
  try {
    const res = await request('/api/malik/session');

    if (res.status === 401) {
      pass('Malik session blocks missing token');
    } else {
      fail('Malik session blocks missing token', 'HTTP ' + res.status);
    }
  } catch (error) {
    fail('Missing Malik session test', error.message);
  }

  // 7. Malik login
  let password;

  try {
    password = await hiddenPasswordInput();

    const res = await request('/api/malik/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ password })
    });

    const data = await res.json();

    if (
      res.status === 200 &&
      data.success === true &&
      data.session &&
      typeof data.session.token === 'string'
    ) {
      sessionToken = data.session.token;
      pass('Malik login creates session');
    } else {
      fail(
        'Malik login creates session',
        'HTTP ' + res.status + '. Password ya rate limit check karein.'
      );
    }
  } catch (error) {
    fail('Malik login test', error.message);
  } finally {
    password = null;
  }

  // 8. Session verification
  if (sessionToken) {
    try {
      const res = await request('/api/malik/session', {
        headers: {
          'x-malik-session': sessionToken
        }
      });

      const data = await res.json();

      if (res.status === 200 && data.authenticated === true) {
        pass('Valid Malik session verification');
      } else {
        fail('Valid Malik session verification', 'HTTP ' + res.status);
      }
    } catch (error) {
      fail('Session verification test', error.message);
    }

    // 9. Malik logout
    try {
      const res = await request('/api/malik/logout', {
        method: 'POST',
        headers: {
          'x-malik-session': sessionToken
        }
      });

      const data = await res.json();

      if (res.status === 200 && data.success === true) {
        pass('Malik logout revokes session');
      } else {
        fail('Malik logout revokes session', 'HTTP ' + res.status);
      }
    } catch (error) {
      fail('Malik logout test', error.message);
    }

    // 10. Revoked token rejection
    try {
      const res = await request('/api/malik/session', {
        headers: {
          'x-malik-session': sessionToken
        }
      });

      if (res.status === 401) {
        pass('Revoked session token is rejected');
      } else {
        fail('Revoked session token is rejected', 'HTTP ' + res.status);
      }
    } catch (error) {
      fail('Revoked session test', error.message);
    }

    sessionToken = null;
  } else {
    console.log('SKIP: Session verification, logout and revoked-token tests.');
  }

  console.log('\n--------------------------------');
  console.log('PASSED:', passed);
  console.log('FAILED:', failed);
  console.log('TOTAL:', passed + failed);

  if (failed === 0) {
    console.log('RESULT: ALL EXECUTED TESTS PASSED');
  } else {
    console.log('RESULT: SOME TESTS FAILED');
  }

  console.log('--------------------------------');
}

runTests().catch(error => {
  console.error('Test runner error:', error.message);
});
