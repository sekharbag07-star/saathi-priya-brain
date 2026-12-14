'use strict';
const { validatePermissions } = require('../policy/permission_checker');
function defineTool(definition) {
  if (!definition || typeof definition !== 'object' || Array.isArray(definition)) throw new Error('Tool definition must be an object.');
  if (typeof definition.toolId !== 'string' || !/^[a-zA-Z0-9_-]{2,64}$/.test(definition.toolId)) throw new Error('Invalid toolId.');
  if (typeof definition.name !== 'string' || !definition.name.trim() || definition.name.length > 100) throw new Error('Invalid tool name.');
  if (typeof definition.description !== 'string' || !definition.description.trim() || definition.description.length > 500) throw new Error('Invalid tool description.');
  const permissions = validatePermissions(definition.permissions);
  if (!definition.inputSchema || typeof definition.inputSchema !== 'object' || Array.isArray(definition.inputSchema)) throw new Error('A strict inputSchema is required.');
  return Object.freeze({ toolId: definition.toolId, name: definition.name.trim(), description: definition.description.trim(), permissions, inputSchema: definition.inputSchema, enabled: definition.enabled === true });
}
module.exports = { defineTool };
