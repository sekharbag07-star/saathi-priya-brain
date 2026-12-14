'use strict';
async function runWithRetry(task, options = {}) {
  if (typeof task !== 'function') throw new Error('Task function required.');
  if (options.idempotent !== true) throw new Error('Automatic retry is disabled for non-idempotent actions.');
  const maxRetries = options.maxRetries === undefined ? 1 : options.maxRetries;
  if (!Number.isInteger(maxRetries) || maxRetries < 0 || maxRetries > 2) throw new Error('maxRetries must be 0..2.');
  let lastError;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try { return { result: await task(), attempts: attempt + 1 }; }
    catch (error) { lastError = error; }
  }
  throw lastError;
}
module.exports = { runWithRetry };
