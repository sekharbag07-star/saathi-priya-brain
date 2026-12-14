
/*
SAATHI PRIYA — MALIK PASSWORD SECURITY

Uddeshya:
1. Malik password ka secure hash banana.
2. Har password ke liye alag random salt banana.
3. Password ko securely verify karna.
4. Original password ko store ya log nahi karna.

Security:
- Node.js built-in crypto.scrypt ka use.
- Random salt har password ke liye alag.
- Timing-safe comparison.

PASSWORD RULE:
- Minimum 12 characters.
- Uppercase, lowercase, number aur symbol required.
- Existing scrypt hashes remain verifiable for migration compatibility.
*/

const crypto = require('crypto');
const { promisify } = require('util');

const scryptAsync = promisify(crypto.scrypt);

const SALT_LENGTH = 16;
const KEY_LENGTH = 64;

const SCRYPT_OPTIONS = {
  N: 16384,
  r: 8,
  p: 1
};

// Password validation
function validatePassword(password) {
  if (typeof password !== 'string') {
    throw new Error('Password text format mein hona chahiye.');
  }

  if (password.length < 12 || password.length > 128) {
    throw new Error('Password 12 se 128 characters ka hona chahiye.');
  }

  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
    throw new Error('Password mein uppercase, lowercase, number aur symbol hona chahiye.');
  }
}

// Secure password hash banana
async function hashPassword(password) {
  validatePassword(password);

  const salt = crypto.randomBytes(SALT_LENGTH);

  const derivedKey = await scryptAsync(
    password,
    salt,
    KEY_LENGTH,
    SCRYPT_OPTIONS
  );

  return [
    'scrypt',
    SCRYPT_OPTIONS.N,
    SCRYPT_OPTIONS.r,
    SCRYPT_OPTIONS.p,
    salt.toString('hex'),
    derivedKey.toString('hex')
  ].join('$');
}

// Password verify karna
async function verifyPassword(password, storedHash) {
  if (typeof password !== 'string' || password.length > 128) {
    return false;
  }

  if (typeof storedHash !== 'string') {
    return false;
  }

  const parts = storedHash.split('$');

  if (parts.length !== 6 || parts[0] !== 'scrypt') {
    return false;
  }

  const cost = Number(parts[1]);
  const blockSize = Number(parts[2]);
  const parallelization = Number(parts[3]);

  if (
    cost !== SCRYPT_OPTIONS.N ||
    blockSize !== SCRYPT_OPTIONS.r ||
    parallelization !== SCRYPT_OPTIONS.p
  ) {
    return false;
  }

  const saltHex = parts[4];
  const hashHex = parts[5];

  if (
    !/^[a-f0-9]{32}$/i.test(saltHex) ||
    !/^[a-f0-9]{128}$/i.test(hashHex)
  ) {
    return false;
  }

  const salt = Buffer.from(saltHex, 'hex');
  const expectedHash = Buffer.from(hashHex, 'hex');

  const actualHash = await scryptAsync(
    password,
    salt,
    KEY_LENGTH,
    SCRYPT_OPTIONS
  );

  return crypto.timingSafeEqual(expectedHash, actualHash);
}

module.exports = {
  hashPassword,
  verifyPassword
};
