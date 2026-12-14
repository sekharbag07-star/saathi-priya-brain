'use strict';
const { evaluateAction } = require('../policy/policy_engine');
const { assertTrustedHandler } = require('./sandbox_manager');
const { createApprovalManager } = require('../policy/approval_manager');

function createExecutionEngine({ toolRegistry, handlers = new Map(), handlerMetadata = new Map(), approvalManager = createApprovalManager(), audit = () => {}, defaultTimeoutMs = 10000 } = {}) {
  if (!toolRegistry || typeof toolRegistry.getTool !== 'function') throw new Error('A trusted tool registry is required.');
  if (!(handlerMetadata instanceof Map)) throw new Error('handlerMetadata must be a Map.');
  if (!(handlers instanceof Map)) throw new Error('handlers must be a Map of trusted handlers.');
  if (!approvalManager || typeof approvalManager.consume !== 'function') throw new Error('A valid approval manager is required.');
  if (typeof audit !== 'function') throw new Error('audit must be a function.');
  async function execute({ toolId, args, identity = {}, approvalToken = null, timeoutMs = defaultTimeoutMs }) {
    const tool = toolRegistry.getTool(toolId);
    if (!tool || tool.enabled !== true) throw new Error('Tool is missing or disabled.');
    const permissions = Array.isArray(tool.permissions) ? tool.permissions : [];
    if (permissions.length === 0) { const denied = { allowed: false, reason: 'tool_permission_missing', requiresApproval: false }; audit({ event: 'tool_execution_denied', toolId, reason: denied.reason }); return { executed: false, ...denied }; }
    if (!Array.isArray(identity.userPermissions) || !Array.isArray(identity.appPermissions)) { const denied = { allowed: false, reason: 'separate_user_app_permissions_required', requiresApproval: false }; audit({ event: 'tool_execution_denied', toolId, reason: denied.reason }); return { executed: false, ...denied }; }
    if (toolId.startsWith('device:') && !Array.isArray(identity.devicePermissions)) { const denied = { allowed: false, reason: 'device_permissions_required', requiresApproval: false }; audit({ event: 'tool_execution_denied', toolId, reason: denied.reason }); return { executed: false, ...denied }; }
    const policyBase = { action: toolId, userPermissions: identity.userPermissions, appPermissions: identity.appPermissions, devicePermissions: identity.devicePermissions, userAuthenticated: identity.userAuthenticated === true, appAuthenticated: identity.appAuthenticated === true, deviceAuthenticated: identity.deviceAuthenticated === true };
    let needsApproval = false;
    let policy = { allowed: true, reason: 'policy_passed', requiresApproval: false };
    for (const permission of permissions) {
      const check = evaluateAction({ ...policyBase, requiredPermission: permission, approval: false });
      if (!check.allowed && check.reason === 'explicit_approval_required') needsApproval = true;
      else if (!check.allowed) { policy = check; break; }
    }
    if (policy.allowed && needsApproval) {
      const target = args && (args.targetId || args.resourceId) ? String(args.targetId || args.resourceId) : toolId;
      const requestedBy = identity.userId;
      const approved = typeof requestedBy === 'string' && approvalManager.consume(approvalToken, { action: toolId, target, requestedBy });
      if (!approved) policy = { allowed: false, reason: 'explicit_approval_required', requiresApproval: true };
    }
    if (!policy.allowed) { audit({ event: 'tool_execution_denied', toolId, reason: policy.reason }); return { executed: false, ...policy }; }
    const handler = handlers.get(toolId);
    const metadata = handlerMetadata.get(toolId) || {};
    assertTrustedHandler(handler, metadata);
    if (!Number.isInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 60000) throw new Error('Invalid execution timeout.');
    let timer;
    const controller = new AbortController();
    try {
      const result = await Promise.race([Promise.resolve().then(() => handler(args, { signal: controller.signal })), new Promise((_, reject) => { timer = setTimeout(() => { controller.abort(); reject(new Error('Tool execution timed out.')); }, timeoutMs); })]);
      if (result === undefined) throw new Error('Tool handler returned no verifiable result.');
      audit({ event: 'tool_execution_completed', toolId });
      return { executed: true, result };
    } catch (error) {
      audit({ event: 'tool_execution_failed', toolId, reason: error.message });
      throw error;
    } finally { clearTimeout(timer); }
  }
  return Object.freeze({ execute });
}
module.exports = { createExecutionEngine };
