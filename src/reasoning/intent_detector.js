'use strict';
const INTENTS = [
  ['read', /\b(show|list|read|find|search|check|status|summari[sz]e|explain)\b/i],
  ['create', /\b(create|make|add|draft|write|prepare)\b/i],
  ['update', /\b(update|change|edit|modify)\b/i],
  ['delete', /\b(delete|remove|erase|wipe)\b/i],
  ['communicate', /\b(send|email|message|publish|share)\b/i],
  ['transact', /\b(pay|purchase|buy|transfer|book)\b/i]
];
function detectIntent(text) {
  if (typeof text !== 'string' || !text.trim() || text.length > 5000) throw new Error('Intent input must be 1..5000 characters.');
  for (const [intent, pattern] of INTENTS) if (pattern.test(text)) return { intent, confidence: 0.65, source: 'rule_based', requiresModelConfirmation: true };
  return { intent: 'unknown', confidence: 0.2, source: 'rule_based', requiresModelConfirmation: true };
}
module.exports = { detectIntent };
