'use strict';

const DEFAULT_TIMEOUT_MS = 30000;

function readProviderConfig(env = process.env) {
  const provider = (env.AI_PROVIDER || 'none').trim().toLowerCase();
  const baseUrl = (env.AI_BASE_URL || '').trim();
  const model = (env.AI_MODEL || '').trim();
  const apiKey = env.AI_API_KEY || '';
  const timeoutMs = Number(env.AI_TIMEOUT_MS || DEFAULT_TIMEOUT_MS);
  if (!['none', 'openai-compatible'].includes(provider)) throw new Error('Unsupported AI_PROVIDER.');
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 120000) throw new Error('AI_TIMEOUT_MS must be 1000..120000.');
  if (provider === 'openai-compatible') {
    if (!/^https:\/\//i.test(baseUrl) && !/^http:\/\/localhost(?::\d+)?\/?$/i.test(baseUrl) && !/^http:\/\/127\.0\.0\.1(?::\d+)?\/?$/i.test(baseUrl)) throw new Error('AI_BASE_URL must use HTTPS (HTTP is allowed only for localhost).');
    if (!model || !apiKey) throw new Error('AI_MODEL and AI_API_KEY are required for configured provider.');
  }
  return { provider, baseUrl: baseUrl.replace(/\/$/, ''), model, apiKey, timeoutMs };
}

function createModelAdapter(options = {}) {
  const config = options.config || readProviderConfig(options.env || process.env);
  const fetchImpl = options.fetch || globalThis.fetch;
  if (typeof fetchImpl !== 'function') throw new Error('Fetch API is unavailable in this Node runtime.');

  async function generate(messages, requestOptions = {}) {
    if (!Array.isArray(messages) || messages.length === 0 || messages.length > 100) throw new Error('messages must be a non-empty array (max 100).');
    for (const m of messages) {
      if (!m || !['system', 'user', 'assistant'].includes(m.role) || typeof m.content !== 'string' || m.content.length > 20000) throw new Error('Invalid chat message.');
    }
    if (config.provider === 'none') return { available: false, provider: 'none', reason: 'AI provider is not configured.' };
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), config.timeoutMs);
    try {
      const response = await fetchImpl(`${config.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${config.apiKey}` },
        body: JSON.stringify({ model: config.model, messages, temperature: Number.isFinite(requestOptions.temperature) ? Math.max(0, Math.min(1, requestOptions.temperature)) : 0.2, max_tokens: Number.isInteger(requestOptions.maxTokens) ? Math.max(1, Math.min(4096, requestOptions.maxTokens)) : 1000 }),
        signal: controller.signal
      });
      if (!response.ok) throw new Error(`AI provider request failed with HTTP ${response.status}.`);
      const data = await response.json();
      const content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
      if (typeof content !== 'string' || !content.trim()) throw new Error('AI provider returned an invalid response.');
      return { available: true, provider: config.provider, model: config.model, content: content.trim() };
    } catch (error) {
      if (error.name === 'AbortError') throw new Error('AI provider request timed out.');
      throw error;
    } finally { clearTimeout(timeout); }
  }
  return Object.freeze({ generate, status: () => ({ configured: config.provider !== 'none', provider: config.provider, model: config.model || null }) });
}

module.exports = { createModelAdapter, readProviderConfig };
