'use strict';
const { validateToolArguments } = require('./tool_validator');
const { createExecutionEngine } = require('../execution/execution_engine');
const { createExecutionQueue } = require('../execution/execution_queue');
const { createApprovalManager } = require('../policy/approval_manager');
const { verifyExecutionResult } = require('../execution/result_verifier');
function createToolDispatcher({ toolRegistry, handlers, handlerMetadata, approvalManager = createApprovalManager(), audit, timeoutMs, queueOptions } = {}) {
  const engine = createExecutionEngine({ toolRegistry, handlers, handlerMetadata, approvalManager, audit, defaultTimeoutMs: timeoutMs });
  const queue = createExecutionQueue(queueOptions);
  async function dispatch({ toolId, args, identity, approvalToken }) {
    const tool = toolRegistry.getTool(toolId);
    if (!tool) throw new Error('Tool is not registered.');
    const validatedArgs = validateToolArguments(tool.inputSchema, args);
    const result = await queue.enqueue(() => engine.execute({ toolId, args: validatedArgs, identity, approvalToken, timeoutMs }));
    return result.executed === true ? { ...result, verification: verifyExecutionResult(result) } : result;
  }
  return Object.freeze({ dispatch, queueStats: queue.stats, requestApproval: approvalManager.request, approve: approvalManager.approve });
}
module.exports = { createToolDispatcher };
