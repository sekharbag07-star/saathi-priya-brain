'use strict';
// Intentionally does not execute source strings, shell commands, eval, or vm code.
// The only supported execution boundary is a pre-registered in-process handler.
function assertTrustedHandler(handler, metadata = {}) {
  if (typeof handler !== 'function' || metadata.trusted !== true || metadata.reviewed !== true) throw new Error('Execution blocked: only reviewed, trusted handlers are allowed.');
  return true;
}
function getSandboxStatus() {
  return { enabled: false, arbitraryCodeExecution: false, shellExecution: false, mode: 'trusted_handler_only', note: 'OS-level sandbox adapter is not installed.' };
}
module.exports = { assertTrustedHandler, getSandboxStatus };
