'use strict';
function validatePlan(plan) {
  if (!plan || typeof plan !== 'object' || typeof plan.planId !== 'string' || typeof plan.task !== 'string' || !Array.isArray(plan.steps) || plan.steps.length < 1 || plan.steps.length > 10) throw new Error('Invalid plan structure.');
  if (!plan.intent || typeof plan.intent.intent !== 'string' || typeof plan.intent.confidence !== 'number') throw new Error('Invalid plan intent.');
  if (!plan.risk || !['low', 'medium', 'high', 'critical'].includes(plan.risk.level)) throw new Error('Invalid plan risk.');
  for (let i = 0; i < plan.steps.length; i++) {
    const step = plan.steps[i];
    if (!step || step.step !== i + 1 || typeof step.description !== 'string' || step.executable !== false) throw new Error('Plan steps must remain non-executable proposals.');
  }
  if ((plan.risk.level === 'high' || plan.risk.level === 'critical') && plan.requiresApproval !== true) throw new Error('High-risk plan must require approval.');
  return true;
}
module.exports = { validatePlan };
