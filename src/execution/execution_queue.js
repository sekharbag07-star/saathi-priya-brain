'use strict';
function createExecutionQueue({ maxPending = 50, concurrency = 1 } = {}) {
  if (!Number.isInteger(maxPending) || maxPending < 1 || maxPending > 500 || !Number.isInteger(concurrency) || concurrency < 1 || concurrency > 4) throw new Error('Invalid queue limits.');
  const pending = []; let active = 0;
  function runNext() {
    while (active < concurrency && pending.length) {
      const item = pending.shift(); active++;
      Promise.resolve().then(item.task).then(item.resolve, item.reject).finally(() => { active--; runNext(); });
    }
  }
  function enqueue(task) {
    if (typeof task !== 'function') return Promise.reject(new Error('Queue task must be a function.'));
    if (pending.length >= maxPending) return Promise.reject(new Error('Execution queue is full.'));
    return new Promise((resolve, reject) => { pending.push({ task, resolve, reject }); runNext(); });
  }
  return Object.freeze({ enqueue, stats: () => ({ active, pending: pending.length, maxPending, concurrency }) });
}
module.exports = { createExecutionQueue };
