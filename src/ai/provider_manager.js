'use strict';
const { createModelAdapter } = require('./model_adapter');
function createProviderManager(options = {}) {
  const adapter = createModelAdapter(options);
  async function generate(messages, requestOptions) { return adapter.generate(messages, requestOptions); }
  async function healthCheck() {
    const status = adapter.status();
    return { ...status, healthy: status.configured ? 'not_checked' : false, note: 'No live provider request is sent by healthCheck.' };
  }
  return Object.freeze({ generate, healthCheck, status: adapter.status });
}
module.exports = { createProviderManager };
