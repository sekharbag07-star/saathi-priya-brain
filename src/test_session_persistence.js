
/*
SAATHI PRIYA — SESSION RESTART PERSISTENCE TEST

Modes:
  create  = Login and temporarily save the session token.
  verify  = Verify the same token after server restart, then logout.

Raw session token is never printed or stored in the project folder.
*/

const fs = require('fs');
const os = require('os');
const path = require('path');

const TEMP_TOKEN_FILE = path.join(
  os.tmpdir(),
  'saathi-priya-session-persistence-test.json'
);

const BASE_URL = 'http://localhost:4000';

function askHiddenPassword(question) {
  return new Promise((resolve, reject) => {
    const input = process.stdin;
    const output = process.stdout;

    if (!input.isTTY || typeof input.setRawMode !== 'function') {
      reject(new Error('Hidden password input ke liye normal CMD/PowerShell terminal use karein.'));
      return;
    }

    let password = '';

    output.write(question);
    input.setRawMode(true);
    input.resume();
    input.setEncoding('utf8');

    function cleanup() {
      input.removeListener('data', onData);
      input.setRawMode(false);
      input.pause();
      output.write('\n');
    }

    function onData(char) {
      if (char === '\u0003') {
        cleanup();
        reject(new Error('Test cancel kar diya gaya.'));
        return;
      }

      if (char === '\r' || char === '\n') {
        cleanup();
        resolve(password);
        return;
      }

      if (char === '\u0008' || char === '\u007f') {
        password = password.slice(0, -1);
        return;
      }

      password += char;
    }

    input.on('data', onData);
  });
}

async function createSession() {
  if (fs.existsSync(TEMP_TOKEN_FILE)) {
    throw new Error('Purani temporary test file maujood hai. Pehle verify mode chalayein.');
  }

  const password = await askHiddenPassword('Malik password type karein (screen par nahi dikhega): ');

  try {
    const response = await fetch(`${BASE_URL}/api/malik/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password })
    });

    const data = await response.json();

    if (!response.ok || !data.success || !data.session || !data.session.token) {
      throw new Error(data.message || `Login failed: HTTP ${response.status}`);
    }

    fs.writeFileSync(
      TEMP_TOKEN_FILE,
      JSON.stringify({ token: data.session.token }),
      { encoding: 'utf8', mode: 0o600, flag: 'wx' }
    );

    console.log('PASS: Malik login successful.');
    console.log('PASS: Session token temporary folder mein safely rakha gaya.');
    console.log('Token screen par nahi dikhaya gaya.');
    console.log('Ab server band karke dobara start karna hai.');
  } finally {
    // Password ko memory reference se hata do.
    // JavaScript strings ko guaranteed secure erase nahi kar sakta.
  }
}

async function verifySession() {
  if (!fs.existsSync(TEMP_TOKEN_FILE)) {
    throw new Error('Temporary token file nahi mili. Pehle create mode chalayein.');
  }

  let token;

  try {
    const saved = JSON.parse(fs.readFileSync(TEMP_TOKEN_FILE, 'utf8'));
    token = saved.token;

    if (typeof token !== 'string' || token.length === 0) {
      throw new Error('Temporary session data invalid hai.');
    }

    const response = await fetch(`${BASE_URL}/api/malik/session`, {
      method: 'GET',
      headers: { 'x-malik-session': token }
    });

    const data = await response.json();

    if (!response.ok || data.authenticated !== true) {
      throw new Error(`Session restart ke baad verify nahi hua. HTTP ${response.status}`);
    }

    console.log('PASS: Purana Malik session server restart ke baad bhi valid hai.');

    const logoutResponse = await fetch(`${BASE_URL}/api/malik/logout`, {
      method: 'POST',
      headers: { 'x-malik-session': token }
    });

    if (!logoutResponse.ok) {
      throw new Error(`Logout failed: HTTP ${logoutResponse.status}`);
    }

    console.log('PASS: Test session logout successful.');
  } finally {
    token = null;

    if (fs.existsSync(TEMP_TOKEN_FILE)) {
      fs.unlinkSync(TEMP_TOKEN_FILE);
    }

    console.log('Temporary test token file cleanup complete.');
  }
}

async function main() {
  const mode = process.argv[2];

  if (mode === 'create') {
    await createSession();
  } else if (mode === 'verify') {
    await verifySession();
  } else {
    console.log('Usage:');
    console.log('node src/test_session_persistence.js create');
    console.log('node src/test_session_persistence.js verify');
    process.exitCode = 1;
  }
}

main().catch(error => {
  console.error('TEST FAILED:', error.message);
  process.exitCode = 1;
});
