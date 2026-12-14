/*
SAATHI PRIYA — CENTRAL SECURITY CONFIGURATION

Malik session ab SQLite database mein persist hota hai.
Raw session token database mein store nahi hota;
sirf uska SHA-256 hash store hota hai.

IMPORTANT:
Password-based Malik session verification,
real-world identity proof ya MFA ka replacement nahi hai.
*/

const SECURITY_CONFIG = Object.freeze({
  MALIK_SESSION_HEADER: 'x-malik-session',

  // Session storage is now persistent SQLite.
  SESSION_STORAGE_MODE: 'sqlite',

  MALIK_PASSWORD_SESSION_VERIFICATION_ENABLED: true,

  // Real identity verification / MFA is not implemented yet.
  REAL_MALIK_VERIFICATION_ENABLED: false,

  SIMULATED_APPROVAL_ENABLED: false,

  SESSION_TOKEN_LENGTH: 64,

  AUTH_FAILURE_STATUS: 401
});

function getSecurityConfig() {
  return { ...SECURITY_CONFIG };
}

module.exports = {
  getSecurityConfig
};