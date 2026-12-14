'use strict';
function createHealthMonitor(checks = {}) {
  async function inspect() {
    const entries = await Promise.all(Object.entries(checks).map(async ([name, check]) => {
      try { const result = await check(); return { name, healthy: result === true || Boolean(result && result.healthy === true) }; }
      catch { return { name, healthy: false }; }
    }));
    return { healthy: entries.every(x => x.healthy), checks: entries, checkedAt: new Date().toISOString() };
  }
  return Object.freeze({ inspect });
}
module.exports = { createHealthMonitor };
