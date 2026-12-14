'use strict';

const ALLOWED_PLATFORMS = Object.freeze(['windows', 'android', 'ios']);
function validateAgentRegistration(agent) {
  if (!agent || typeof agent !== 'object') throw new Error('Agent registration required.');
  if (typeof agent.deviceId !== 'string' || !/^[a-zA-Z0-9_-]{3,80}$/.test(agent.deviceId)) throw new Error('Invalid deviceId.');
  if (!ALLOWED_PLATFORMS.includes(agent.platform)) throw new Error('Unsupported device platform.');
  if (!Array.isArray(agent.capabilities) || agent.capabilities.length > 30 || !agent.capabilities.every(x => typeof x === 'string' && /^[a-z][a-z0-9._-]{1,60}$/.test(x))) throw new Error('Invalid device capabilities.');
  return { deviceId: agent.deviceId, platform: agent.platform, capabilities: [...new Set(agent.capabilities)], connected: false, executionEnabled: false };
}
function authorizeDeviceAction(agent, capability, userConsent) {
  if (!agent || agent.connected !== true) return { allowed: false, reason: 'device_not_connected' };
  if (userConsent !== true) return { allowed: false, reason: 'user_consent_required' };
  if (typeof capability !== 'string' || !agent.capabilities.includes(capability)) return { allowed: false, reason: 'capability_not_registered' };
  return { allowed: false, reason: 'device_execution_adapter_not_configured' };
}
module.exports = { ALLOWED_PLATFORMS, validateAgentRegistration, authorizeDeviceAction };
