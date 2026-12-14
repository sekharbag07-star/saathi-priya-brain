'use strict';
function createRequestContext({ userId = null, appId = null, deviceId = null, permissions = [] } = {}) {
  for (const [key, value] of Object.entries({ userId, appId, deviceId })) {
    if (value !== null && (typeof value !== 'string' || value.length > 100)) throw new Error(`Invalid ${key}.`);
  }
  if (!Array.isArray(permissions) || permissions.length > 50 || !permissions.every(x => typeof x === 'string')) throw new Error('Invalid permission context.');
  return Object.freeze({ userId, appId, deviceId, permissions: Object.freeze([...new Set(permissions)]), createdAt: new Date().toISOString() });
}
module.exports = { createRequestContext };
