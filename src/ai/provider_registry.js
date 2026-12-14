'use strict';
const providers = new Map();
function registerProvider(name, adapter) {
  if (typeof name !== 'string' || !/^[a-z0-9_-]{2,40}$/.test(name)) throw new Error('Invalid provider name.');
  if (!adapter || typeof adapter.generate !== 'function' || typeof adapter.status !== 'function') throw new Error('Provider adapter contract invalid.');
  if (providers.has(name)) throw new Error('Provider already registered.');
  providers.set(name, adapter);
  return name;
}
function getProvider(name) { return providers.get(name) || null; }
function listProviders() { return [...providers.entries()].map(([name, adapter]) => ({ name, ...adapter.status() })); }
function unregisterProvider(name) { return providers.delete(name); }
module.exports = { registerProvider, getProvider, listProviders, unregisterProvider };
