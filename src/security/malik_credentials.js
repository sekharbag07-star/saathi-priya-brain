
/*
SAATHI PRIYA — MALIK CREDENTIAL STORAGE

Uddeshya:
1. Malik ka password hash environment configuration se read karna.
2. Plain-text password ko store nahi karna.
3. Password hash ko API response mein expose nahi karna.
4. Credential configuration ki availability check karna.

IMPORTANT:
- Asli password is file mein nahi likhna.
- Password hash .env mein rakha jayega.
- .env file Git mein upload nahi honi chahiye.
- Yeh module password enrollment ya login implement nahi karta.
*/

require('../config/dotenv_loader').loadDotEnv();

// Environment variable ka naam
const MALIK_PASSWORD_HASH_KEY = 'MALIK_PASSWORD_HASH';

// Scrypt hash ka expected format
const SCRYPT_HASH_PATTERN =
  /^scrypt\$16384\$8\$1\$[a-f0-9]{32}\$[a-f0-9]{128}$/i;

// Trusted configuration se password hash read karna
function getMalikPasswordHash() {

  const storedHash = process.env[MALIK_PASSWORD_HASH_KEY];

  if (
    typeof storedHash !== 'string' ||
    !storedHash.trim()
  ) {
    return null;
  }

  const hash = storedHash.trim();

  if (!SCRYPT_HASH_PATTERN.test(hash)) {
    return null;
  }

  return hash;
}

// Check karna ki credential configuration ready hai ya nahi
function isMalikCredentialConfigured() {
  return getMalikPasswordHash() !== null;
}

// Sirf configuration ka safe status return karna
function getMalikCredentialStatus() {
  const configured = isMalikCredentialConfigured();

  return {
    name: 'Malik Credential Storage',
    configured,
    storageMode: 'environment_variable',
    passwordStoredAsPlainText: false,
    passwordEnrollmentEnabled: false,
    realMalikVerificationEnabled: false,
    message: configured
      ? 'Malik password hash configuration available hai.'
      : 'Malik password hash abhi configure nahi hai.'
  };
}

module.exports = {
  getMalikPasswordHash,
  isMalikCredentialConfigured,
  getMalikCredentialStatus
};
