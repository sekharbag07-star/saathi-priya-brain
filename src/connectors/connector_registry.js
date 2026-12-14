'use strict';
const connectors = new Map();
function registerConnector(connector) {
  if (!connector || typeof connector.connectorId !== 'string' || typeof connector.execute !== 'function' || typeof connector.health !== 'function') throw new Error('Connector must implement connectorId, execute and health.');
  if (connectors.has(connector.connectorId)) throw new Error('Connector already registered.');
  connectors.set(connector.connectorId, connector);
  return connector.connectorId;
}
function getConnector(id) { return connectors.get(id) || null; }
function listConnectors() { return [...connectors.values()].map(c => ({ connectorId: c.connectorId, displayName: c.displayName || c.connectorId, capabilities: [...(c.capabilities || [])] })); }
function unregisterConnector(id) { return connectors.delete(id); }
module.exports = { registerConnector, getConnector, listConnectors, unregisterConnector };
