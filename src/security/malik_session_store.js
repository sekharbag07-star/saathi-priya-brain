
/*
SAATHI PRIYA - MALIK SESSION STORE

Purpose:
1. Trusted .env hash se Malik password verify karna.
2. Successful verification ke baad secure session banana.
3. SQLite mein sirf hashed session token store karna.
4. Server restart ke baad bhi active sessions preserve rakhna.
5. Expired sessions remove karna aur logout par revoke karna.

Security:
- Original password store nahi hota.
- Raw session token database mein store nahi hota.
- SHA-256 token hash database mein store hota hai.
- Session duration: 8 hours.
*/

const crypto = require('crypto');

const malikPassword = require('./malik_password');
const malikCredentials = require('./malik_credentials');

const { db } = require('../storage/database');

const SESSION_DURATION_MS = 8 * 60 * 60 * 1000;
const SESSION_TOKEN_PATTERN = /^[a-f0-9]{64}$/i;
const SESSION_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isCanonicalDate(value) {
  if (typeof value !== 'string') return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) && new Date(parsed).toISOString() === value;
}

// Session token ka SHA-256 hash banana
function hashSessionToken(token) {
  return crypto
    .createHash('sha256')
    .update(token)
    .digest('hex');
}

// Expired sessions database se remove karna
function removeExpiredSessions() {
  const now = new Date().toISOString();

  const result = db.prepare(`
    DELETE FROM malik_sessions
    WHERE expires_at <= ?
  `).run(now);

  return result.changes;
}

// Malik password verify karke persistent session banana
async function createMalikSession(password) {
  if (typeof password !== 'string' || !password || password.length > 128) {
    throw new Error('Malik password required hai.');
  }

  const storedPasswordHash =
    malikCredentials.getMalikPasswordHash();

  if (!storedPasswordHash) {
    throw new Error(
      'Malik password configuration available nahi hai.'
    );
  }

  const passwordIsValid =
    await malikPassword.verifyPassword(
      password,
      storedPasswordHash
    );

  if (!passwordIsValid) {
    throw new Error('Malik password incorrect hai.');
  }

  // Purane expired sessions clean karna
  removeExpiredSessions();

  // Secure random session token
  const sessionToken = crypto
    .randomBytes(32)
    .toString('hex');

  // Database mein raw token nahi, hash save hoga
  const tokenHash = hashSessionToken(sessionToken);

  const sessionId = crypto.randomUUID();
  const createdAt = new Date();
  const expiresAt = new Date(
    createdAt.getTime() + SESSION_DURATION_MS
  );

  const createdAtText = createdAt.toISOString();
  const expiresAtText = expiresAt.toISOString();

  db.prepare(`
    INSERT INTO malik_sessions (
      session_id,
      token_hash,
      created_at,
      expires_at
    )
    VALUES (?, ?, ?, ?)
  `).run(
    sessionId,
    tokenHash,
    createdAtText,
    expiresAtText
  );

  // Raw token sirf login response ke liye return hoga
  return {
    success: true,
    token: sessionToken,
    sessionId,
    createdAt: createdAtText,
    expiresAt: expiresAtText,
    status: 'active'
  };
}

// Existing Malik session verify karna
function verifyMalikSession(token) {
  if (typeof token !== 'string' || !SESSION_TOKEN_PATTERN.test(token)) {
    return {
      authenticated: false,
      message: 'Session token missing hai.'
    };
  }

  removeExpiredSessions();

  const tokenHash = hashSessionToken(token);

  const session = db.prepare(`
    SELECT
      session_id,
      created_at,
      expires_at
    FROM malik_sessions
    WHERE token_hash = ?
    LIMIT 1
  `).get(tokenHash);

  const now = Date.now();
  if (!session || typeof session.session_id !== 'string' ||
      !SESSION_ID_PATTERN.test(session.session_id) ||
      !isCanonicalDate(session.expires_at) || Date.parse(session.expires_at) <= now) {
    return {
      authenticated: false,
      message: 'Session invalid, expired ya revoked hai.'
    };
  }

  return {
    authenticated: true,
    session: {
      sessionId: session.session_id,
      createdAt: session.created_at,
      expiresAt: session.expires_at,
      status: 'active'
    }
  };
}

// Malik session logout/revoke karna
function revokeMalikSession(token) {
  if (typeof token !== 'string' || !SESSION_TOKEN_PATTERN.test(token)) {
    return false;
  }

  const tokenHash = hashSessionToken(token);

  const result = db.prepare(`
    DELETE FROM malik_sessions
    WHERE token_hash = ?
  `).run(tokenHash);

  return result.changes > 0;
}

// Active sessions ki count lena
function revokeAllMalikSessions() {
  const result = db.prepare('DELETE FROM malik_sessions').run();
  return Number(result.changes);
}

function getActiveSessionCount() {
  removeExpiredSessions();

  const result = db.prepare(`
    SELECT COUNT(*) AS total
    FROM malik_sessions
    WHERE expires_at > ?
  `).get(new Date().toISOString());

  return Number(result.total);
}

module.exports = {
  createMalikSession,
  verifyMalikSession,
  revokeMalikSession,
  getActiveSessionCount,
  removeExpiredSessions,
  revokeAllMalikSessions
};
