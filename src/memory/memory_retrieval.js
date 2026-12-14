'use strict';
const { listMemories } = require('./memory_service');
function retrieve(userId, query = '', options = {}) {
  if (typeof query !== 'string' || query.length > 200) throw new Error('Invalid memory query.');
  const limit = Number.isInteger(options.limit) ? Math.max(1, Math.min(50, options.limit)) : 20;
  const normalized = query.toLowerCase();
  return listMemories(userId).filter(item => !normalized || item.content.toLowerCase().includes(normalized)).slice(0, limit);
}
module.exports = { retrieve };
