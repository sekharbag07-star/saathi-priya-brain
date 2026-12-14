'use strict';

class BaseConnector {
  constructor({ connectorId, displayName, capabilities = [] }) {
    if (typeof connectorId !== 'string' || !/^[a-z0-9_-]{3,80}$/.test(connectorId)) throw new Error('Invalid connectorId.');
    if (typeof displayName !== 'string' || !displayName.trim()) throw new Error('displayName required.');
    if (!Array.isArray(capabilities) || !capabilities.every(x => typeof x === 'string' && /^[a-z][a-z0-9._-]{1,60}$/.test(x))) throw new Error('Invalid capabilities.');
    this.connectorId = connectorId;
    this.displayName = displayName.trim();
    this.capabilities = Object.freeze([...new Set(capabilities)]);
  }
  async health() { return { connectorId: this.connectorId, healthy: false, configured: false }; }
  async execute() { throw new Error('Connector actions must be implemented by a reviewed subclass.'); }
}
module.exports = { BaseConnector };
