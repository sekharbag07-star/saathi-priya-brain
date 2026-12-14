'use strict';
const { createRequestContext } = require('./brain_context');
const { createBrainOrchestrator } = require('./brain_orchestrator');
const { createBrainResponse } = require('./brain_response');
function createBrainShell(options = {}) {
  const orchestrator = createBrainOrchestrator(options);
  async function processRequest(request, identity = {}) {
    const context = createRequestContext(identity);
    const result = await orchestrator.handle(request, context);
    return createBrainResponse({ message: result.response, plan: result.plan, executed: false, warnings: result.ai && !result.ai.configured ? ['AI provider is not configured; deterministic planning was used.'] : [] });
  }
  return Object.freeze({ processRequest });
}
module.exports = { createBrainShell };
