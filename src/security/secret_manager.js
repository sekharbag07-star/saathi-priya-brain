'use strict';
function getSecret(name, env = process.env) {
  if (typeof name !== 'string' || !/^[A-Z][A-Z0-9_]{2,80}$/.test(name)) throw new Error('Invalid secret name.');
  const value = env[name];
  return typeof value === 'string' && value.length ? value : null;
}
function getSecretStatus(names, env = process.env) {
  if (!Array.isArray(names)) throw new Error('Secret names must be an array.');
  return names.map(name => ({ name, configured: Boolean(getSecret(name, env)) }));
}
module.exports = { getSecret, getSecretStatus };
