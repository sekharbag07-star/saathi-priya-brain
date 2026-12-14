'use strict';
const memory = require('./memory_service');
function setPreference(userId, key, value, consent) {
  if (typeof key !== 'string' || !/^[a-z][a-z0-9_.-]{1,50}$/.test(key)) throw new Error('Invalid preference key.');
  if (typeof value !== 'string' || !value.trim() || value.length > 500) throw new Error('Preference value must be 1..500 characters.');
  return memory.saveMemory({ userId, category: 'preference', content: `${key}=${value.trim()}`, consent });
}
function getPreferences(userId) { return memory.listMemories(userId).filter(x => x.category === 'preference'); }
module.exports = { setPreference, getPreferences };
