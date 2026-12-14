'use strict';
const { createPlan } = require('../reasoning/planner');
const { createModelAdapter } = require('../ai/model_adapter');

function createBrainOrchestrator(options = {}) {
  const adapter = options.modelAdapter || createModelAdapter(options.ai || {});
  async function handle(input, context = {}) {
    if (!input || typeof input.message !== 'string') throw new Error('message is required.');
    const plan = createPlan(input.message, context);
    const aiStatus = adapter.status();
    let response;
    if (input.useAI === true && input.aiConsent !== true) throw new Error('External AI processing requires explicit consent.');
    if (input.memoryContext !== undefined && (!Array.isArray(input.memoryContext) || input.memoryContext.length > 20)) throw new Error('Memory context is invalid.');
    if (aiStatus.configured && input.useAI === true) {
      const memoryNote = input.memoryConsent === true && Array.isArray(input.memoryContext) && input.memoryContext.length ? `\nUser-approved memory context: ${JSON.stringify(input.memoryContext.map(item => ({ category: item.category, content: item.content })))}` : '';
      const result = await adapter.generate([{ role: 'system', content: 'You are Saathi Priya. Suggest information only. Never claim to execute actions. Follow safety and approval boundaries.' + memoryNote }, { role: 'user', content: input.message }]);
      response = result.content;
    } else {
      response = 'Request samajh li gayi. Main pehle plan aur risk check dikhata hoon; koi action execute nahi hua.';
    }
    return { success: true, response, plan, ai: aiStatus, executed: false, memoryUsed: input.memoryConsent === true && Array.isArray(input.memoryContext) && input.memoryContext.length > 0 };
  }
  return Object.freeze({ handle });
}
module.exports = { createBrainOrchestrator };
