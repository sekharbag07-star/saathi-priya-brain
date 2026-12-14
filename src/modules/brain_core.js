
'use strict';

/*
SAATHI PRIYA - INDEPENDENT BRAIN CORE

Central Brain identity, capabilities aur storage status.
Tool Registry aur Central Orchestrator connected hain.
AI adapter, reasoning, memory, voice aur demo connector ke foundations coded hain; provider/device integrations target environment mein verify hona baaki hai.
*/

const database = require('../storage/database');
const appRegistry = require('./app_registry');
const appRegistration = require('./app_registration');
const toolRegistry = require('./tool_registry');
const orchestrator = require('./orchestrator');

const BRAIN_NAME = 'Saathi Priya';
const BRAIN_VERSION = '1.0.0';
const BRAIN_STATUS = 'central_server_persistent_storage_ready';

const BRAIN_CAPABILITIES = {
  centralServer: true,
  brainCore: true,
  apiAuthentication: true,
  persistentDatabase: true,
  persistentAppRegistry: true,
  persistentRegistrationRequests: true,
  malikSessionVerification: true,
  toolRegistryConnected: true,
  centralOrchestratorConnected: true,

  aiAdapterCoded: true,
  aiProviderConfigured: Boolean(process.env.AI_PROVIDER && process.env.AI_PROVIDER !== 'none'),
  reasoningPlannerCoded: true,
  memoryStoreCoded: true,
  toolExecutionGuardrailsCoded: true,
  toolExecutionEnabled: false,
  voiceSessionCoded: true,
  voiceProviderConfigured: false,
  demoConnectorCoded: true,
  realDeviceControlEnabled: false
};

function getBrainInfo() {
  return {
    name: BRAIN_NAME,
    version: BRAIN_VERSION,
    status: BRAIN_STATUS,

    message: 'Saathi Priya Central Brain, persistent storage, security, reasoning aur controlled integration foundations available hain. External provider/device setup alag se required hai.',

    capabilities: { ...BRAIN_CAPABILITIES },

    storage: database.getDatabaseInfo(),

    appRegistry: appRegistry.getRegistryInfo(),

    appRegistration: appRegistration.getRegistrationInfo(),

    toolRegistry: toolRegistry.getToolRegistryInfo(),

    orchestrator: orchestrator.getOrchestratorInfo(),

    orchestrationSnapshot: orchestrator.getOrchestrationSnapshot()
  };
}

module.exports = {
  getBrainInfo
};
