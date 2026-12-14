'use strict';
function verifyExecutionResult(result, expected = {}) {
  if (!result || typeof result !== 'object' || Array.isArray(result)) return { verified: false, reason: 'invalid_result' };
  if (result.executed !== true) return { verified: false, reason: 'execution_not_confirmed' };
  if (expected.requireResult !== false && !Object.prototype.hasOwnProperty.call(result, 'result')) return { verified: false, reason: 'result_missing' };
  if (expected.verify && typeof expected.verify === 'function') {
    try { if (expected.verify(result.result) !== true) return { verified: false, reason: 'postcondition_failed' }; }
    catch { return { verified: false, reason: 'postcondition_error' }; }
  }
  return { verified: true, verifiedAt: new Date().toISOString() };
}
module.exports = { verifyExecutionResult };
