'use strict';

// Risk and approval classification stays permission-based in one place.
const RULES = Object.freeze({
  'read:status': Object.freeze({ risk: 'low', approvalRequired: false }),
  'read:tasks': Object.freeze({ risk: 'low', approvalRequired: false }),
  'read:profile': Object.freeze({ risk: 'low', approvalRequired: false }),
  'read:brain': Object.freeze({ risk: 'low', approvalRequired: false }),
  'brain:request': Object.freeze({ risk: 'medium', approvalRequired: false }),
  'registration:request': Object.freeze({ risk: 'medium', approvalRequired: false }),
  'write:tasks': Object.freeze({ risk: 'high', approvalRequired: true }),
  'write:profile': Object.freeze({ risk: 'high', approvalRequired: true }),
  'admin:apps': Object.freeze({ risk: 'critical', approvalRequired: true }),
  'admin:tools': Object.freeze({ risk: 'critical', approvalRequired: true }),
  'admin:users': Object.freeze({ risk: 'critical', approvalRequired: true })
});

// Only actions present in this map can enter the trusted decision path.
const ACTION_PERMISSIONS = Object.freeze({
  'demo.read_status': 'read:status',
  'demo.list_tasks': 'read:tasks',
  'demo.add_task': 'write:tasks',
  'memory.read': 'read:profile',
  'memory.write': 'write:profile',
  'memory.delete': 'write:profile',
  'memory.clear': 'write:profile'
});

function getActionRule(action) {
  if (typeof action !== 'string' || !Object.hasOwn(ACTION_PERMISSIONS, action)) return null;
  const permission = ACTION_PERMISSIONS[action];
  const policy = RULES[permission];
  return policy ? Object.freeze({ action, permission, risk: policy.risk, approvalRequired: policy.approvalRequired }) : null;
}

module.exports = { getActionRule, ACTION_PERMISSIONS, RULES };
