'use strict';
const { readProviderConfig } = require('../ai/model_adapter');
function getProviderConfig(env = process.env) {
  const config = readProviderConfig(env);
  return { provider: config.provider, baseUrl: config.baseUrl || null, model: config.model || null, timeoutMs: config.timeoutMs, apiKeyConfigured: Boolean(config.apiKey) };
}
module.exports = { getProviderConfig };
