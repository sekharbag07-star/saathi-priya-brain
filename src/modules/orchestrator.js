
'use strict';

/**
 * SAATHI PRIYA — CENTRAL ORCHESTRATOR
 *
 * Simple purpose:
 * This is the central manager of Saathi Priya.
 *
 * It collects information about connected apps,
 * registration requests and available tools.
 *
 * Important safety:
 * It does not execute tools.
 * It does not approve apps automatically.
 * Deterministic planning is available; it does not execute tools or auto-approve actions.
 */

const appRegistry = require('./app_registry');
const appRegistration = require('./app_registration');
const toolRegistry = require('./tool_registry');

const ORCHESTRATOR_NAME = 'Saathi Priya Central Orchestrator';
const ORCHESTRATOR_VERSION = '1.0.0';

/**
 * Gives basic information about the central manager.
 */
function getOrchestratorInfo() {
  return {
    name: ORCHESTRATOR_NAME,
    version: ORCHESTRATOR_VERSION,
    status: 'foundation_ready',

    connectedComponents: {
      appRegistry: true,
      appRegistration: true,
      toolRegistry: true
    },

    capabilities: {
      componentCoordination: true,
      intentUnderstanding: false,
      planningEnabled: true,
      toolRoutingEnabled: false,
      toolExecutionEnabled: false,
      automaticApprovalEnabled: false,
      controlledToolDispatcherCoded: true,
      humanApprovalRequiredForRiskyActions: true
    }
  };
}

/**
 * Collects information from all connected components.
 */
function getOrchestrationSnapshot() {
  return {
    orchestrator: getOrchestratorInfo(),

    appRegistry: appRegistry.getRegistryInfo(),

    appRegistration: appRegistration.getRegistrationInfo(),

    toolRegistry: toolRegistry.getToolRegistryInfo()
  };
}

module.exports = {
  getOrchestratorInfo,
  getOrchestrationSnapshot
};
