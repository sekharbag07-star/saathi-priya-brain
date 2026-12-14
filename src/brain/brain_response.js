'use strict';
function createBrainResponse({ message, plan = null, executed = false, warnings = [] }) {
  if (typeof message !== 'string' || !message.trim()) throw new Error('Response message required.');
  if (executed !== false) throw new Error('This response builder cannot claim execution. Use verified execution result path.');
  return { success: true, message: message.trim().slice(0, 10000), plan, executed: false, warnings: Array.isArray(warnings) ? warnings.slice(0, 20) : [], generatedAt: new Date().toISOString() };
}
module.exports = { createBrainResponse };
