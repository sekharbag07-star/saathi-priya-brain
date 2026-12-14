
/*
SAATHI PRIYA — MALIK PASSWORD SETUP

Uddeshya:
1. Malik se password safely lena.
2. Password ko screen par display nahi karna.
3. Password ko do baar confirm karna.
4. Scrypt se secure hash banana.
5. Hash ko project ki .env file mein save karna.

PASSWORD RULE:
- Minimum 12 characters (maximum 128).
- Uppercase, lowercase, number aur symbol required.

IMPORTANT:
- Original password save nahi hota.
- Password CMD mein display nahi hota.
- Password ChatGPT ko bhejne ki zarurat nahi.
- Existing .env settings preserve ki jayengi.
- Password policy applies to all newly set Malik passwords.
*/

const fs = require('fs');
const path = require('path');

const malikPassword = require('./malik_password');

const ENV_PATH = path.join(__dirname, '..', '..', '.env');
const ENV_KEY = 'MALIK_PASSWORD_HASH';

// Password ko bina display kiye lena
function askHiddenPassword(promptText) {
  return new Promise((resolve, reject) => {
    const input = process.stdin;

    if (!input.isTTY || typeof input.setRawMode !== 'function') {
      reject(new Error(
        'Hidden password input available nahi hai. CMD terminal se run karein.'
      ));
      return;
    }

    let password = '';

    process.stdout.write(promptText);

    input.setRawMode(true);
    input.resume();

    function cleanup() {
      input.removeListener('data', handleInput);
      input.setRawMode(false);
      input.pause();
      process.stdout.write('\n');
    }

    function handleInput(data) {
      const character = data.toString('utf8');

      // Ctrl+C
      if (character === '\u0003') {
        cleanup();
        reject(new Error('Password setup cancel kar diya gaya.'));
        return;
      }

      // Enter
      if (character === '\r' || character === '\n') {
        cleanup();
        resolve(password);
        return;
      }

      // Backspace
      if (character === '\u007f' || character === '\b') {
        password = password.slice(0, -1);
        return;
      }

      // Control characters accept nahi karna
      if (character.length === 1 && character >= ' ') {
        password += character;
      }
    }

    input.on('data', handleInput);
  });
}

// .env mein hash save karna
function savePasswordHash(hash) {
  if (!fs.existsSync(ENV_PATH)) {
    throw new Error('.env file project folder mein nahi mili.');
  }

  const existingContent = fs.readFileSync(ENV_PATH, 'utf8');
  const lines = existingContent.split(/\r?\n/);

  const newLine = ENV_KEY + '=' + hash;
  let found = false;

  const updatedLines = lines.map(line => {
    if (/^\s*MALIK_PASSWORD_HASH\s*=/.test(line)) {
      if (found) {
        return null;
      }

      found = true;
      return newLine;
    }

    return line;
  }).filter(line => line !== null);

  if (!found) {
    if (
      updatedLines.length > 0 &&
      updatedLines[updatedLines.length - 1] !== ''
    ) {
      updatedLines.push('');
    }

    updatedLines.push(newLine);
  }

  const tempPath = ENV_PATH + '.tmp';
  const backupPath = ENV_PATH + '.setup-backup';
  fs.writeFileSync(tempPath, updatedLines.join('\n'), { encoding: 'utf8', mode: 0o600, flag: 'wx' });
  try {
    fs.renameSync(ENV_PATH, backupPath);
    fs.renameSync(tempPath, ENV_PATH);
    fs.rmSync(backupPath, { force: true });
  } catch (error) {
    if (!fs.existsSync(ENV_PATH) && fs.existsSync(backupPath)) fs.renameSync(backupPath, ENV_PATH);
    fs.rmSync(tempPath, { force: true });
    throw error;
  }
  if (process.platform !== 'win32') fs.chmodSync(ENV_PATH, 0o600);
}

// Main password setup
async function setupMalikPassword() {
  console.log('\n====================================');
  console.log('SAATHI PRIYA — MALIK PASSWORD SETUP');
  console.log('====================================');

  console.log('\nPassword type karte waqt screen blank rahegi.');
  console.log('12 se 128 characters rakhein.');
  console.log('Uppercase, lowercase, number aur symbol sab hone chahiye.');
  console.log('Password kisi ke saath share na karein.\n');

  const password = await askHiddenPassword(
    'Naya Malik password: '
  );

  const confirmPassword = await askHiddenPassword(
    'Wahi password dobara type karein: '
  );

  if (password !== confirmPassword) {
    throw new Error('Dono passwords match nahi hue. Setup cancel.');
  }

  // Secure hash banana
  const passwordHash = await malikPassword.hashPassword(password);

  // Hash ko .env mein save karna
  savePasswordHash(passwordHash);

  console.log('\nSUCCESS: Malik password hash .env mein save ho gaya.');
  console.log('Original password save nahi kiya gaya.');
  console.log('Password hash screen par display nahi kiya gaya.');
  console.log('\nNOTE: Password hash .env mein store hua; password khud store nahi hua.');
}

setupMalikPassword().catch(error => {
  console.error('\nSETUP ERROR:', error.message);
  process.exitCode = 1;
});
