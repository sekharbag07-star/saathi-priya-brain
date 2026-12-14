'use strict';
const { isKnownPermission } = require('./policy_engine');
function validatePermissions(permissions) {
  if (!Array.isArray(permissions) || permissions.length > 30) throw new Error('Permissions must be an array with at most 30 entries.');
  const normalized = [...new Set(permissions)];
  for (const permission of normalized) if (typeof permission !== 'string' || !isKnownPermission(permission)) throw new Error(`Unknown or unsupported permission: ${String(permission)}`);
  return normalized;
}
function hasPermission(granted, required) { return Array.isArray(granted) && typeof required === 'string' && granted.includes(required) && isKnownPermission(required); }
module.exports = { validatePermissions, hasPermission };
