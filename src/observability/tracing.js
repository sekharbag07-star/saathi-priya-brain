'use strict';
const crypto = require('crypto');
function createTraceContext(parentId = null) {
  if (parentId !== null && (typeof parentId !== 'string' || !/^[a-f0-9-]{8,80}$/i.test(parentId))) throw new Error('Invalid parent trace ID.');
  return Object.freeze({ traceId: crypto.randomUUID(), parentId, startedAt: Date.now() });
}
function finishTrace(context) { if (!context || typeof context.startedAt !== 'number') throw new Error('Invalid trace context.'); return { traceId: context.traceId, parentId: context.parentId, durationMs: Math.max(0, Date.now() - context.startedAt) }; }
module.exports = { createTraceContext, finishTrace };
