'use strict';
const counters = new Map();
function increment(name, amount = 1) {
  if (typeof name !== 'string' || !/^[a-z][a-z0-9_.-]{1,80}$/.test(name) || !Number.isFinite(amount) || amount < 0 || amount > 1000000) throw new Error('Invalid metric.');
  counters.set(name, (counters.get(name) || 0) + amount);
}
function snapshot() { return Object.fromEntries([...counters.entries()].sort(([a], [b]) => a.localeCompare(b))); }
function reset() { counters.clear(); }
module.exports = { increment, snapshot, reset };
