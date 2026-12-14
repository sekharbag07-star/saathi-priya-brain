'use strict';
function summarizeProviderHealth(results) {
  if (!Array.isArray(results)) throw new Error('Health results must be an array.');
  return { total: results.length, healthy: results.filter(x => x && x.healthy === true).length, failed: results.filter(x => x && x.healthy === false).length, unchecked: results.filter(x => !x || x.healthy === 'not_checked').length, checkedAt: new Date().toISOString() };
}
module.exports = { summarizeProviderHealth };
