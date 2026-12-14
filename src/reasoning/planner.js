'use strict';

const { analyzeRisk } = require('./risk_analyzer');
const { decomposeTask } = require('./task_decomposer');
const { validatePlan } = require('./plan_validator');
const { detectIntent } = require('./intent_detector');

function createPlan(input, context = {}) {
  if (typeof input !== 'string' || !input.trim() || input.length > 5000) throw new Error('Task must be 1..5000 characters.');
  const risk = analyzeRisk(input);
  const steps = decomposeTask(input);
  const plan = { planId: require('crypto').randomUUID(), task: input.trim(), intent: detectIntent(input), steps, risk, requiresApproval: risk.level === 'high' || risk.level === 'critical', status: 'proposed', createdAt: new Date().toISOString(), context: { userId: context.userId || null, appId: context.appId || null } };
  validatePlan(plan);
  return plan;
}
module.exports = { createPlan };
