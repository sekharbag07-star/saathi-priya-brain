'use strict';
const crypto = require('crypto');
function createApprovalManager({ ttlMs = 120000, verifyMalikSession } = {}) {
  const approvals = new Map();
  function request({ action, target, requestedBy }) {
    if (typeof action !== 'string' || typeof target !== 'string' || typeof requestedBy !== 'string') throw new Error('Approval must bind action, target and requester.');
    const token = crypto.randomBytes(24).toString('base64url');
    const record = { tokenHash: crypto.createHash('sha256').update(token).digest('hex'), action, target, requestedBy, expiresAt: Date.now() + ttlMs, approved: false };
    approvals.set(record.tokenHash, record);
    return { approvalToken: token, action, target, expiresAt: new Date(record.expiresAt).toISOString() };
  }
  function approve(token, malikSessionToken) {
    if (typeof token !== 'string' || typeof malikSessionToken !== 'string' || !malikSessionToken) throw new Error('Malik session token required for approval.');
    let verification;
    try {
      const verifier = verifyMalikSession || require('../security/malik_session_store').verifyMalikSession;
      verification = verifier(malikSessionToken);
    } catch { throw new Error('Malik session verification failed.'); }
    if (!verification || verification.authenticated !== true || !verification.session || typeof verification.session.sessionId !== 'string') throw new Error('Verified Malik session required for approval.');
    const hash = crypto.createHash('sha256').update(token).digest('hex'); const item = approvals.get(hash);
    if (!item || item.expiresAt <= Date.now()) { approvals.delete(hash); return false; }
    item.approved = true; item.approvedBy = verification.session.sessionId; return true;
  }
  function consume(token, expected) {
    if (typeof token !== 'string') return false;
    const hash = crypto.createHash('sha256').update(token).digest('hex'); const item = approvals.get(hash);
    approvals.delete(hash);
    return Boolean(item && item.approved && item.expiresAt > Date.now() && item.action === expected.action && item.target === expected.target && item.requestedBy === expected.requestedBy);
  }
  return Object.freeze({ request, approve, consume });
}
module.exports = { createApprovalManager };
