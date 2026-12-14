'use strict';
const RULES = [
  { level: 'critical', pattern: /\b(delete all|wipe|format|factory reset|transfer money|send payment|purchase|buy now|publish publicly)\b/i },
  { level: 'high', pattern: /\b(delete|remove|send|email|message|share|upload|install|uninstall|execute command|run command|modify account|change password)\b/i },
  { level: 'low', pattern: /\b(show|list|read|summari[sz]e|search|check|status|explain)\b/i }
];
function analyzeRisk(text) {
  if (typeof text !== 'string') throw new Error('Risk input must be text.');
  for (const rule of RULES) if (rule.pattern.test(text)) return { level: rule.level, matched: true, reason: `${rule.level}_risk_keyword` };
  return { level: 'medium', matched: false, reason: 'unclassified_action_requires_review' };
}
module.exports = { analyzeRisk };
