'use strict';
function assertMemoryConsent(consent) { if (consent !== true) throw new Error('Explicit user consent is required before storing memory.'); return true; }
function sanitizeMemoryText(text) {
  if (typeof text !== 'string' || !text.trim() || text.length > 2000) throw new Error('Memory text must be 1..2000 characters.');
  if (/\b(password|api[_ -]?key|secret|token|private key)\s*[:=]/i.test(text)) throw new Error('Potential secret detected; memory storage blocked.');
  return text.trim();
}
module.exports = { assertMemoryConsent, sanitizeMemoryText };
