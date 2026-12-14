'use strict';
const crypto = require('crypto');
function createDeviceProof(deviceId, secret) {
  if (typeof deviceId !== 'string' || !/^[a-zA-Z0-9_-]{3,80}$/.test(deviceId) || typeof secret !== 'string' || secret.length < 32) throw new Error('Valid deviceId and 32-character secret required.');
  return crypto.createHmac('sha256', secret).update(deviceId).digest('hex');
}
function verifyDeviceProof({ deviceId, proof, secret }) {
  if (typeof deviceId !== 'string' || !/^[a-zA-Z0-9_-]{3,80}$/.test(deviceId) || typeof proof !== 'string' || typeof secret !== 'string' || secret.length < 32) return { authenticated: false };
  const expected = crypto.createHmac('sha256', secret).update(deviceId).digest();
  let actual;
  try { actual = Buffer.from(proof, 'hex'); } catch { return { authenticated: false }; }
  return { authenticated: actual.length === expected.length && crypto.timingSafeEqual(actual, expected), deviceId };
}
module.exports = { createDeviceProof, verifyDeviceProof };
