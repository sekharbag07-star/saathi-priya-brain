'use strict';
const memory = require('./memory_service');
const { assertMemoryConsent, sanitizeMemoryText } = require('./memory_privacy');
function save(input) { assertMemoryConsent(input && input.consent); return memory.saveMemory({ ...input, content: sanitizeMemoryText(input.content) }); }
function remove(userId, memoryId) { return memory.deleteMemory(userId, memoryId); }
function clear(userId, confirmed) { return memory.clearUserMemories(userId, confirmed); }
module.exports = { save, remove, clear };
