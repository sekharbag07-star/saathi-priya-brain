'use strict';
function validateEnvironment(env = process.env) {
  const problems = [];
  if (env.NODE_ENV === 'production') {
    if (!env.MALIK_PASSWORD_HASH) problems.push('MALIK_PASSWORD_HASH is required in production.');
    if (!env.ALLOWED_ORIGINS || !env.ALLOWED_ORIGINS.trim()) problems.push('ALLOWED_ORIGINS must be configured in production.');
    if (['0.0.0.0', '::'].includes(env.HOST)) problems.push('Production HOST must not bind to all public interfaces. Use a private interface.');
    if (!['1', '2'].includes(String(env.TRUST_PROXY_HOPS || '0'))) problems.push('Production requires TRUST_PROXY_HOPS=1 or 2 for the HTTPS reverse proxy.');
  }
  if (env.AI_PROVIDER && env.AI_PROVIDER !== 'none') {
    try { require('../ai/model_adapter').readProviderConfig(env); }
    catch (error) { problems.push(error.message); }
  }
  if (env.TRUST_PROXY_HOPS && !/^[0-2]$/.test(env.TRUST_PROXY_HOPS)) problems.push('TRUST_PROXY_HOPS must be 0, 1 or 2.');
  return { valid: problems.length === 0, problems };
}
module.exports = { validateEnvironment };
